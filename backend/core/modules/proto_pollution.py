"""Prototype Pollution detection module."""
import shutil
from datetime import datetime
from core.executor import run_command, get_queue


async def run_proto_pollution(domain: str, scan_id: str, project_id: str, db, config: dict) -> list:
    q = get_queue(scan_id)
    findings = []
    tool_paths = config.get("tool_paths", {})
    timeout = config.get("scan_timeout", 300)

    alive_file = f"/tmp/{scan_id}_alive.txt"
    proto_file = f"/tmp/{scan_id}_proto.txt"

    page_fetch = tool_paths.get("page-fetch", "page-fetch")
    if shutil.which(page_fetch):
        await q.put({"line": "[PROTO] Testing prototype pollution...", "scan_id": scan_id})
        await run_command(
            f"""cat {alive_file} | sed 's|$|/?__proto__[testparam]=exploit/|' | {page_fetch} -j 'window.testparam=="exploit"?"[VULNERABLE]":"[NOT]"' | grep VULNERABLE | anew {proto_file}""",
            scan_id, project_id, db, timeout
        )
    else:
        await q.put({"line": "[SKIP] page-fetch not found", "scan_id": scan_id})
        return findings

    try:
        with open(proto_file, "r") as f:
            for line in f:
                url = line.strip()
                if not url:
                    continue
                doc = {
                    "project_id": project_id,
                    "scan_id": scan_id,
                    "type": "prototype_pollution",
                    "url": url,
                    "severity": "high",
                    "detail": f"Prototype pollution: {url}",
                    "tool": "proto_pollution",
                    "found_at": datetime.utcnow()
                }
                await db.findings.insert_one(doc)
                findings.append(doc)
    except FileNotFoundError:
        pass

    await q.put({"line": f"[PROTO] Complete — {len(findings)} findings", "scan_id": scan_id})
    return findings
