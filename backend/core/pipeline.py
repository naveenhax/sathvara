"""
Orchestrator:
  1. Update scan → running
  2. Always run recon first (produces /tmp/{scan_id}_subs.txt and _alive.txt used by all modules)
  3. Run all other selected modules concurrently via asyncio.gather()
  4. Count findings, update scan → completed/failed
  5. Clean up /tmp/{scan_id}_* files
"""
import asyncio
import importlib
import glob
import os
from datetime import datetime
from bson import ObjectId

MODULE_MAP = {
    "xss":             "core.modules.xss.run_xss",
    "sqli":            "core.modules.sqli.run_sqli",
    "ssrf":            "core.modules.ssrf.run_ssrf",
    "lfi":             "core.modules.lfi.run_lfi",
    "redirect":        "core.modules.redirect.run_redirect",
    "cors":            "core.modules.cors.run_cors",
    "proto_pollution": "core.modules.proto_pollution.run_proto_pollution",
    "git_exposure":    "core.modules.git_exposure.run_git_exposure",
    "js_secrets":      "core.modules.js_secrets.run_js_secrets",
    "nuclei":          "core.modules.nuclei.run_nuclei",
}


async def run_pipeline(scan_id, project_id, domain, modules, db):
    from core.executor import get_queue, drop_queue
    q = get_queue(scan_id)
    try:
        await db.scans.update_one(
            {"_id_str": scan_id},
            {"$set": {"status": "running", "started_at": datetime.utcnow()}}
        )
        await q.put({"line": "Scan status: RUNNING", "event": "status_update"})
        cfg = await db.config.find_one({"project_id": project_id}) or {}

        # Phase 1: Recon (run or reuse)
        if "recon" in modules:
            await q.put({"line": "⚡ [SATHVARA] Phase 1: Recon (Running fresh)", "event": "phase"})
            from core.modules.recon import run_recon
            await run_recon(domain, scan_id, project_id, db, cfg)
        else:
            # Pull previous targets from this project to reconstruct state for the active modules
            cursor_subs = db.findings.find({"project_id": project_id, "type": "subdomain"})
            subs = [doc["url"] for doc in await cursor_subs.to_list(length=100000)]
            
            cursor_alives = db.findings.find({"project_id": project_id, "type": "alive_url"})
            alives = [doc["url"] for doc in await cursor_alives.to_list(length=100000)]
            
            subs_file = f"/tmp/{scan_id}_subs.txt"
            alive_file = f"/tmp/{scan_id}_alive.txt"
            
            with open(subs_file, "w") as sf, open(alive_file, "w") as af:
                if not subs and not alives:
                    sf.write(f"{domain}\n")
                    af.write(f"https://{domain}\n")
                    await q.put({"line": f"🔄 Using root domain (No existing recon data found for {domain})", "event": "phase"})
                else:
                    for s in set(subs): sf.write(f"{s}\n")
                    for a in set(alives): af.write(f"{a}\n")
                    await q.put({"line": f"🔄 Reused {len(set(subs))} subdomains and {len(set(alives))} alive hosts from database", "event": "phase"})

        # Phase 2: Vuln modules in parallel
        tasks = []
        for mod in modules:
            if mod == "recon" or mod not in MODULE_MAP:
                continue
            path, fn = MODULE_MAP[mod].rsplit(".", 1)
            func = getattr(importlib.import_module(path), fn)
            tasks.append(func(domain, scan_id, project_id, db, cfg))

        await q.put({
            "line": f"⚡ [SATHVARA] Phase 2: Running {len(tasks)} modules concurrently",
            "event": "phase"
        })
        results = await asyncio.gather(*tasks, return_exceptions=True)
        for i, r in enumerate(results):
            if isinstance(r, Exception):
                await q.put({"line": f"[ERROR] Module failed: {r}", "event": "module_error"})

        count = await db.findings.count_documents({
            "project_id": project_id,
            "scan_id": scan_id
        })
        await db.scans.update_one(
            {"_id_str": scan_id},
            {"$set": {
                "status": "completed",
                "finished_at": datetime.utcnow(),
                "findings_count": count
            }}
        )
        await q.put({"line": f"Completed with {count} findings", "event": "status_update"})
        await q.put({
            "line": f"✅ Scan complete — {count} findings",
            "event": "scan_complete",
            "findings_count": count
        })
    except Exception as e:
        await db.scans.update_one(
            {"_id_str": scan_id},
            {"$set": {"status": "failed", "finished_at": datetime.utcnow()}}
        )
        await q.put({"line": f"Scan failed: {e}", "event": "status_update"})
        await q.put({"line": f"❌ Pipeline failed: {e}", "event": "scan_error"})
    finally:
        for f in glob.glob(f"/tmp/{scan_id}_*"):
            try:
                os.remove(f)
            except Exception:
                pass
        drop_queue(scan_id)
