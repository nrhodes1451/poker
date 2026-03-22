from __future__ import annotations

import random
from dataclasses import dataclass
from enum import IntEnum


class Suit(IntEnum):
    CLUBS = 0
    DIAMONDS = 1
    HEARTS = 2
    SPADES = 3

    @property
    def symbol(self) -> str:
        return {
            Suit.CLUBS: "\u2663",
            Suit.DIAMONDS: "\u2666",
            Suit.HEARTS: "\u2665",
            Suit.SPADES: "\u2660",
        }[self]

    @property
    def color(self) -> str:
        return "red" if self in (Suit.DIAMONDS, Suit.HEARTS) else "black"


RANK_NAMES = {
    2: "2", 3: "3", 4: "4", 5: "5", 6: "6", 7: "7", 8: "8",
    9: "9", 10: "10", 11: "J", 12: "Q", 13: "K", 14: "A",
}


@dataclass(frozen=True, order=True)
class Card:
    rank: int
    suit: Suit

    def __post_init__(self) -> None:
        if not 2 <= self.rank <= 14:
            raise ValueError(f"Rank must be 2-14, got {self.rank}")

    @property
    def rank_name(self) -> str:
        return RANK_NAMES[self.rank]

    @property
    def suit_symbol(self) -> str:
        return self.suit.symbol

    def to_dict(self) -> dict:
        return {
            "rank": self.rank,
            "rank_name": self.rank_name,
            "suit": self.suit.name.lower(),
            "suit_symbol": self.suit_symbol,
            "color": self.suit.color,
            "display": f"{self.rank_name}{self.suit_symbol}",
        }

    def __repr__(self) -> str:
        return f"{self.rank_name}{self.suit_symbol}"


class Deck:
    def __init__(self) -> None:
        self._cards: list[Card] = []
        self.reset()

    def reset(self) -> None:
        self._cards = [
            Card(rank=r, suit=s)
            for s in Suit
            for r in range(2, 15)
        ]

    def shuffle(self) -> None:
        random.shuffle(self._cards)

    def deal(self, n: int = 1) -> list[Card]:
        if n > len(self._cards):
            raise ValueError(f"Cannot deal {n} cards, only {len(self._cards)} remaining")
        dealt = self._cards[:n]
        self._cards = self._cards[n:]
        return dealt

    def __len__(self) -> int:
        return len(self._cards)
