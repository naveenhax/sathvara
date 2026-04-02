"""Open Redirect detection module."""
import shutil
from datetime import datetime
from core.executor import run_command, get_queue


async def run_redirect(domain: str, scan_id: str, project_id: str, db, config: dict) -> list:
    q = get_queue(scan_id)
    findings = []
    tool_paths = config.get("tool_paths", {})
    timeout = config.get("scan_timeout", 300)

    alive_file = f"/tmp/{scan_id}_alive.txt"
    redirect_file = f"/tmp/{scan_id}_redirect.txt"
    gau = tool_paths.get("gau", "gau")
    gf = tool_paths.get("gf", "gf")

    if shutil.which(gau) and shutil.which(gf):
        await q.put({"line": "[REDIRECT] Testing open redirects on alive hosts...", "scan_id": scan_id})
        await run_command(
            f"""cat {alive_file} | {gau} | {gf} redirect | qsreplace "https://evil.com" | xargs -I % -P 25 sh -c 'curl -Is "%" 2>&1 | grep -iq "location: https://evil.com" && echo "OPEN_REDIRECT: %"' | anew {redirect_file}""",
            scan_id, project_id, db, timeout
        )
    else:
        await q.put({"line": "[SKIP] gau or gf not found", "scan_id": scan_id})
        return findings

    try:
        with open(redirect_file, "r") as f:
            for line in f:
                url = line.strip().replace("OPEN_REDIRECT: ", "")
                if not url:
                    continue
                doc = {
                    "project_id": project_id,
                    "scan_id": scan_id,
                    "type": "open_redirect",
                    "url": url,
                    "severity": "medium",
                    "detail": f"Open redirect: {url}",
                    "tool": "redirect",
                    "found_at": datetime.utcnow()
                }
                await db.findings.insert_one(doc)
                findings.append(doc)
    except FileNotFoundError:
        pass

    await q.put({"line": f"[REDIRECT] Complete — {len(findings)} findings", "scan_id": scan_id})
    return findings
