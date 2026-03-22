import type { CardData } from "../types/game";
import { PlayingCard } from "./PlayingCard";
import "./PlayerHand.css";

interface Props {
  cards: CardData[];
  size?: "sm" | "md" | "lg";
}

export function PlayerHand({ cards, size = "lg" }: Props) {
  return (
    <div className="player-hand">
      {cards.map((card, i) => (
        <PlayingCard key={i} card={card} size={size} />
      ))}
    </div>
  );
}
