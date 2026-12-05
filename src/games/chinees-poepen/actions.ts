import type { GameAction } from '../types';
import { forbiddenLastBid, HEARTS_KING_PENALTY, scoreBid } from './rules';
import {
  completeRound,
  currentPhase,
  currentRoundSpec,
  nextPlayerId,
  sumValues,
  type ChineesPoepenGameState,
} from './state';

export type SerializedChineesPoepenAction =
  | { type: 'PLACE_BID'; roundNumber: number; playerId: string; bid: number }
  | { type: 'RECORD_TRICKS'; roundNumber: number; playerId: string; tricks: number }
  | { type: 'HEARTS_KING'; roundNumber: number; playerId: string };

export function deserializeChineesPoepenAction(data: Record<string, unknown>): GameAction {
  const typed = data as SerializedChineesPoepenAction;
  switch (typed.type) {
    case 'PLACE_BID':
      return new PlaceBidAction(typed.roundNumber, typed.playerId, typed.bid);
    case 'RECORD_TRICKS':
      return new RecordTricksAction(typed.roundNumber, typed.playerId, typed.tricks);
    case 'HEARTS_KING':
      return new HeartsKingAction(typed.roundNumber, typed.playerId);
    default:
      throw new Error(
        `Unknown chinees-poepen action type: ${String((typed as { type: unknown }).type)}`,
      );
  }
}

/** Throws unless the game is running, `roundNumber` is the current round, and it's `playerId`'s turn. */
function assertTurn(state: ChineesPoepenGameState, roundNumber: number, playerId: string): void {
  if (state.status === 'completed') throw new Error('Game already completed.');
  if (roundNumber !== state.rounds.length + 1) {
    throw new Error(`Expected round ${state.rounds.length + 1}, got ${roundNumber}.`);
  }
  if (nextPlayerId(state) !== playerId) throw new Error(`It's not ${playerId}'s turn.`);
}

/** Throws unless `value` is a whole number from 0 to `max`. */
function assertCount(value: number, max: number): void {
  if (!Number.isInteger(value) || value < 0 || value > max) {
    throw new Error(`Expected a whole number from 0 to ${max}, got ${value}.`);
  }
}

/** Before the round is played: one player says how many tricks they'll get. */
export class PlaceBidAction implements GameAction {
  readonly type = 'PLACE_BID';
  readonly roundNumber: number;
  readonly playerId: string;
  readonly bid: number;

  constructor(roundNumber: number, playerId: string, bid: number) {
    this.roundNumber = roundNumber;
    this.playerId = playerId;
    this.bid = bid;
  }

  apply(state: ChineesPoepenGameState): ChineesPoepenGameState {
    const spec = currentRoundSpec(state);
    if (currentPhase(state) !== 'bidding' || spec?.kind !== 'tricks') {
      throw new Error('Not in the bidding phase.');
    }
    assertTurn(state, this.roundNumber, this.playerId);
    assertCount(this.bid, spec.cards);

    const isLastBidder = Object.keys(state.currentBids).length === state.playerIds.length - 1;
    if (isLastBidder && this.bid === forbiddenLastBid(spec.cards, sumValues(state.currentBids))) {
      throw new Error('The total said may not equal the number of cards.');
    }

    return { ...state, currentBids: { ...state.currentBids, [this.playerId]: this.bid } };
  }

  toJSON(): SerializedChineesPoepenAction {
    return { type: 'PLACE_BID', roundNumber: this.roundNumber, playerId: this.playerId, bid: this.bid };
  }
}

/** After the round is played: one player's actual tricks. The last entry scores the round. */
export class RecordTricksAction implements GameAction {
  readonly type = 'RECORD_TRICKS';
  readonly roundNumber: number;
  readonly playerId: string;
  readonly tricks: number;

  constructor(roundNumber: number, playerId: string, tricks: number) {
    this.roundNumber = roundNumber;
    this.playerId = playerId;
    this.tricks = tricks;
  }

  apply(state: ChineesPoepenGameState): ChineesPoepenGameState {
    const spec = currentRoundSpec(state);
    if (currentPhase(state) !== 'tricks' || spec?.kind !== 'tricks') {
      throw new Error('Not in the trick-counting phase.');
    }
    assertTurn(state, this.roundNumber, this.playerId);
    const remaining = spec.cards - sumValues(state.currentTricks);
    assertCount(this.tricks, remaining);

    const currentTricks = { ...state.currentTricks, [this.playerId]: this.tricks };
    const isLast = Object.keys(currentTricks).length === state.playerIds.length;
    if (!isLast) return { ...state, currentTricks };
    if (this.tricks !== remaining) {
      throw new Error(`All ${spec.cards} tricks must be accounted for.`);
    }

    const deltas: Record<string, number> = {};
    for (const id of state.playerIds) deltas[id] = scoreBid(state.currentBids[id], currentTricks[id]);
    return completeRound(state, {
      roundNumber: this.roundNumber,
      spec,
      bids: state.currentBids,
      tricks: currentTricks,
      heartsKingPlayerId: null,
      deltas,
    });
  }

  toJSON(): SerializedChineesPoepenAction {
    return {
      type: 'RECORD_TRICKS',
      roundNumber: this.roundNumber,
      playerId: this.playerId,
      tricks: this.tricks,
    };
  }
}

/** Extended version only: whoever ended up with the King of Hearts takes the penalty. */
export class HeartsKingAction implements GameAction {
  readonly type = 'HEARTS_KING';
  readonly roundNumber: number;
  readonly playerId: string;

  constructor(roundNumber: number, playerId: string) {
    this.roundNumber = roundNumber;
    this.playerId = playerId;
  }

  apply(state: ChineesPoepenGameState): ChineesPoepenGameState {
    const spec = currentRoundSpec(state);
    if (currentPhase(state) !== 'heartsKing' || spec?.kind !== 'heartsKing') {
      throw new Error('Not a King of Hearts round.');
    }
    if (this.roundNumber !== state.rounds.length + 1) {
      throw new Error(`Expected round ${state.rounds.length + 1}, got ${this.roundNumber}.`);
    }
    if (!state.playerIds.includes(this.playerId)) {
      throw new Error(`Unknown player ${this.playerId}.`);
    }

    return completeRound(state, {
      roundNumber: this.roundNumber,
      spec,
      bids: {},
      tricks: {},
      heartsKingPlayerId: this.playerId,
      deltas: { [this.playerId]: HEARTS_KING_PENALTY },
    });
  }

  toJSON(): SerializedChineesPoepenAction {
    return { type: 'HEARTS_KING', roundNumber: this.roundNumber, playerId: this.playerId };
  }
}
