from __future__ import annotations

from enum import IntEnum
from itertools import combinations
from typing import NamedTuple

from .deck import Card


class HandRank(IntEnum):
    HIGH_CARD = 0
    ONE_PAIR = 1
    TWO_PAIR = 2
    THREE_OF_A_KIND = 3
    STRAIGHT = 4
    FLUSH = 5
    FULL_HOUSE = 6
    FOUR_OF_A_KIND = 7
    STRAIGHT_FLUSH = 8
    ROYAL_FLUSH = 9

    @property
    def display_name(self) -> str:
        return self.name.replace("_", " ").title()


class EvaluatedHand(NamedTuple):
    rank: HandRank
    tiebreakers: tuple[int, ...]
    best_five: tuple[Card, ...]

    def __gt__(self, other: EvaluatedHand) -> bool:
        if self.rank != other.rank:
            return self.rank > other.rank
        return self.tiebreakers > other.tiebreakers

    def __lt__(self, other: EvaluatedHand) -> bool:
        if self.rank != other.rank:
            return self.rank < other.rank
        return self.tiebreakers < other.tiebreakers

    def __eq__(self, other: object) -> bool:
        if not isinstance(other, EvaluatedHand):
            return NotImplemented
        return self.rank == other.rank and self.tiebreakers == other.tiebreakers


def _evaluate_five(cards: tuple[Card, ...]) -> EvaluatedHand:
    """Evaluate exactly 5 cards and return the hand ranking."""
    ranks = sorted([c.rank for c in cards], reverse=True)
    suits = [c.suit for c in cards]

    is_flush = len(set(suits)) == 1

    sorted_ranks = sorted(set(ranks), reverse=True)
    is_straight = False
    straight_high = 0

    if len(sorted_ranks) == 5:
        if sorted_ranks[0] - sorted_ranks[4] == 4:
            is_straight = True
            straight_high = sorted_ranks[0]
        elif sorted_ranks == [14, 5, 4, 3, 2]:
            is_straight = True
            straight_high = 5  # wheel (A-2-3-4-5), 5-high straight

    rank_counts: dict[int, int] = {}
    for r in ranks:
        rank_counts[r] = rank_counts.get(r, 0) + 1

    counts_desc = sorted(rank_counts.items(), key=lambda x: (x[1], x[0]), reverse=True)

    if is_straight and is_flush:
        if straight_high == 14 and min(ranks) == 10:
            return EvaluatedHand(HandRank.ROYAL_FLUSH, (14,), cards)
        return EvaluatedHand(HandRank.STRAIGHT_FLUSH, (straight_high,), cards)

    if counts_desc[0][1] == 4:
        quad_rank = counts_desc[0][0]
        kicker = counts_desc[1][0]
        return EvaluatedHand(HandRank.FOUR_OF_A_KIND, (quad_rank, kicker), cards)

    if counts_desc[0][1] == 3 and counts_desc[1][1] == 2:
        trip_rank = counts_desc[0][0]
        pair_rank = counts_desc[1][0]
        return EvaluatedHand(HandRank.FULL_HOUSE, (trip_rank, pair_rank), cards)

    if is_flush:
        return EvaluatedHand(HandRank.FLUSH, tuple(ranks), cards)

    if is_straight:
        return EvaluatedHand(HandRank.STRAIGHT, (straight_high,), cards)

    if counts_desc[0][1] == 3:
        trip_rank = counts_desc[0][0]
        kickers = tuple(sorted([r for r, c in counts_desc if c == 1], reverse=True))
        return EvaluatedHand(HandRank.THREE_OF_A_KIND, (trip_rank,) + kickers, cards)

    if counts_desc[0][1] == 2 and counts_desc[1][1] == 2:
        high_pair = max(counts_desc[0][0], counts_desc[1][0])
        low_pair = min(counts_desc[0][0], counts_desc[1][0])
        kicker = [r for r, c in counts_desc if c == 1][0]
        return EvaluatedHand(HandRank.TWO_PAIR, (high_pair, low_pair, kicker), cards)

    if counts_desc[0][1] == 2:
        pair_rank = counts_desc[0][0]
        kickers = tuple(sorted([r for r, c in counts_desc if c == 1], reverse=True))
        return EvaluatedHand(HandRank.ONE_PAIR, (pair_rank,) + kickers, cards)

    return EvaluatedHand(HandRank.HIGH_CARD, tuple(ranks), cards)


def evaluate_best_hand(cards: list[Card]) -> EvaluatedHand:
    """Find the best 5-card hand from any number of cards (typically 7)."""
    if len(cards) < 5:
        raise ValueError(f"Need at least 5 cards, got {len(cards)}")

    best: EvaluatedHand | None = None
    for combo in combinations(cards, 5):
        result = _evaluate_five(combo)
        if best is None or result > best:
            best = result

    assert best is not None
    return best


def determine_winner(
    player_cards: dict[str, list[Card]],
    community_cards: list[Card],
) -> tuple[list[str], dict[str, EvaluatedHand]]:
    """
    Determine winner(s) from player hole cards + community cards.
    Returns (list of winner IDs, dict of all evaluated hands).
    Ties return multiple winners.
    """
    evaluated: dict[str, EvaluatedHand] = {}
    for player_id, hole_cards in player_cards.items():
        all_cards = hole_cards + community_cards
        evaluated[player_id] = evaluate_best_hand(all_cards)

    best_hand = max(evaluated.values())
    winners = [pid for pid, hand in evaluated.items() if hand == best_hand]

    return winners, evaluated
