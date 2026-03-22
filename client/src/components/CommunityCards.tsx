import type { CardData } from "../types/game";
import { PlayingCard } from "./PlayingCard";
import "./CommunityCards.css";

interface Props {
  cards: CardData[];
  size?: "sm" | "md" | "lg";
}

export function CommunityCards({ cards, size = "lg" }: Props) {
  const slots = Array.from({ length: 5 }, (_, i) => cards[i] ?? null);

  return (
    <div className="community-cards">
      {slots.map((card, i) =>
        card ? (
          <PlayingCard key={i} card={card} size={size} />
        ) : (
          <div key={i} className={`card-slot-empty ${size}`} />
        )
      )}
    </div>
  );
}
