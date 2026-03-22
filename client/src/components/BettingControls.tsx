import "./BettingControls.css";

const BIG_BLIND = 20;

interface Props {
  legalActions: string[];
  minRaise: number;
  currentBet: number;
  yourBet: number;
  yourChips: number;
  onAction: (action: string, amount?: number) => void;
}

export function BettingControls({
  legalActions,
  minRaise,
  currentBet,
  yourBet,
  yourChips,
  onAction,
}: Props) {
  const toCall = currentBet - yourBet;
  const maxRaise = yourChips - toCall;

  const canFold = legalActions.includes("fold");
  const canCheck = legalActions.includes("check");
  const canCall = legalActions.includes("call");
  const canRaise = legalActions.includes("raise");
  const canAllIn = legalActions.includes("all_in");

  const raisePresets = [BIG_BLIND, BIG_BLIND * 2, BIG_BLIND * 4];

  return (
    <div className="betting-controls">
      <div className="betting-buttons">
        {canFold && (
          <button className="btn btn-danger" onClick={() => onAction("fold")}>
            Fold
          </button>
        )}
        {canCheck && (
          <button className="btn btn-primary" onClick={() => onAction("check")}>
            Check
          </button>
        )}
        {canCall && (
          <button className="btn btn-primary" onClick={() => onAction("call")}>
            Call {toCall}
          </button>
        )}
        {canAllIn && (
          <button className="btn btn-gold" onClick={() => onAction("all_in")}>
            All In
          </button>
        )}
      </div>

      {canRaise && (
        <div className="raise-presets">
          {raisePresets.map((amount) => {
            const clamped = Math.max(minRaise, Math.min(amount, maxRaise));
            if (clamped > maxRaise) return null;
            return (
              <button
                key={amount}
                className="btn btn-raise"
                onClick={() => onAction("raise", clamped)}
              >
                Raise {clamped}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
