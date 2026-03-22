import { useState } from "react";
import { useNavigate } from "react-router-dom";
import type { GameSession } from "../types/game";
import "./Lobby.css";

export function Lobby() {
  const navigate = useNavigate();
  const [gameCode, setGameCode] = useState("");
  const [playerName, setPlayerName] = useState("");
  const [createdGameId, setCreatedGameId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleCreate() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/games", { method: "POST" });
      const data = await res.json();
      setCreatedGameId(data.game_id);
      navigate(`/games/${data.game_id}/table`);
    } catch {
      setError("Failed to create game");
    } finally {
      setLoading(false);
    }
  }

  async function handleJoin() {
    const code = (gameCode || createdGameId || "").trim().toLowerCase();
    const name = playerName.trim();
    if (!code || !name) {
      setError("Enter a game code and your name");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/games/${code}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ player_name: name }),
      });

      if (!res.ok) {
        const err = await res.json();
        setError(err.detail || "Failed to join");
        return;
      }

      const data = await res.json();
      const session: GameSession = {
        gameId: code,
        role: data.role,
        token: data.player_token,
        playerName: name,
      };
      sessionStorage.setItem(`poker_session_${code}`, JSON.stringify(session));
      navigate(`/games/${code}/hand`);
    } catch {
      setError("Failed to join game");
    } finally {
      setLoading(false);
    }
  }

  function handleOpenTable() {
    const code = (gameCode || createdGameId || "").trim().toLowerCase();
    if (!code) {
      setError("Enter or create a game code first");
      return;
    }
    navigate(`/games/${code}/table`);
  }

  return (
    <div className="lobby">
      <div className="lobby-card">
        <h1 className="lobby-title">Poker</h1>
        <p className="lobby-subtitle">Local Network Texas Hold'em</p>

        {!createdGameId ? (
          <button className="btn btn-gold lobby-btn" onClick={handleCreate} disabled={loading}>
            New Game
          </button>
        ) : (
          <div className="game-created">
            <p className="game-code-label">Game Code</p>
            <p className="game-code">{createdGameId}</p>
            <p className="game-code-hint">Share this code with your partner</p>
          </div>
        )}

        <div className="divider">
          <span>Join a Game</span>
        </div>

        <input
          type="text"
          placeholder="Game code"
          value={gameCode || createdGameId || ""}
          onChange={(e) => setGameCode(e.target.value)}
          maxLength={6}
          className="lobby-input"
        />
        <input
          type="text"
          placeholder="Your name"
          value={playerName}
          onChange={(e) => setPlayerName(e.target.value)}
          className="lobby-input"
          onKeyDown={(e) => e.key === "Enter" && handleJoin()}
        />

        <div className="lobby-actions">
          <button className="btn btn-primary lobby-btn" onClick={handleJoin} disabled={loading}>
            Join as Player
          </button>
          <button className="btn btn-table lobby-btn" onClick={handleOpenTable} disabled={loading}>
            Open Table View
          </button>
        </div>

        {error && <p className="lobby-error">{error}</p>}
      </div>
    </div>
  );
}
