from __future__ import annotations

from enum import Enum
from dataclasses import dataclass, field

from .deck import Card, Deck
from .hand_eval import determine_winner, EvaluatedHand


class Phase(str, Enum):
    WAITING = "waiting"
    PRE_FLOP = "pre_flop"
    FLOP = "flop"
    TURN = "turn"
    RIVER = "river"
    SHOWDOWN = "showdown"


class ActionType(str, Enum):
    FOLD = "fold"
    CHECK = "check"
    CALL = "call"
    RAISE = "raise"
    ALL_IN = "all_in"


@dataclass
class PlayerState:
    name: str
    chips: int
    hole_cards: list[Card] = field(default_factory=list)
    current_bet: int = 0
    total_invested: int = 0
    folded: bool = False
    has_acted: bool = False

    def reset_for_hand(self, keep_chips: bool = True) -> None:
        self.hole_cards = []
        self.current_bet = 0
        self.total_invested = 0
        self.folded = False
        self.has_acted = False
        if not keep_chips:
            self.chips = 0


SMALL_BLIND = 10
BIG_BLIND = 20
STARTING_CHIPS = 1000


class TexasHoldem:
    def __init__(self) -> None:
        self.phase = Phase.WAITING
        self.deck = Deck()
        self.community_cards: list[Card] = []
        self.players: dict[str, PlayerState] = {}
        self.player_order: list[str] = []
        self.pot = 0
        self.current_bet = 0
        self.dealer_index = 0
        self.turn_index = 0
        self.min_raise = BIG_BLIND
        self.last_raiser: str | None = None

        self.winners: list[str] = []
        self.evaluated_hands: dict[str, EvaluatedHand] = {}
        self.win_amount: int = 0
        self.hand_number: int = 0

    @property
    def current_turn(self) -> str | None:
        if self.phase in (Phase.WAITING, Phase.SHOWDOWN):
            return None
        active = self._active_players()
        if len(active) <= 1:
            return None
        return self.player_order[self.turn_index % len(self.player_order)]

    def _active_players(self) -> list[str]:
        return [pid for pid in self.player_order if not self.players[pid].folded]

    def _players_with_chips_or_allin(self) -> list[str]:
        return [
            pid for pid in self._active_players()
            if self.players[pid].chips > 0 or self.players[pid].current_bet > 0
        ]

    def add_player(self, player_id: str, name: str) -> bool:
        if len(self.players) >= 2:
            return False
        if player_id in self.players:
            return False
        self.players[player_id] = PlayerState(name=name, chips=STARTING_CHIPS)
        self.player_order.append(player_id)
        return True

    def start_hand(self) -> None:
        if len(self.players) < 2:
            raise ValueError("Need 2 players to start")

        self.hand_number += 1
        self.deck.reset()
        self.deck.shuffle()
        self.community_cards = []
        self.pot = 0
        self.current_bet = 0
        self.winners = []
        self.evaluated_hands = {}
        self.win_amount = 0
        self.min_raise = BIG_BLIND
        self.last_raiser = None

        for p in self.players.values():
            p.reset_for_hand()

        if self.hand_number > 1:
            self.dealer_index = (self.dealer_index + 1) % 2

        self._post_blinds()
        self._deal_hole_cards()
        self.phase = Phase.PRE_FLOP

        # Heads-up: dealer (SB) acts first pre-flop
        self.turn_index = self.dealer_index
        self._skip_folded_or_allin()

    def _post_blinds(self) -> None:
        sb_idx = self.dealer_index
        bb_idx = (self.dealer_index + 1) % 2

        sb_player = self.players[self.player_order[sb_idx]]
        bb_player = self.players[self.player_order[bb_idx]]

        sb_amount = min(SMALL_BLIND, sb_player.chips)
        sb_player.chips -= sb_amount
        sb_player.current_bet = sb_amount
        sb_player.total_invested = sb_amount

        bb_amount = min(BIG_BLIND, bb_player.chips)
        bb_player.chips -= bb_amount
        bb_player.current_bet = bb_amount
        bb_player.total_invested = bb_amount

        self.pot = sb_amount + bb_amount
        self.current_bet = bb_amount

    def _deal_hole_cards(self) -> None:
        for pid in self.player_order:
            self.players[pid].hole_cards = self.deck.deal(2)

    def _skip_folded_or_allin(self) -> None:
        for _ in range(len(self.player_order)):
            pid = self.player_order[self.turn_index % len(self.player_order)]
            p = self.players[pid]
            if not p.folded and p.chips > 0:
                return
            self.turn_index = (self.turn_index + 1) % len(self.player_order)

    def get_legal_actions(self, player_id: str) -> list[ActionType]:
        if self.current_turn != player_id:
            return []

        player = self.players[player_id]
        actions: list[ActionType] = [ActionType.FOLD]

        to_call = self.current_bet - player.current_bet

        if to_call == 0:
            actions.append(ActionType.CHECK)
        elif to_call > 0:
            # CALL is always available if there's something to call,
            # even if you don't have enough (you call for all your chips)
            actions.append(ActionType.CALL)

        if player.chips > to_call and to_call >= 0:
            actions.append(ActionType.RAISE)

        if player.chips > 0 and to_call > 0:
            actions.append(ActionType.ALL_IN)

        return actions

    def perform_action(self, player_id: str, action: ActionType, raise_amount: int = 0) -> None:
        if self.current_turn != player_id:
            raise ValueError(f"Not {player_id}'s turn")

        legal = self.get_legal_actions(player_id)
        if action not in legal:
            raise ValueError(f"Action {action} not legal. Legal: {legal}")

        player = self.players[player_id]

        if action == ActionType.FOLD:
            player.folded = True
            player.has_acted = True
            if len(self._active_players()) == 1:
                self._end_hand_fold()
                return

        elif action == ActionType.CHECK:
            player.has_acted = True

        elif action == ActionType.CALL:
            to_call = self.current_bet - player.current_bet
            amount = min(to_call, player.chips)
            player.chips -= amount
            player.current_bet += amount
            player.total_invested += amount
            self.pot += amount
            player.has_acted = True

        elif action == ActionType.RAISE:
            to_call = self.current_bet - player.current_bet
            if raise_amount < self.min_raise and (to_call + raise_amount) < player.chips:
                raise ValueError(
                    f"Raise must be at least {self.min_raise} (or all-in)"
                )
            total_to_put_in = to_call + raise_amount
            actual = min(total_to_put_in, player.chips)
            player.chips -= actual
            player.current_bet += actual
            player.total_invested += actual
            self.pot += actual
            self.current_bet = player.current_bet
            self.min_raise = raise_amount
            self.last_raiser = player_id
            player.has_acted = True
            for pid in self._active_players():
                if pid != player_id:
                    self.players[pid].has_acted = False

        elif action == ActionType.ALL_IN:
            amount = player.chips
            player.chips = 0
            player.current_bet += amount
            player.total_invested += amount
            self.pot += amount
            if player.current_bet > self.current_bet:
                raise_size = player.current_bet - self.current_bet
                self.current_bet = player.current_bet
                if raise_size >= self.min_raise:
                    self.min_raise = raise_size
                self.last_raiser = player_id
                for pid in self._active_players():
                    if pid != player_id:
                        self.players[pid].has_acted = False
            player.has_acted = True

        self._advance_turn()

    def _advance_turn(self) -> None:
        active = self._active_players()
        if len(active) <= 1:
            self._end_hand_fold()
            return

        all_acted = all(self.players[pid].has_acted for pid in active)
        all_bets_equal = len(set(
            self.players[pid].current_bet
            for pid in active
            if self.players[pid].chips > 0
        )) <= 1

        all_allin = all(self.players[pid].chips == 0 for pid in active)

        if (all_acted and all_bets_equal) or all_allin:
            self._next_phase()
            return

        self.turn_index = (self.turn_index + 1) % len(self.player_order)
        self._skip_folded_or_allin()

    def _next_phase(self) -> None:
        for pid in self.player_order:
            self.players[pid].current_bet = 0
            self.players[pid].has_acted = False
        self.current_bet = 0
        self.min_raise = BIG_BLIND
        self.last_raiser = None

        if self.phase == Phase.PRE_FLOP:
            self.community_cards.extend(self.deck.deal(3))
            self.phase = Phase.FLOP
        elif self.phase == Phase.FLOP:
            self.community_cards.extend(self.deck.deal(1))
            self.phase = Phase.TURN
        elif self.phase == Phase.TURN:
            self.community_cards.extend(self.deck.deal(1))
            self.phase = Phase.RIVER
        elif self.phase == Phase.RIVER:
            self._showdown()
            return

        active = self._active_players()
        players_who_can_bet = [pid for pid in active if self.players[pid].chips > 0]
        if len(players_who_can_bet) <= 1:
            self._run_out_board()
            return

        # Post-flop: non-dealer acts first
        self.turn_index = (self.dealer_index + 1) % 2
        self._skip_folded_or_allin()

    def _run_out_board(self) -> None:
        """Deal remaining community cards when all players are all-in."""
        while len(self.community_cards) < 5:
            if self.phase == Phase.PRE_FLOP:
                self.community_cards.extend(self.deck.deal(3))
                self.phase = Phase.FLOP
            elif self.phase == Phase.FLOP:
                self.community_cards.extend(self.deck.deal(1))
                self.phase = Phase.TURN
            elif self.phase == Phase.TURN:
                self.community_cards.extend(self.deck.deal(1))
                self.phase = Phase.RIVER
            else:
                break
        self._showdown()

    def _showdown(self) -> None:
        self.phase = Phase.SHOWDOWN
        active = self._active_players()

        # Return uncallable excess in heads-up: if one player put in more
        # than the other, the difference can't be won and goes back.
        if len(active) == 2:
            p1, p2 = [self.players[pid] for pid in active]
            excess = abs(p1.total_invested - p2.total_invested)
            if excess > 0:
                bigger = p1 if p1.total_invested > p2.total_invested else p2
                bigger.chips += excess
                self.pot -= excess

        player_cards = {
            pid: self.players[pid].hole_cards for pid in active
        }
        self.winners, self.evaluated_hands = determine_winner(
            player_cards, self.community_cards
        )

        self.win_amount = self.pot // len(self.winners)
        remainder = self.pot % len(self.winners)

        for i, winner_id in enumerate(self.winners):
            bonus = 1 if i < remainder else 0
            self.players[winner_id].chips += self.win_amount + bonus

    def _end_hand_fold(self) -> None:
        self.phase = Phase.SHOWDOWN
        active = self._active_players()
        self.winners = active
        self.evaluated_hands = {}
        self.win_amount = self.pot
        if active:
            self.players[active[0]].chips += self.pot

    def get_table_state(self) -> dict:
        players_info = {}
        for pid in self.player_order:
            p = self.players[pid]
            info: dict = {
                "name": p.name,
                "chips": p.chips,
                "current_bet": p.current_bet,
                "folded": p.folded,
                "is_dealer": self.player_order.index(pid) == self.dealer_index,
            }
            if self.phase == Phase.SHOWDOWN and not p.folded and self.evaluated_hands:
                info["hole_cards"] = [c.to_dict() for c in p.hole_cards]
                if pid in self.evaluated_hands:
                    info["hand_rank"] = self.evaluated_hands[pid].rank.display_name
            players_info[pid] = info

        result: dict = {
            "phase": self.phase.value,
            "community_cards": [c.to_dict() for c in self.community_cards],
            "pot": self.pot,
            "current_turn": self.current_turn,
            "players": players_info,
            "hand_number": self.hand_number,
        }

        if self.phase == Phase.SHOWDOWN:
            result["winners"] = self.winners
            result["win_amount"] = self.win_amount
            result["game_over"] = self.is_game_over()

        return result

    def get_hand_state(self, player_id: str) -> dict:
        player = self.players[player_id]
        opponents = [pid for pid in self.player_order if pid != player_id]

        if not opponents:
            return {
                "phase": self.phase.value,
                "your_cards": [],
                "your_chips": player.chips,
                "your_bet": 0,
                "opponent_chips": 0,
                "opponent_bet": 0,
                "opponent_folded": False,
                "pot": 0,
                "current_bet": 0,
                "current_turn": None,
                "is_your_turn": False,
                "legal_actions": [],
                "community_cards": [],
                "is_dealer": False,
                "hand_number": 0,
                "min_raise": BIG_BLIND,
                "player_count": len(self.players),
            }

        opponent_id = opponents[0]
        opponent = self.players[opponent_id]

        result: dict = {
            "phase": self.phase.value,
            "your_name": player.name,
            "your_cards": [c.to_dict() for c in player.hole_cards],
            "your_chips": player.chips,
            "your_bet": player.current_bet,
            "opponent_name": opponent.name,
            "opponent_chips": opponent.chips,
            "opponent_bet": opponent.current_bet,
            "opponent_folded": opponent.folded,
            "pot": self.pot,
            "current_bet": self.current_bet,
            "current_turn": self.current_turn,
            "is_your_turn": self.current_turn == player_id,
            "legal_actions": [a.value for a in self.get_legal_actions(player_id)],
            "community_cards": [c.to_dict() for c in self.community_cards],
            "is_dealer": self.player_order.index(player_id) == self.dealer_index,
            "hand_number": self.hand_number,
            "min_raise": self.min_raise,
            "player_count": len(self.players),
        }

        if self.phase == Phase.SHOWDOWN:
            result["winners"] = self.winners
            result["win_amount"] = self.win_amount
            result["game_over"] = self.is_game_over()
            if not opponent.folded and self.evaluated_hands:
                result["opponent_cards"] = [c.to_dict() for c in opponent.hole_cards]
            if player_id in self.evaluated_hands:
                result["your_hand_rank"] = self.evaluated_hands[player_id].rank.display_name
            if opponent_id in self.evaluated_hands:
                result["opponent_hand_rank"] = self.evaluated_hands[opponent_id].rank.display_name

        return result

    def is_game_over(self) -> bool:
        return any(p.chips <= 0 for p in self.players.values()) and self.phase == Phase.SHOWDOWN
