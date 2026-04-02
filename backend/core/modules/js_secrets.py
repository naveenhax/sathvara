"""JS Secrets detection module."""
import shutil
from datetime import datetime
from core.executor import run_command, get_queue


async def run_js_secrets(domain: str, scan_id: str, project_id: str, db, config: dict) -> list:
    q = get_queue(scan_id)
    findings = []
    tool_paths = config.get("tool_paths", {})
    timeout = config.get("scan_timeout", 300)

    alive_file = f"/tmp/{scan_id}_alive.txt"
    js_file = f"/tmp/{scan_id}_js.txt"
    secrets_file = f"/tmp/{scan_id}_secrets.txt"

    katana = tool_paths.get("katana", "katana")
    waybackurls = tool_paths.get("waybackurls", "waybackurls")
    httpx = tool_paths.get("httpx", "httpx")

    # Collect JS files via katana
    if shutil.which(katana):
        await q.put({"line": "[JS] Crawling JS files with katana...", "scan_id": scan_id})
        await run_command(
            f"cat {alive_file} | {katana} -d 5 -jc -silent | grep '\\.js$' | anew {js_file}",
            scan_id, project_id, db, timeout
        )
    else:
        await q.put({"line": "[SKIP] katana not found", "scan_id": scan_id})

    # Collect JS files via waybackurls
    if shutil.which(waybackurls):
        await q.put({"line": "[JS] Collecting JS files from Wayback Machine...", "scan_id": scan_id})
        await run_command(
            f"cat {alive_file} | {waybackurls} | grep -iE '\\.js$' | anew {js_file}",
            scan_id, project_id, db, timeout
        )
    else:
        await q.put({"line": "[SKIP] waybackurls not found", "scan_id": scan_id})

    # Scan for secrets
    if shutil.which(httpx):
        await q.put({"line": "[JS] Scanning for secrets in JS files...", "scan_id": scan_id})
        await run_command(
            f"""cat {js_file} | {httpx} -silent -mc 200 | xargs -I@ sh -c 'curl -s @ | grep -Eo "(api_key|apikey|secret|token|password|auth)[[:space:]]*[:=][[:space:]]*[\\"'"'"'][^\\"'"'"']{{8,}}[\\"'"'"']"' | anew {secrets_file}""",
            scan_id, project_id, db, timeout
        )
    else:
        await q.put({"line": "[SKIP] httpx not found", "scan_id": scan_id})

    try:
        with open(secrets_file, "r") as f:
            for line in f:
                secret = line.strip()
                if not secret:
                    continue
                doc = {
                    "project_id": project_id,
                    "scan_id": scan_id,
                    "type": "js_secret",
                    "url": secret,
                    "severity": "high",
                    "detail": f"JS secret found: {secret}",
                    "tool": "js_secrets",
                    "found_at": datetime.utcnow()
                }
                await db.findings.insert_one(doc)
                findings.append(doc)
    except FileNotFoundError:
        pass

    await q.put({"line": f"[JS] Complete — {len(findings)} findings", "scan_id": scan_id})
    return findings
