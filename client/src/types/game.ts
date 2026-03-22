export interface CardData {
  rank: number;
  rank_name: string;
  suit: string;
  suit_symbol: string;
  color: "red" | "black";
  display: string;
}

export interface PlayerInfo {
  name: string;
  chips: number;
  current_bet: number;
  folded: boolean;
  is_dealer: boolean;
  hole_cards?: CardData[];
  hand_rank?: string;
}

export interface TableState {
  phase: string;
  community_cards: CardData[];
  pot: number;
  current_turn: string | null;
  players: Record<string, PlayerInfo>;
  hand_number: number;
  winners?: string[];
  win_amount?: number;
  game_over?: boolean;
}

export interface HandState {
  phase: string;
  your_name: string;
  your_cards: CardData[];
  your_chips: number;
  your_bet: number;
  opponent_name: string;
  opponent_chips: number;
  opponent_bet: number;
  opponent_folded: boolean;
  pot: number;
  current_bet: number;
  current_turn: string | null;
  is_your_turn: boolean;
  legal_actions: string[];
  community_cards: CardData[];
  is_dealer: boolean;
  hand_number: number;
  min_raise: number;
  player_count?: number;
  winners?: string[];
  win_amount?: number;
  opponent_cards?: CardData[];
  your_hand_rank?: string;
  opponent_hand_rank?: string;
  game_over?: boolean;
}

export interface WSMessage {
  type: string;
  data: TableState | HandState | { message: string };
}

export interface GameSession {
  gameId: string;
  role: string;
  token: string;
  playerName: string;
}
