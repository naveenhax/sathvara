"""XSS detection module."""
import shutil
from datetime import datetime
from core.executor import run_command, get_queue


async def run_xss(domain: str, scan_id: str, project_id: str, db, config: dict) -> list:
    q = get_queue(scan_id)
    findings = []
    tool_paths = config.get("tool_paths", {})
    timeout = config.get("scan_timeout", 300)

    urls_file = f"/tmp/{scan_id}_urls.txt"
    alive_file = f"/tmp/{scan_id}_alive.txt"
    xss_file = f"/tmp/{scan_id}_xss.txt"
    xss_dalfox = f"/tmp/{scan_id}_xss_dalfox.txt"
    xss_spider = f"/tmp/{scan_id}_xss_spider.txt"

    # Collect URLs via waybackurls
    waybackurls = tool_paths.get("waybackurls", "waybackurls")
    if shutil.which(waybackurls):
        await q.put({"line": "[XSS] Collecting URLs via waybackurls from alive hosts...", "scan_id": scan_id})
        await run_command(
            f"cat {alive_file} | {waybackurls} | anew {urls_file}",
            scan_id, project_id, db, timeout
        )
    else:
        await q.put({"line": "[SKIP] waybackurls not found", "scan_id": scan_id})

    # gf xss + qsreplace + freq
    gf = tool_paths.get("gf", "gf")
    if shutil.which(gf):
        await q.put({"line": "[XSS] Testing with qsreplace + freq...", "scan_id": scan_id})
        await run_command(
            f"cat {urls_file} | {gf} xss | uro | qsreplace '\"><img src=x onerror=alert(1)>' | freq | grep -v 'Not' | anew {xss_file}",
            scan_id, project_id, db, timeout
        )
    else:
        await q.put({"line": "[SKIP] gf not found", "scan_id": scan_id})

    # dalfox
    dalfox = tool_paths.get("dalfox", "dalfox")
    if shutil.which(dalfox):
        await q.put({"line": "[XSS] Running dalfox...", "scan_id": scan_id})
        await run_command(
            f"cat {urls_file} | {gf} xss | uro | {dalfox} pipe --silence --only-poc r | anew {xss_dalfox}",
            scan_id, project_id, db, timeout
        )
    else:
        await q.put({"line": "[SKIP] dalfox not found", "scan_id": scan_id})

    # gospider + dalfox
    gospider = tool_paths.get("gospider", "gospider")
    if shutil.which(gospider) and shutil.which(dalfox):
        await q.put({"line": "[XSS] Running gospider + dalfox...", "scan_id": scan_id})
        await run_command(
            f"{gospider} -S {alive_file} -c 10 -d 3 | grep 'code-200' | awk '{{print $5}}' | grep '=' | qsreplace -a | {dalfox} pipe | anew {xss_spider}",
            scan_id, project_id, db, timeout
        )
    else:
        await q.put({"line": "[SKIP] gospider not found", "scan_id": scan_id})

    # Parse results
    for fpath in [xss_file, xss_dalfox, xss_spider]:
        try:
            with open(fpath, "r") as f:
                for line in f:
                    url = line.strip()
                    if not url:
                        continue
                    doc = {
                        "project_id": project_id,
                        "scan_id": scan_id,
                        "type": "xss_reflected",
                        "url": url,
                        "severity": "high",
                        "detail": f"Potential XSS found: {url}",
                        "tool": "xss",
                        "found_at": datetime.utcnow()
                    }
                    await db.findings.insert_one(doc)
                    findings.append(doc)
        except FileNotFoundError:
            pass

    await q.put({"line": f"[XSS] Complete — {len(findings)} findings", "scan_id": scan_id})
    return findings
