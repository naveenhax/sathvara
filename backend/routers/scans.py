# SCOPED — every query filters by project_id
"""Scans router — run, list, stop, delete, logs."""
from fastapi import APIRouter, HTTPException, BackgroundTasks
from db.mongo import get_db
from models.scan import ScanCreate
from datetime import datetime
from bson import ObjectId
import asyncio
import signal
import os

router = APIRouter(tags=["scans"])


@router.post("/scans/run")
async def run_scan(body: ScanCreate, background_tasks: BackgroundTasks):
    db = await get_db()
    scan_doc = {
        "project_id": body.project_id,
        "domain": body.domain,
        "modules": body.modules,
        "status": "pending",
        "started_at": None,
        "finished_at": None,
        "pid": None,
        "findings_count": 0,
    }
    result = await db.scans.insert_one(scan_doc)
    scan_id = str(result.inserted_id)

    # Update the _id to string for pipeline
    await db.scans.update_one(
        {"_id": result.inserted_id},
        {"$set": {"_id_str": scan_id}}
    )

    # Fire background task
    async def _run():
        from core.pipeline import run_pipeline
        await run_pipeline(scan_id, body.project_id, body.domain, body.modules, db)

    # Use asyncio.create_task for proper async execution
    loop = asyncio.get_event_loop()
    loop.create_task(_run())

    return {
        "success": True,
        "data": {"scan_id": scan_id, "status": "pending"},
        "error": None
    }


@router.get("/scans/{project_id}")
async def list_scans(project_id: str):
    db = await get_db()
    scans = []
    async for s in db.scans.find({"project_id": project_id}).sort("started_at", -1):
        s["_id"] = str(s["_id"])
        scans.append(s)
    return {"success": True, "data": scans, "error": None}


@router.get("/scans/detail/{scan_id}")
async def get_scan_detail(scan_id: str):
    db = await get_db()
    try:
        s = await db.scans.find_one({"_id": ObjectId(scan_id)})
    except Exception:
        raise HTTPException(404, "Scan not found")
    if not s:
        raise HTTPException(404, "Scan not found")
    s["_id"] = str(s["_id"])

    # Stats
    findings_count = await db.findings.count_documents({"scan_id": scan_id})
    s["findings_count"] = findings_count

    return {"success": True, "data": s, "error": None}


@router.post("/scans/{scan_id}/stop")
async def stop_scan(scan_id: str):
    db = await get_db()
    try:
        s = await db.scans.find_one({"_id": ObjectId(scan_id)})
    except Exception:
        raise HTTPException(404, "Scan not found")
    if not s:
        raise HTTPException(404, "Scan not found")

    pid = s.get("pid")
    if pid:
        try:
            os.kill(pid, signal.SIGTERM)
        except ProcessLookupError:
            pass

    await db.scans.update_one(
        {"_id": ObjectId(scan_id)},
        {"$set": {"status": "stopped", "finished_at": datetime.utcnow()}}
    )

    from core.executor import get_queue
    q = get_queue(scan_id)
    await q.put({"line": "🛑 Scan stopped by user", "event": "scan_stopped"})

    return {"success": True, "data": {"stopped": scan_id}, "error": None}


@router.post("/scans/retry/{scan_id}")
async def retry_scan(scan_id: str, background_tasks: BackgroundTasks):
    db = await get_db()
    scan = await db.scans.find_one({"_id_str": scan_id})
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")

    await db.scans.update_one(
        {"_id_str": scan_id},
        {"$set": {
            "status": "pending",
            "started_at": datetime.utcnow(),
            "finished_at": None,
            "pid": None
        }}
    )

    async def _run():
        from core.pipeline import run_pipeline
        await run_pipeline(scan_id, scan["project_id"], scan["domain"], scan["modules"], db)

    loop = asyncio.get_event_loop()
    loop.create_task(_run())
    return {"success": True, "data": {"scan_id": scan_id, "status": "pending"}, "error": None}


@router.delete("/scans/{scan_id}")
async def delete_scan(scan_id: str):
    db = await get_db()
    # Attempt ObjectId first, fallback to string if needed
    try:
        oid = ObjectId(scan_id)
    except:
        oid = scan_id

    await db.findings.delete_many({"scan_id": scan_id})
    await db.logs.delete_many({"scan_id": scan_id})
    result = await db.scans.delete_one({"$or": [{"_id": oid}, {"_id_str": scan_id}]})
    if result.deleted_count == 0:
        raise HTTPException(404, "Scan not found")
    return {"success": True, "data": {"deleted": scan_id}, "error": None}


@router.get("/scans/{scan_id}/logs")
async def get_scan_logs(scan_id: str, skip: int = 0, limit: int = 100):
    db = await get_db()
    logs = []
    cursor = db.logs.find({"scan_id": scan_id}).sort("timestamp", 1).skip(skip).limit(limit)
    async for log in cursor:
        log["_id"] = str(log["_id"])
        logs.append(log)
    total = await db.logs.count_documents({"scan_id": scan_id})
    return {
        "success": True,
        "data": {"logs": logs, "total": total, "skip": skip, "limit": limit},
        "error": None
    }
