import type { CardData } from "../types/game";
import "./PlayingCard.css";

interface Props {
  card?: CardData;
  faceDown?: boolean;
  size?: "sm" | "md" | "lg";
  highlight?: boolean;
}

export function PlayingCard({ card, faceDown, size = "md", highlight }: Props) {
  if (faceDown || !card) {
    return (
      <div className={`playing-card card-back ${size} ${highlight ? "highlight" : ""}`}>
        <div className="card-back-pattern" />
      </div>
    );
  }

  return (
    <div className={`playing-card ${size} ${card.color} ${highlight ? "highlight" : ""}`}>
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
  );
}
