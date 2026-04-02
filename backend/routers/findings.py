# SCOPED — every query filters by project_id
"""Findings router — list, filter, export, clear."""
from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from db.mongo import get_db
from bson import ObjectId
import csv
import io
import json

router = APIRouter(tags=["findings"])


@router.get("/findings/{project_id}")
async def list_findings(
    project_id: str,
    severity: str = None,
    type: str = None,
    subdomain: str = None,
    search: str = None,
    skip: int = 0,
    limit: int = 100
):
    db = await get_db()
    query = {"project_id": project_id}

    if severity:
        query["severity"] = severity
    if type:
        query["type"] = type
    if subdomain:
        query["url"] = {"$regex": subdomain, "$options": "i"}
    if search:
        query["$or"] = [
            {"url": {"$regex": search, "$options": "i"}},
            {"detail": {"$regex": search, "$options": "i"}},
            {"type": {"$regex": search, "$options": "i"}},
        ]

    total = await db.findings.count_documents(query)
    findings = []
    cursor = db.findings.find(query).sort("found_at", -1).skip(skip).limit(limit)
    async for f in cursor:
        f["_id"] = str(f["_id"])
        findings.append(f)

    return {
        "success": True,
        "data": {"findings": findings, "total": total, "skip": skip, "limit": limit},
        "error": None
    }


@router.get("/findings/{project_id}/export")
async def export_findings(project_id: str, format: str = "json"):
    db = await get_db()
    findings = []
    async for f in db.findings.find({"project_id": project_id}).sort("found_at", -1):
        f["_id"] = str(f["_id"])
        if "found_at" in f:
            f["found_at"] = str(f["found_at"])
        findings.append(f)

    if format == "csv":
        output = io.StringIO()
        if findings:
            writer = csv.DictWriter(output, fieldnames=findings[0].keys())
            writer.writeheader()
            writer.writerows(findings)
        content = output.getvalue()
        return StreamingResponse(
            io.BytesIO(content.encode()),
            media_type="text/csv",
            headers={"Content-Disposition": f"attachment; filename=findings_{project_id}.csv"}
        )
    else:
        content = json.dumps(findings, indent=2, default=str)
        return StreamingResponse(
            io.BytesIO(content.encode()),
            media_type="application/json",
            headers={"Content-Disposition": f"attachment; filename=findings_{project_id}.json"}
        )


@router.delete("/findings/{project_id}")
async def clear_findings(project_id: str):
    db = await get_db()
    result = await db.findings.delete_many({"project_id": project_id})
    return {
        "success": True,
        "data": {"deleted_count": result.deleted_count},
        "error": None
    }
