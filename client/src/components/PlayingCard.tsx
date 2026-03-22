import type { CSSProperties } from "react";
import { useEffect, useState } from "react";
import type { CardData } from "../types/game";
import "./PlayingCard.css";

interface Props {
  card?: CardData;
  faceDown?: boolean;
  size?: "sm" | "md" | "lg" | "xl";
  highlight?: boolean;
  /** Staggers flip transition when multiple cards reveal together */
  flipDelayMs?: number;
  /** Slide in from deck position on mount / when dealEpoch changes */
  dealMotion?: boolean;
  dealStaggerMs?: number;
  /** Bumps entry animation when the hand or card set changes */
  dealEpoch?: string;
}

export function PlayingCard({
  card,
  faceDown = false,
  size = "md",
  highlight,
  flipDelayMs = 0,
  dealMotion = false,
  dealStaggerMs = 0,
  dealEpoch = "",
}: Props) {
  const delayStyle = {
    "--playing-card-flip-delay": `${flipDelayMs}ms`,
    "--playing-card-deal-delay": `${dealStaggerMs}ms`,
  } as CSSProperties;

  const [dealLanded, setDealLanded] = useState(!dealMotion || !card);

  useEffect(() => {
    if (!dealMotion || !card) {
      setDealLanded(true);
      return;
    }
    setDealLanded(false);
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setDealLanded(true));
    });
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
    };
  }, [dealMotion, card, dealEpoch]);

  if (!card) {
    return (
      <div
        className={`playing-card playing-card--flat-back card-back ${size} ${highlight ? "highlight" : ""}`}
        aria-hidden
      >
        <div className="card-back-pattern" />
      </div>
    );
  }

  const label = faceDown ? "Hidden card" : card.display;

  const dealLandedClass = dealLanded ? "playing-card-deal--landed" : "";

  return (
    <div
      className={`playing-card playing-card-scene ${size} ${card.color} ${highlight ? "highlight" : ""}`}
      style={delayStyle}
      aria-label={label}
    >
      <div className={`playing-card-deal ${dealLandedClass}`}>
        <div
          className={`playing-card-inner ${faceDown ? "playing-card-inner--face-down" : ""}`}
        >
          <div className={`playing-card-face playing-card-face--front ${card.color}`}>
            <div className="card-corner top-left">
              <span className="card-rank">{card.rank_name}</span>
              <span className="card-suit">{card.suit_symbol}</span>
            </div>
            <div className="card-center">
              <span className="card-suit-large">{card.suit_symbol}</span>
            </div>
            <div className="card-corner bottom-right">
              <span className="card-rank">{card.rank_name}</span>
              <span className="card-suit">{card.suit_symbol}</span>
            </div>
          </div>
          <div className="playing-card-face playing-card-face--back card-back">
            <div className="card-back-pattern" />
          </div>
        </div>
      </div>
    </div>
  );
}
