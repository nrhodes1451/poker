import { useEffect, useMemo, useState } from "react";
import type { CardData } from "../types/game";
import { PlayingCard } from "./PlayingCard";
import "./PlayerHand.css";

interface Props {
  cards: CardData[];
  size?: "sm" | "md" | "lg" | "xl";
  handNumber: number;
}

export function PlayerHand({ cards, size = "lg", handNumber }: Props) {
  const dealEpoch = useMemo(
    () => `${handNumber}-${cards.map((c) => c.display).join("|")}`,
    [handNumber, cards],
  );

  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    if (!cards.length) {
      setRevealed(false);
      return;
    }
    setRevealed(false);
    let cancelled = false;
    const flipDelay = 520 + Math.max(0, cards.length - 1) * 75 + 200;
    const tid = window.setTimeout(() => {
      if (!cancelled) setRevealed(true);
    }, flipDelay);
    return () => {
      cancelled = true;
      clearTimeout(tid);
    };
  }, [dealEpoch, cards.length]);

  return (
    <div className="player-hand">
      {cards.map((card, i) => (
        <PlayingCard
          key={`${dealEpoch}-${i}`}
          card={card}
          faceDown={!revealed}
          size={size}
          dealMotion
          dealStaggerMs={i * 80}
          dealEpoch={dealEpoch}
          flipDelayMs={i * 90}
        />
      ))}
    </div>
  );
}
