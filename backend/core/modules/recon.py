"""Recon module — subdomain discovery + probing."""
import shutil
from datetime import datetime
from core.executor import run_command, get_queue


async def run_recon(domain: str, scan_id: str, project_id: str, db, config: dict) -> list:
    q = get_queue(scan_id)
    findings = []
    tool_paths = config.get("tool_paths", {})
    # Use config timeout or default to 900 (15m) for extensive discovery tasks
    timeout = config.get("scan_timeout", 900)

    subs_file = f"/tmp/{scan_id}_subs.txt"
    alive_file = f"/tmp/{scan_id}_alive.txt"

    # subfinder
    subfinder = tool_paths.get("subfinder", "subfinder")
    if shutil.which(subfinder):
        await q.put({"line": "[RECON] Running subfinder (verbose mode)...", "scan_id": scan_id})
        await run_command(
            f"{subfinder} -d {domain} -all -nc | anew {subs_file}",
            scan_id, project_id, db, timeout
        )
    else:
        await q.put({"line": "[SKIP] subfinder not found", "scan_id": scan_id})

    # assetfinder
    assetfinder = tool_paths.get("assetfinder", "assetfinder")
    if shutil.which(assetfinder):
        await q.put({"line": "[RECON] Running assetfinder...", "scan_id": scan_id})
        await run_command(
            f"{assetfinder} --subs-only {domain} | anew {subs_file}",
            scan_id, project_id, db, timeout
        )
    else:
        await q.put({"line": "[SKIP] assetfinder not found", "scan_id": scan_id})

    # crt.sh
    await q.put({"line": "[RECON] Querying crt.sh...", "scan_id": scan_id})
    await run_command(
        f"curl -s -m 30 'https://crt.sh/?q=%.{domain}&output=json' | jq -r '.[].name_value' 2>/dev/null | sed 's/\\*\\.//g' | sort -u | anew {subs_file}",
        scan_id, project_id, db, timeout
    )

    # httpx probing
    httpx = tool_paths.get("httpx", "httpx")
    if shutil.which(httpx):
        await q.put({"line": "[RECON] Probing alive hosts with httpx...", "scan_id": scan_id})
        lines = await run_command(
            f"cat {subs_file} | {httpx} -silent -threads 200 -status-code -title -nc -o {alive_file}",
            scan_id, project_id, db, timeout
        )
    else:
        await q.put({"line": "[SKIP] httpx not found", "scan_id": scan_id})
        lines = []

    # Parse subdomains into findings
    try:
        with open(subs_file, "r") as f:
            subs = [line.strip() for line in f if line.strip()]
        for sub in subs:
            doc = {
                "project_id": project_id,
                "scan_id": scan_id,
                "type": "subdomain",
                "url": sub,
                "severity": "info",
                "detail": f"Subdomain discovered: {sub}",
                "tool": "recon",
                "found_at": datetime.utcnow()
            }
            await db.findings.insert_one(doc)
            findings.append(doc)
    except FileNotFoundError:
        await q.put({"line": "[RECON] No subdomains file found", "scan_id": scan_id})

    # Parse alive URLs into findings
    alive_count = 0
    try:
        with open(alive_file, "r") as f:
            alives = [line.strip() for line in f if line.strip()]
        for alive in alives:
            # alive line format might be "https://sub.domain.com [200] [Title]" 
            # we just take the first part which is the URL
            url = alive.split()[0] if alive else ""
            if url:
                doc = {
                    "project_id": project_id,
                    "scan_id": scan_id,
                    "type": "alive_url",
                    "url": url,
                    "severity": "info",
                    "detail": f"Alive Host: {alive}",
                    "tool": "httpx",
                    "found_at": datetime.utcnow()
                }
                await db.findings.insert_one(doc)
                alive_count += 1
    except FileNotFoundError:
        pass

    await q.put({"line": f"[RECON] Complete — {len(findings)} subdomains, {alive_count} alive hosts found", "scan_id": scan_id})
    return findings
