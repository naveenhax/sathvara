"""SQL Injection detection module."""
import shutil
from datetime import datetime
from core.executor import run_command, get_queue


async def run_sqli(domain: str, scan_id: str, project_id: str, db, config: dict) -> list:
    q = get_queue(scan_id)
    findings = []
    tool_paths = config.get("tool_paths", {})
    timeout = config.get("scan_timeout", 300)

    alive_file = f"/tmp/{scan_id}_alive.txt"
    urls_file = f"/tmp/{scan_id}_urls.txt"
    sqli_file = f"/tmp/{scan_id}_sqli.txt"
    sqli_err = f"/tmp/{scan_id}_sqli_err.txt"
    sqli_time = f"/tmp/{scan_id}_sqli_time.txt"
    nosqli_file = f"/tmp/{scan_id}_nosqli.txt"

    gf = tool_paths.get("gf", "gf")
    httpx = tool_paths.get("httpx", "httpx")
    gau = tool_paths.get("gau", "gau")

    # Collect URLs from alive hosts
    if shutil.which(gau):
        await q.put({"line": "[SQLi] Collecting URLs from alive hosts...", "scan_id": scan_id})
        await run_command(f"cat {alive_file} | {gau} | anew {urls_file}", scan_id, project_id, db, timeout)

    # Collect SQLi candidate URLs
    if shutil.which(gf):
        await q.put({"line": "[SQLi] Collecting candidate URLs...", "scan_id": scan_id})
        await run_command(
            f"cat {urls_file} | {gf} sqli | uro | anew {sqli_file}",
            scan_id, project_id, db, timeout
        )
    else:
        await q.put({"line": "[SKIP] gf not found", "scan_id": scan_id})
        return findings

    # Error-based SQLi
    if shutil.which(httpx):
        await q.put({"line": "[SQLi] Testing error-based SQLi...", "scan_id": scan_id})
        await run_command(
            f"cat {sqli_file} | qsreplace \"'\" | {httpx} -silent -ms \"error in your sql|sql syntax|warning: mysql|unclosed quotation|ORA-|pg_query\" | anew {sqli_err}",
            scan_id, project_id, db, timeout
        )
    else:
        await q.put({"line": "[SKIP] httpx not found", "scan_id": scan_id})

    # Time-based SQLi
    if shutil.which(httpx):
        await q.put({"line": "[SQLi] Testing time-based SQLi...", "scan_id": scan_id})
        await run_command(
            f"cat {sqli_file} | qsreplace \"1 AND SLEEP(5)-- -\" | {httpx} -silent -timeout 10 | anew {sqli_time}",
            scan_id, project_id, db, timeout
        )

    # NoSQLi
    await q.put({"line": "[SQLi] Testing NoSQL injection...", "scan_id": scan_id})
    await run_command(
        f"""cat {urls_file} | qsreplace '{{"$gt":""}}' | {httpx} -silent -mc 200 | anew {nosqli_file}""",
        scan_id, project_id, db, timeout
    )

    # Parse results
    type_map = {
        sqli_err: ("sqli_error", "critical"),
        sqli_time: ("sqli_timebased", "critical"),
        nosqli_file: ("nosqli", "high"),
    }
    for fpath, (ftype, sev) in type_map.items():
        try:
            with open(fpath, "r") as f:
                for line in f:
                    url = line.strip()
                    if not url:
                        continue
                    doc = {
                        "project_id": project_id,
                        "scan_id": scan_id,
                        "type": ftype,
                        "url": url,
                        "severity": sev,
                        "detail": f"{ftype} detected: {url}",
                        "tool": "sqli",
                        "found_at": datetime.utcnow()
                    }
                    await db.findings.insert_one(doc)
                    findings.append(doc)
        except FileNotFoundError:
            pass

    await q.put({"line": f"[SQLi] Complete — {len(findings)} findings", "scan_id": scan_id})
    return findings
