import type { CardData } from "../types/game";
import { PlayingCard } from "./PlayingCard";
import "./CommunityCards.css";

interface Props {
  cards: CardData[];
  size?: "sm" | "md" | "lg";
  handNumber: number;
}

export function CommunityCards({ cards, size = "lg", handNumber }: Props) {
  const slots = Array.from({ length: 5 }, (_, i) => cards[i] ?? null);

  return (
    <div className="community-cards">
      {slots.map((card, i) =>
        card ? (
          <PlayingCard
            key={`${handNumber}-${i}-${card.display}`}
            card={card}
            size={size}
            dealMotion
            dealStaggerMs={i * 70}
            dealEpoch={`${handNumber}-${i}-${card.display}`}
          />
        ) : (
          <div key={i} className={`card-slot-empty ${size}`} />
        ),
      )}
    </div>
  );
}
