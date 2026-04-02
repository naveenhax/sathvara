"""Git Exposure detection module."""
import shutil
from datetime import datetime
from core.executor import run_command, get_queue


async def run_git_exposure(domain: str, scan_id: str, project_id: str, db, config: dict) -> list:
    q = get_queue(scan_id)
    findings = []
    tool_paths = config.get("tool_paths", {})
    timeout = config.get("scan_timeout", 300)

    alive_file = f"/tmp/{scan_id}_alive.txt"
    git_file = f"/tmp/{scan_id}_git.txt"
    gitcfg_file = f"/tmp/{scan_id}_gitcfg.txt"

    httpx = tool_paths.get("httpx", "httpx")
    if not shutil.which(httpx):
        await q.put({"line": "[SKIP] httpx not found", "scan_id": scan_id})
        return findings

    await q.put({"line": "[GIT] Checking .git/HEAD exposure on alive hosts...", "scan_id": scan_id})
    await run_command(
        f"cat {alive_file} | {httpx} -silent -path /.git/HEAD -mc 200 -threads 100 | anew {git_file}",
        scan_id, project_id, db, timeout
    )

    await q.put({"line": "[GIT] Checking .git/config exposure on alive hosts...", "scan_id": scan_id})
    await run_command(
        f"cat {alive_file} | {httpx} -silent -path /.git/config -mc 200 | anew {gitcfg_file}",
        scan_id, project_id, db, timeout
    )

    for fpath in [git_file, gitcfg_file]:
        try:
            with open(fpath, "r") as f:
                for line in f:
                    url = line.strip()
                    if not url:
                        continue
                    doc = {
                        "project_id": project_id,
                        "scan_id": scan_id,
                        "type": "git_exposure",
                        "url": url,
                        "severity": "high",
                        "detail": f"Git exposure: {url}",
                        "tool": "git_exposure",
                        "found_at": datetime.utcnow()
                    }
                    await db.findings.insert_one(doc)
                    findings.append(doc)
        except FileNotFoundError:
            pass

    await q.put({"line": f"[GIT] Complete — {len(findings)} findings", "scan_id": scan_id})
    return findings
