# SCOPED — every query filters by project_id
"""Config router — get, save, test tools."""
from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from db.mongo import get_db
import shutil
import os

router = APIRouter(tags=["config"])

DEFAULT_CONFIG = {
    "tool_paths": {
        "subfinder": "subfinder",
        "httpx": "httpx",
        "nuclei": "nuclei",
        "nuclei_templates": "~/nuclei-templates",
        "gau": "gau",
        "dalfox": "dalfox",
        "katana": "katana",
        "waybackurls": "waybackurls",
        "assetfinder": "assetfinder",
        "anew": "anew",
        "gf": "gf",
        "uro": "uro",
        "freq": "freq",
        "gospider": "gospider",
        "sqlmap": "sqlmap",
        "ffuf": "ffuf",
        "page-fetch": "page-fetch",
        "qsreplace": "qsreplace",
    },
    "api_keys": {
        "burp_collaborator": "",
        "shodan": "",
        "chaos": "",
        "knoxss": "",
    },
    "wordlists": {
        "lfi": "lfi.txt",
        "directories": "directory-list-2.3-medium.txt",
    },
    "nuclei_severity": ["critical", "high", "medium"],
    "scan_timeout": 1800,
    "threads": 200,
}


@router.get("/config/{project_id}")
async def get_config(project_id: str):
    db = await get_db()
    cfg = await db.config.find_one({"project_id": project_id})
    if cfg:
        cfg["_id"] = str(cfg["_id"])
    else:
        cfg = {**DEFAULT_CONFIG, "project_id": project_id}
    return {"success": True, "data": cfg, "error": None}


@router.post("/config/{project_id}")
async def save_config(project_id: str, body: dict):
    db = await get_db()
    body["project_id"] = project_id
    # Remove _id if present to avoid duplicate key
    body.pop("_id", None)

    existing = await db.config.find_one({"project_id": project_id})
    if existing:
        await db.config.update_one(
            {"project_id": project_id},
            {"$set": body}
        )
    else:
        await db.config.insert_one(body)

    cfg = await db.config.find_one({"project_id": project_id})
    cfg["_id"] = str(cfg["_id"])
    return {"success": True, "data": cfg, "error": None}


@router.post("/config/{project_id}/test")
async def test_tools(project_id: str, body: dict | None = None):
    db = await get_db()
    
    if body and "tool_paths" in body:
        tool_paths = body["tool_paths"]
    else:
        cfg = await db.config.find_one({"project_id": project_id})
        if not cfg:
            cfg = DEFAULT_CONFIG
        tool_paths = cfg.get("tool_paths", DEFAULT_CONFIG["tool_paths"])

    results = {}

    # Inject standard locations into path for testing purposes
    env_path = os.environ.get("PATH", "")
    go_bin = os.path.expanduser("~/go/bin")
    local_bin = os.path.expanduser("~/.local/bin")
    test_path = f"{go_bin}:{local_bin}:{env_path}"

    for tool, path in tool_paths.items():
        if tool == "nuclei_templates":
            # For nuclei_templates, check if the path is a directory
            expanded_path = os.path.expanduser(path)
            results[tool] = "ok" if os.path.isdir(expanded_path) else "missing"
        else:
            # For other tools, check if the executable can be found in the extended PATH
            expanded_path = os.path.expanduser(path) if path.startswith("~/") else path
            # For non-absolute paths, check our extended test_path instead of system PATH
            res = shutil.which(expanded_path if expanded_path else tool, path=test_path)
            results[tool] = "ok" if res else "missing"

    return {"success": True, "data": results, "error": None}
