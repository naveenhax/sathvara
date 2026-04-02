# WebSocket log streaming
"""GET /ws/logs/{scan_id} — WebSocket, stream from asyncio.Queue"""
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from core.executor import get_queue
import asyncio

router = APIRouter()


@router.websocket("/ws/logs/{scan_id}")
async def stream_logs(websocket: WebSocket, scan_id: str):
    await websocket.accept()
    q = get_queue(scan_id)
    try:
        while True:
            msg = await asyncio.wait_for(q.get(), timeout=60)
            await websocket.send_json(msg)
            if msg.get("event") in ("scan_complete", "scan_error", "scan_stopped"):
                break
    except (WebSocketDisconnect, asyncio.TimeoutError):
        pass
