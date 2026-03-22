import { useParams, useNavigate } from "react-router-dom";
import { useCallback, useEffect, useState } from "react";
import { useGameSocket } from "../hooks/useGameSocket";
import { CommunityCards } from "../components/CommunityCards";
import { PlayingCard } from "../components/PlayingCard";
import type { CardData, TableState } from "../types/game";
import "./TableView.css";

export function TableView() {
  const { gameId } = useParams<{ gameId: string }>();
  const navigate = useNavigate();
  const { state, connected, error } = useGameSocket<TableState>({
    gameId: gameId!,
    role: "table",
  });

  const handleNewGame = useCallback(async () => {
    const res = await fetch("/api/games", { method: "POST" });
    const data = await res.json();
    navigate(`/games/${data.game_id}/table`);
  }, [navigate]);

  if (error) {
    return (
      <div className="table-view">
        <div className="table-connecting">{error}</div>
      </div>
    );
  }

  if (!connected) {
    return (
      <div className="table-view">
        <div className="table-connecting">Connecting to game...</div>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="table-view">
        <div className="table-connecting">Waiting for game state...</div>
      </div>
    );
  }

  const players = Object.entries(state.players);
  const isShowdown = state.phase === "showdown";
  const isWaiting = state.phase === "waiting";

  const phaseLabels: Record<string, string> = {
    waiting: "Waiting for Players",
    pre_flop: "Pre-Flop",
    flop: "Flop",
    turn: "Turn",
    river: "River",
    showdown: "Showdown",
  };

  return (
    <div className="table-view">
      <div className="table-header">
        <span className="table-game-code">Game: {gameId}</span>
        <span className="table-phase">{phaseLabels[state.phase] ?? state.phase}</span>
        <span className="table-hand">Hand #{state.hand_number}</span>
      </div>

      <div className="felt">
        <div className="felt-racetrack" aria-hidden="true" />
        <div className="felt-texture" aria-hidden="true" />
        <div className="felt-inner">
        {/* Top player */}
        {players[0] && (
          <PlayerSeat
            name={players[0][1].name}
            chips={players[0][1].chips}
            bet={players[0][1].current_bet}
            isDealer={players[0][1].is_dealer}
            isTurn={state.current_turn === players[0][0]}
            folded={players[0][1].folded}
            holeCards={isShowdown ? players[0][1].hole_cards : undefined}
            handRank={isShowdown ? players[0][1].hand_rank : undefined}
            isWinner={isShowdown && state.winners?.includes(players[0][0])}
            handNumber={state.hand_number}
            position="top"
          />
        )}

        <div className="table-center">
          <CommunityCards cards={state.community_cards} handNumber={state.hand_number} size="lg" />
          <div className="pot-display">
            {state.pot > 0 && <span className="pot-amount">Pot: {state.pot}</span>}
          </div>
        </div>

        {/* Bottom player */}
        {players[1] && (
          <PlayerSeat
            name={players[1][1].name}
            chips={players[1][1].chips}
            bet={players[1][1].current_bet}
            isDealer={players[1][1].is_dealer}
            isTurn={state.current_turn === players[1][0]}
            folded={players[1][1].folded}
            holeCards={isShowdown ? players[1][1].hole_cards : undefined}
            handRank={isShowdown ? players[1][1].hand_rank : undefined}
            isWinner={isShowdown && state.winners?.includes(players[1][0])}
            handNumber={state.hand_number}
            position="bottom"
          />
        )}

        {isWaiting && players.length < 2 && (
          <div className="waiting-message">
            Waiting for {2 - players.length} more player{players.length === 0 ? "s" : ""}...
          </div>
        )}

        {isShowdown && state.winners && (
          <div className="winner-banner">
            {state.game_over
              ? `Game Over — ${state.winners.map((w) => state.players[w]?.name).join(" & ")} wins!`
              : `${state.winners.map((w) => state.players[w]?.name).join(" & ")} wins ${state.win_amount}!`}
            {state.game_over && (
              <button className="btn btn-gold table-new-game-btn" onClick={handleNewGame}>
                New Game
              </button>
            )}
          </div>
        )}
        </div>
      </div>
    </div>
  );
}

interface PlayerSeatProps {
  name: string;
  chips: number;
  bet: number;
  isDealer: boolean;
  isTurn: boolean;
  folded: boolean;
  holeCards?: CardData[];
  handRank?: string;
  isWinner?: boolean;
  handNumber: number;
  position: "top" | "bottom";
}

function PlayerSeat({
  name,
  chips,
  bet,
  isDealer,
  isTurn,
  folded,
  holeCards,
  handRank,
  isWinner,
  handNumber,
  position,
}: PlayerSeatProps) {
  const handKey =
    holeCards && holeCards.length > 0
      ? `${handNumber}-${holeCards.map((c) => c.display).join("|")}`
      : "";

  const [holeRevealed, setHoleRevealed] = useState(false);

  useEffect(() => {
    if (!handKey || !holeCards?.length) {
      setHoleRevealed(false);
      return;
    }
    setHoleRevealed(false);
    let cancelled = false;
    let tid: ReturnType<typeof setTimeout> | undefined;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (cancelled) return;
        const n = holeCards.length;
        const flipAfter = 560 + Math.max(0, n - 1) * 80 + 220;
        tid = window.setTimeout(() => {
          if (!cancelled) setHoleRevealed(true);
        }, flipAfter);
      });
    });
    return () => {
      cancelled = true;
      if (tid !== undefined) clearTimeout(tid);
    };
  }, [handKey, holeCards]);

  return (
    <div className={`player-seat ${position} ${isTurn ? "active-turn" : ""} ${folded ? "folded" : ""} ${isWinner ? "winner" : ""}`}>
      <div className="seat-info">
        <span className="seat-name">
          {name}
          {isDealer && <span className="dealer-chip">D</span>}
        </span>
        <span className="seat-chips">{chips} chips</span>
        {bet > 0 && <span className="seat-bet">Bet: {bet}</span>}
        {folded && <span className="seat-folded">Folded</span>}
        {handRank && <span className="seat-hand-rank">{handRank}</span>}
      </div>
      {holeCards && (
        <div className="seat-cards">
          {holeCards.map((card, i) => (
            <PlayingCard
              key={`${handKey}-${i}`}
              card={card}
              faceDown={!holeRevealed}
              size="md"
              highlight={isWinner}
              flipDelayMs={i * 85}
              dealMotion
              dealStaggerMs={i * 75}
              dealEpoch={`${handKey}-${position}-${i}-${card.display}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
