"""Nuclei scan module."""
import shutil
import json
from datetime import datetime
from core.executor import run_command, get_queue


async def run_nuclei(domain: str, scan_id: str, project_id: str, db, config: dict) -> list:
    q = get_queue(scan_id)
    findings = []
    tool_paths = config.get("tool_paths", {})
    timeout = config.get("scan_timeout", 300)

    alive_file = f"/tmp/{scan_id}_alive.txt"
    nuclei_file = f"/tmp/{scan_id}_nuclei.json"

    nuclei_bin = tool_paths.get("nuclei", "nuclei")
    templates = tool_paths.get("nuclei_templates", "/root/nuclei-templates")
    severity_list = config.get("nuclei_severity", ["critical", "high", "medium"])
    sev_csv = ",".join(severity_list)

    if not shutil.which(nuclei_bin):
        await q.put({"line": "[SKIP] nuclei not found", "scan_id": scan_id})
        return findings

    await q.put({"line": "[NUCLEI] Running nuclei scan...", "scan_id": scan_id})
    await run_command(
        f"{nuclei_bin} -l {alive_file} -t {templates}/ -severity {sev_csv} -silent -json -o {nuclei_file}",
        scan_id, project_id, db, timeout
    )

    # Parse JSON output
    try:
        with open(nuclei_file, "r") as f:
            for line in f:
                line = line.strip()
                if not line:
                    continue
                try:
                    result = json.loads(line)
                    sev = result.get("info", {}).get("severity", "info").lower()
                    doc = {
                        "project_id": project_id,
                        "scan_id": scan_id,
                        "type": "nuclei",
                        "url": result.get("matched-at", result.get("host", "")),
                        "severity": sev,
                        "detail": f"{result.get('template-id', 'unknown')}: {result.get('info', {}).get('name', '')}",
                        "tool": "nuclei",
                        "found_at": datetime.utcnow()
                    }
                    await db.findings.insert_one(doc)
                    findings.append(doc)
                except json.JSONDecodeError:
                    continue
    except FileNotFoundError:
        pass

    await q.put({"line": f"[NUCLEI] Complete — {len(findings)} findings", "scan_id": scan_id})
    return findings
