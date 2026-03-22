from __future__ import annotations

import logging
from pathlib import Path
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, WebSocket, WebSocketDisconnect, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from .manager import GameManager
from .models import (
    CreateGameResponse,
    JoinGameRequest,
    JoinGameResponse,
    GameInfoResponse,
    GameAction,
)
from .game import ActionType, Phase

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

manager = GameManager()


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Poker server starting up")
    yield
    logger.info("Poker server shutting down")


app = FastAPI(title="Poker", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# --- HTTP Routes ---

@app.post("/api/games", response_model=CreateGameResponse)
async def create_game():
    game_id = manager.create_game()
    logger.info(f"Created game: {game_id}")
    return CreateGameResponse(game_id=game_id)


@app.post("/api/games/{game_id}/join", response_model=JoinGameResponse)
async def join_game(game_id: str, req: JoinGameRequest):
    room = manager.get_room(game_id)
    if not room:
        raise HTTPException(status_code=404, detail="Game not found")

    try:
        player_id, role, token = room.add_player(req.player_name)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    logger.info(f"Player '{req.player_name}' joined game {game_id} as {role}")
    return JoinGameResponse(role=role, player_token=token, player_id=player_id)


@app.get("/api/games/{game_id}", response_model=GameInfoResponse)
async def get_game_info(game_id: str):
    room = manager.get_room(game_id)
    if not room:
        raise HTTPException(status_code=404, detail="Game not found")

    return GameInfoResponse(
        game_id=game_id,
        phase=room.game.phase.value,
        player_count=len(room.game.players),
        player_names=[p.name for p in room.game.players.values()],
    )


@app.post("/api/games/{game_id}/start")
async def start_game(game_id: str):
    room = manager.get_room(game_id)
    if not room:
        raise HTTPException(status_code=404, detail="Game not found")

    try:
        room.game.start_hand()
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    await manager.broadcast(game_id)
    return {"status": "started"}


@app.post("/api/games/{game_id}/next-hand")
async def next_hand(game_id: str):
    room = manager.get_room(game_id)
    if not room:
        raise HTTPException(status_code=404, detail="Game not found")

    if room.game.phase != Phase.SHOWDOWN:
        raise HTTPException(status_code=400, detail="Hand is still in progress")

    room.game.start_hand()
    await manager.broadcast(game_id)
    return {"status": "new_hand_started"}


# --- WebSocket ---

@app.websocket("/ws/games/{game_id}/{role}")
async def game_websocket(
    websocket: WebSocket,
    game_id: str,
    role: str,
    token: str = Query(default=""),
):
    room = manager.get_room(game_id)
    if not room:
        await websocket.accept()
        await websocket.send_json({"type": "error", "data": {"message": "Game not found", "fatal": True}})
        await websocket.close(code=4004, reason="Game not found")
        return

    if role in ("player1", "player2"):
        player_id = room.validate_token(token)
        if player_id != role:
            await websocket.accept()
            await websocket.send_json({"type": "error", "data": {"message": "Invalid token", "fatal": True}})
            await websocket.close(code=4001, reason="Invalid token")
            return

    await manager.connect(game_id, role, websocket)

    try:
        # Auto-start when both players are connected and game is waiting
        if (
            room.game.phase == Phase.WAITING
            and len(room.game.players) == 2
            and "player1" in room.connections
            and "player2" in room.connections
        ):
            async with room._lock:
                room.game.start_hand()

        await manager.broadcast(game_id)

        while True:
            data = await websocket.receive_json()
            msg_type = data.get("type")

            if msg_type == "action":
                action_data = data.get("data", {})
                action_str = action_data.get("action")
                amount = action_data.get("amount", 0)

                try:
                    action = ActionType(action_str)
                    async with room._lock:
                        room.game.perform_action(role, action, amount)
                    await manager.broadcast(game_id)
                except (ValueError, KeyError) as e:
                    await websocket.send_json({
                        "type": "error",
                        "data": {"message": str(e)},
                    })

            elif msg_type == "next_hand":
                if room.game.phase == Phase.SHOWDOWN:
                    async with room._lock:
                        room.game.start_hand()
                    await manager.broadcast(game_id)

    except WebSocketDisconnect:
        await manager.disconnect(game_id, role)
    except Exception as e:
        logger.error(f"WebSocket error for {role} in {game_id}: {e}")
        await manager.disconnect(game_id, role)


# --- Static files (production: serve built React app) ---

client_dist = Path(__file__).parent.parent / "client" / "dist"
if client_dist.exists():
    app.mount("/assets", StaticFiles(directory=str(client_dist / "assets")), name="assets")

    @app.get("/{full_path:path}")
    async def serve_spa(request: Request, full_path: str):
        """Serve index.html for all non-API/WS routes (SPA catch-all)."""
        file_path = client_dist / full_path
        if full_path and file_path.is_file():
            return FileResponse(file_path)
        return FileResponse(client_dist / "index.html")
