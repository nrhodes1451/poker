from __future__ import annotations

from pydantic import BaseModel


class CreateGameResponse(BaseModel):
    game_id: str


class JoinGameRequest(BaseModel):
    player_name: str


class JoinGameResponse(BaseModel):
    role: str
    player_token: str
    player_id: str


class GameInfoResponse(BaseModel):
    game_id: str
    phase: str
    player_count: int
    player_names: list[str]


class GameAction(BaseModel):
    action: str
    amount: int = 0


class WSMessage(BaseModel):
    type: str
    data: dict
