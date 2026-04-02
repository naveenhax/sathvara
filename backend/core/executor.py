"""
Async subprocess runner. Each output line:
  1. Persisted to MongoDB logs collection
  2. Put to asyncio.Queue keyed by scan_id (consumed by WS)
"""
import asyncio
from datetime import datetime

_queues: dict[str, asyncio.Queue] = {}


def get_queue(scan_id: str) -> asyncio.Queue:
    if scan_id not in _queues:
        _queues[scan_id] = asyncio.Queue()
    return _queues[scan_id]


def drop_queue(scan_id: str):
    _queues.pop(scan_id, None)

import subprocess
import os
import re
from bson import ObjectId

ANSI_ESCAPE = re.compile(r'\x1B(?:[@-Z\\-_]|\[[0-?]*[ -/]*[@-~])')

async def run_command(cmd: str, scan_id: str, project_id: str, db, timeout: int = 300) -> list[str]:
    q = get_queue(scan_id)
    lines = []
    
    # Inject Go and Pipx bin folders into PATH globally for subprocesses
    env = os.environ.copy()
    go_bin = os.path.expanduser("~/go/bin")
    local_bin = os.path.expanduser("~/.local/bin")
    env["PATH"] = f"{go_bin}:{local_bin}:{env.get('PATH', '')}"

    proc = await asyncio.create_subprocess_shell(
        cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, env=env
    )
    await db.scans.update_one({"_id_str": scan_id}, {"$set": {"pid": proc.pid}})
    try:
        async with asyncio.timeout(timeout):
            async for raw in proc.stdout:
                line_raw = raw.decode("utf-8", errors="replace")
                line = ANSI_ESCAPE.sub('', line_raw).rstrip()
                if not line:
                    continue
                
                # Skip ASCII art banners (lines with too many symbols and few alphanum)
                alnum_count = sum(1 for c in line if c.isalnum())
                if len(line) > 10 and alnum_count / len(line) < 0.3:
                    continue
                    
                lines.append(line)
                ts = datetime.utcnow().isoformat()
                await db.logs.insert_one({
                    "scan_id": scan_id,
                    "project_id": project_id,
                    "line": line,
                    "timestamp": ts
                })
                await q.put({"line": line, "timestamp": ts, "scan_id": scan_id})
    except asyncio.TimeoutError:
        proc.kill()
        await q.put({"line": f"[TIMEOUT] {cmd[:80]}", "event": "timeout"})
    return lines
