# SCOPED — every query filters by project_id
"""Projects router — CRUD + stats with cascade delete."""
from fastapi import APIRouter, HTTPException
from db.mongo import get_db
from models.project import ProjectCreate, ProjectUpdate
from datetime import datetime
from bson import ObjectId

router = APIRouter(tags=["projects"])


def _id(doc):
    """Convert ObjectId to string."""
    if doc and "_id" in doc:
        doc["_id"] = str(doc["_id"])
    return doc


@router.post("/projects")
async def create_project(body: ProjectCreate):
    db = await get_db()
    doc = {
        **body.model_dump(),
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow(),
    }
    result = await db.projects.insert_one(doc)
    doc["_id"] = str(result.inserted_id)
    return {"success": True, "data": doc, "error": None}


@router.get("/projects")
async def list_projects():
    db = await get_db()
    projects = []
    async for p in db.projects.find().sort("created_at", -1):
        p["_id"] = str(p["_id"])
        count = await db.findings.count_documents({"project_id": p["_id"]})
        p["findings_count"] = count
        projects.append(p)
    return {"success": True, "data": projects, "error": None}


@router.get("/projects/{project_id}")
async def get_project(project_id: str):
    db = await get_db()
    try:
        p = await db.projects.find_one({"_id": ObjectId(project_id)})
    except Exception:
        raise HTTPException(404, "Project not found")
    if not p:
        raise HTTPException(404, "Project not found")
    return {"success": True, "data": _id(p), "error": None}


@router.put("/projects/{project_id}")
async def update_project(project_id: str, body: ProjectUpdate):
    db = await get_db()
    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    updates["updated_at"] = datetime.utcnow()
    result = await db.projects.update_one(
        {"_id": ObjectId(project_id)}, {"$set": updates}
    )
    if result.matched_count == 0:
        raise HTTPException(404, "Project not found")
    p = await db.projects.find_one({"_id": ObjectId(project_id)})
    return {"success": True, "data": _id(p), "error": None}


@router.delete("/projects/{project_id}")
async def delete_project(project_id: str):
    db = await get_db()
    # Cascade delete: project + scans + findings + logs + config
    await db.scans.delete_many({"project_id": project_id})
    await db.findings.delete_many({"project_id": project_id})
    await db.logs.delete_many({"project_id": project_id})
    await db.config.delete_many({"project_id": project_id})
    result = await db.projects.delete_one({"_id": ObjectId(project_id)})
    if result.deleted_count == 0:
        raise HTTPException(404, "Project not found")
    return {"success": True, "data": {"deleted": project_id}, "error": None}


@router.get("/projects/{project_id}/stats")
async def get_project_stats(project_id: str):
    db = await get_db()
    total = await db.findings.count_documents({"project_id": project_id})

    severity_counts = {}
    for sev in ["critical", "high", "medium", "low", "info"]:
        severity_counts[sev] = await db.findings.count_documents({
            "project_id": project_id,
            "severity": sev
        })

    # Last scan
    last_scan = await db.scans.find_one(
        {"project_id": project_id},
        sort=[("started_at", -1)]
    )
    if last_scan:
        last_scan["_id"] = str(last_scan["_id"])

    # Subdomains
    subdomain_list = await db.findings.distinct(
        "url",
        {"project_id": project_id, "type": "subdomain"}
    )

    # Type counts
    type_counts = {}
    types = await db.findings.distinct("type", {"project_id": project_id})
    for t in types:
        type_counts[t] = await db.findings.count_documents({
            "project_id": project_id,
            "type": t
        })

    return {
        "success": True,
        "data": {
            "total": total,
            "by_severity": severity_counts,
            "by_type": type_counts,
            "last_scan": last_scan,
            "subdomains": len(subdomain_list),
        },
        "error": None
    }
