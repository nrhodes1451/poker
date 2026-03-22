from __future__ import annotations

import uuid
import asyncio
import logging
from fastapi import WebSocket

from .game import TexasHoldem

logger = logging.getLogger(__name__)


class GameRoom:
    def __init__(self, game_id: str) -> None:
        self.game_id = game_id
        self.game = TexasHoldem()
        self.connections: dict[str, WebSocket] = {}
        self.player_tokens: dict[str, str] = {}  # token -> player_id
        self.player_roles: dict[str, str] = {}  # player_id -> role (player1/player2)
        self._lock = asyncio.Lock()

    def add_player(self, name: str) -> tuple[str, str, str]:
        """Add a player. Returns (player_id, role, token)."""
        role_num = len(self.player_roles) + 1
        if role_num > 2:
            raise ValueError("Game is full")

        player_id = f"player{role_num}"
        role = player_id
        token = uuid.uuid4().hex[:16]

        self.game.add_player(player_id, name)
        self.player_tokens[token] = player_id
        self.player_roles[player_id] = role

        return player_id, role, token

    def validate_token(self, token: str) -> str | None:
        return self.player_tokens.get(token)


class GameManager:
    def __init__(self) -> None:
        self.rooms: dict[str, GameRoom] = {}

    def create_game(self) -> str:
        game_id = uuid.uuid4().hex[:6]
        while game_id in self.rooms:
            game_id = uuid.uuid4().hex[:6]
        self.rooms[game_id] = GameRoom(game_id)
        return game_id

    def get_room(self, game_id: str) -> GameRoom | None:
        return self.rooms.get(game_id)

    async def connect(self, game_id: str, role: str, websocket: WebSocket) -> None:
        room = self.rooms.get(game_id)
        if not room:
            return
        await websocket.accept()
        room.connections[role] = websocket
        logger.info(f"Connected: {role} to game {game_id}")

    async def disconnect(self, game_id: str, role: str) -> None:
        room = self.rooms.get(game_id)
        if room and role in room.connections:
            del room.connections[role]
            logger.info(f"Disconnected: {role} from game {game_id}")

    async def broadcast(self, game_id: str) -> None:
        room = self.rooms.get(game_id)
        if not room:
            return

        game = room.game
        stale: list[str] = []

        for role, ws in room.connections.items():
            try:
                if role == "table":
                    data = game.get_table_state()
                elif role in ("player1", "player2"):
                    data = game.get_hand_state(role)
                else:
                    continue
            except Exception as e:
                logger.error(f"Error building state for {role} in {game_id}: {e}")
                continue

            try:
                await ws.send_json({"type": "state", "data": data})
            except Exception:
                stale.append(role)

        for role in stale:
            await self.disconnect(game_id, role)
