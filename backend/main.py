"""SATHVARA — सत्वर — Bug Bounty Automation. Port 6969."""
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import uvicorn
import os
from dotenv import load_dotenv

# Globally inject tool paths into current process environment
env_path = os.environ.get("PATH", "")
go_bin = os.path.expanduser("~/go/bin")
local_bin = os.path.expanduser("~/.local/bin")
if go_bin not in env_path:
    os.environ["PATH"] = f"{go_bin}:{local_bin}:{env_path}"

load_dotenv()


@asynccontextmanager
async def lifespan(app: FastAPI):
    from db.mongo import get_db
    db = await get_db()
    await db.findings.create_index([("project_id", 1), ("severity", 1)])
    await db.findings.create_index([("project_id", 1), ("type", 1)])
    await db.projects.create_index("domain")
    print("⚡ SATHVARA — सत्वर — Port 6969")
    yield



app = FastAPI(title="SATHVARA", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("ALLOWED_ORIGINS", "").split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

from routers import projects, scans, findings, config, ws

app.include_router(projects.router, prefix="/api")
app.include_router(scans.router, prefix="/api")
app.include_router(findings.router, prefix="/api")
app.include_router(config.router, prefix="/api")
app.include_router(ws.router)

from fastapi.responses import FileResponse

try:
    app.mount("/assets", StaticFiles(directory="../frontend/dist/assets"), name="assets")
except RuntimeError:
    pass  # frontend not built yet

@app.get("/{catchall:path}")
async def serve_react_app(catchall: str):
    if catchall.startswith("api/") or catchall.startswith("ws/"):
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Not Found")
    
    file_path = os.path.join("../frontend/dist", catchall)
    if os.path.isfile(file_path):
        return FileResponse(file_path)
    
    return FileResponse("../frontend/dist/index.html")

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=6969, reload=True)
