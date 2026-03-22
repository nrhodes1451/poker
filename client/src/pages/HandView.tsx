import { useParams, useNavigate } from "react-router-dom";
import { useCallback } from "react";
import { useGameSocket } from "../hooks/useGameSocket";
import { PlayerHand } from "../components/PlayerHand";
import { BettingControls } from "../components/BettingControls";
import type { HandState, GameSession } from "../types/game";
import "./HandView.css";

export function HandView() {
  const { gameId } = useParams<{ gameId: string }>();
  const navigate = useNavigate();

  const raw = sessionStorage.getItem(`poker_session_${gameId}`);
  if (!raw) {
    return (
      <div className="hand-view">
        <div className="hand-no-session">
          <p>No session found for this game.</p>
          <button className="btn btn-primary" onClick={() => navigate("/")}>
            Back to Lobby
          </button>
        </div>
      </div>
    );
  }

  const session: GameSession = JSON.parse(raw);
  return <HandViewInner gameId={gameId!} session={session} />;
}

function HandViewInner({ gameId, session }: { gameId: string; session: GameSession }) {
  const navigate = useNavigate();
  const { state, connected, error, sendAction, sendNextHand } = useGameSocket<HandState>({
    gameId,
    role: session.role,
    token: session.token,
  });

  const handleNewGame = useCallback(() => {
    sessionStorage.removeItem(`poker_session_${gameId}`);
    navigate("/");
  }, [gameId, navigate]);

  if (!connected) {
    return (
      <div className="hand-view">
        <div className="hand-status">Connecting...</div>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="hand-view">
        <div className="hand-status">Waiting for game state...</div>
      </div>
    );
  }

  const isShowdown = state.phase === "showdown";
  const isWaiting = state.phase === "waiting";
  const isWinner = state.winners?.includes(session.role);

  const phaseLabels: Record<string, string> = {
    waiting: "Waiting",
    pre_flop: "Pre-Flop",
    flop: "Flop",
    turn: "Turn",
    river: "River",
    showdown: "Showdown",
  };

  return (
    <div className="hand-view">
      <div className="hand-header">
        <div className="hand-header-left">
          <span className="hand-player-name">{session.playerName}</span>
          {state.is_dealer && <span className="hand-dealer-chip">D</span>}
        </div>
        <span className="hand-phase">{phaseLabels[state.phase] ?? state.phase}</span>
        <span className="hand-chips">{state.your_chips}</span>
      </div>

      {isWaiting ? (
        <div className="hand-waiting">
          <p>
            {(state.player_count ?? 0) < 2
              ? "Waiting for other player to join..."
              : "Both players joined! Starting soon..."}
          </p>
          <p className="hand-game-code">Game: {gameId}</p>
        </div>
      ) : (
        <>
          <div className="hand-info-bar">
            <span>Pot: <strong>{state.pot}</strong></span>
            <span>Opp: <strong>{state.opponent_chips}</strong></span>
            {state.opponent_folded && <span className="opp-folded">Opp Folded</span>}
          </div>

          <div className="hand-cards-area">
            <PlayerHand cards={state.your_cards} handNumber={state.hand_number} size="lg" />
          </div>

          {isShowdown ? (
            <div className="hand-showdown">
              <div className={`showdown-result ${isWinner ? "win" : "lose"}`}>
                {isWinner
                  ? `${state.your_name} wins ${state.win_amount}!`
                  : `${state.opponent_name} wins ${state.win_amount}!`}
              </div>
              {state.your_hand_rank && (
                <div className="showdown-hand-rank">Your hand: {state.your_hand_rank}</div>
              )}
              {state.opponent_cards && (
                <div className="showdown-opponent">
                  <span className="showdown-label">Opponent's hand:</span>
                  <div className="showdown-opponent-cards">
                    {state.opponent_cards.map((card, i) => (
                      <span key={i} className={`mini-card ${card.color}`}>
                        {card.display}
                      </span>
                    ))}
                  </div>
                  {state.opponent_hand_rank && (
                    <span className="showdown-opp-rank">{state.opponent_hand_rank}</span>
                  )}
                </div>
              )}
              {state.game_over ? (
                <>
                  <div className="game-over-banner">
                    Game Over — {isWinner ? state.your_name : state.opponent_name} wins!
                  </div>
                  <button className="btn btn-gold next-hand-btn" onClick={handleNewGame}>
                    New Game
                  </button>
                </>
              ) : (
                <button className="btn btn-gold next-hand-btn" onClick={sendNextHand}>
                  Next Hand
                </button>
              )}
            </div>
          ) : state.is_your_turn ? (
            <BettingControls
              legalActions={state.legal_actions}
              minRaise={state.min_raise}
              currentBet={state.current_bet}
              yourBet={state.your_bet}
              yourChips={state.your_chips}
              onAction={sendAction}
            />
          ) : (
            <div className="hand-waiting-turn">Waiting for opponent...</div>
          )}
        </>
      )}

      {error && <div className="hand-error">{error}</div>}
    </div>
  );
}
