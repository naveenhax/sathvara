"""CORS misconfiguration detection module."""
from datetime import datetime
from core.executor import run_command, get_queue


async def run_cors(domain: str, scan_id: str, project_id: str, db, config: dict) -> list:
    q = get_queue(scan_id)
    findings = []
    timeout = config.get("scan_timeout", 300)

    alive_file = f"/tmp/{scan_id}_alive.txt"
    cors_file = f"/tmp/{scan_id}_cors.txt"

    await q.put({"line": "[CORS] Testing CORS misconfiguration...", "scan_id": scan_id})
    await run_command(
        f"""cat {alive_file} | while read url; do h=$(curl -s -I -H "Origin: https://evil.com" "$url"); echo "$h" | grep -i "access-control-allow-origin: https://evil.com" && echo "CORS: $url"; done | anew {cors_file}""",
        scan_id, project_id, db, timeout
    )

    try:
        with open(cors_file, "r") as f:
            for line in f:
                line = line.strip()
                if not line or not line.startswith("CORS:"):
                    continue
                url = line.replace("CORS: ", "").strip()
                doc = {
                    "project_id": project_id,
                    "scan_id": scan_id,
                    "type": "cors_misconfiguration",
                    "url": url,
                    "severity": "high",
                    "detail": f"CORS misconfiguration: {url}",
                    "tool": "cors",
                    "found_at": datetime.utcnow()
                }
                await db.findings.insert_one(doc)
                findings.append(doc)
    except FileNotFoundError:
        pass

    await q.put({"line": f"[CORS] Complete — {len(findings)} findings", "scan_id": scan_id})
    return findings
