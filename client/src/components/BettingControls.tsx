import { useState } from "react";
import "./BettingControls.css";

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
  const [raiseAmount, setRaiseAmount] = useState(Math.min(minRaise, maxRaise));

  const canFold = legalActions.includes("fold");
  const canCheck = legalActions.includes("check");
  const canCall = legalActions.includes("call");
  const canRaise = legalActions.includes("raise");
  const canAllIn = legalActions.includes("all_in");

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
        <div className="raise-controls">
          <input
            type="range"
            min={minRaise}
            max={maxRaise}
            value={raiseAmount}
            onChange={(e) => setRaiseAmount(Number(e.target.value))}
            className="raise-slider"
          />
          <button
            className="btn btn-raise"
            onClick={() => onAction("raise", raiseAmount)}
          >
            Raise {raiseAmount}
          </button>
        </div>
      )}
    </div>
  );
}
