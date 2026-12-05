import type { GameStatus } from '../types';
import { roundSchedule, turnOrder, type ChineesPoepenVariant, type RoundSpec } from './rules';

/** A fully played round, kept for the round log. */
export interface ChineesPoepenRoundRecord {
  /** 1-based. */
  roundNumber: number;
  spec: RoundSpec;
  /** Empty for a King of Hearts round. */
  bids: Record<string, number>;
  /** Empty for a King of Hearts round. */
  tricks: Record<string, number>;
  heartsKingPlayerId: string | null;
  deltas: Record<string, number>;
}

export interface ChineesPoepenGameState {
  /** Fixed seating/counting order; the per-round turn order rotates from this. */
  playerIds: string[];
  variant: ChineesPoepenVariant;
  scores: Record<string, number>;
  rounds: ChineesPoepenRoundRecord[];
  /** Bids entered so far for the round in progress. */
  currentBids: Record<string, number>;
  /** Tricks entered so far for the round in progress. */
  currentTricks: Record<string, number>;
  status: GameStatus;
  loserId: string | null;
}

export type ChineesPoepenPhase = 'bidding' | 'tricks' | 'heartsKing' | 'done';

export function initialChineesPoepenState(
  playerIds: string[],
  variant: ChineesPoepenVariant,
): ChineesPoepenGameState {
  const scores: Record<string, number> = {};
  for (const id of playerIds) scores[id] = 0;
  return {
    playerIds,
    variant,
    scores,
    rounds: [],
    currentBids: {},
    currentTricks: {},
    status: 'in_progress',
    loserId: null,
  };
}

/** Total rounds in this game (15 or 16). */
export function totalRounds(state: ChineesPoepenGameState): number {
  return roundSchedule(state.variant).length;
}

/** The round being played, or null once the game is over. */
export function currentRoundSpec(state: ChineesPoepenGameState): RoundSpec | null {
  return roundSchedule(state.variant)[state.rounds.length] ?? null;
}

/** Turn order for the round being played. */
export function currentTurnOrder(state: ChineesPoepenGameState): string[] {
  return turnOrder(state.playerIds, state.rounds.length);
}

/** Which step of the current round we're in: saying tricks, counting tricks, or King of Hearts. */
export function currentPhase(state: ChineesPoepenGameState): ChineesPoepenPhase {
  const spec = currentRoundSpec(state);
  if (state.status === 'completed' || !spec) return 'done';
  if (spec.kind === 'heartsKing') return 'heartsKing';
  const allBid = state.playerIds.every((id) => id in state.currentBids);
  return allBid ? 'tricks' : 'bidding';
}

/** The next player to enter a bid or trick count, in turn order (null outside those phases). */
export function nextPlayerId(state: ChineesPoepenGameState): string | null {
  const phase = currentPhase(state);
  if (phase !== 'bidding' && phase !== 'tricks') return null;
  const entered = phase === 'bidding' ? state.currentBids : state.currentTricks;
  return currentTurnOrder(state).find((id) => !(id in entered)) ?? null;
}

export function sumValues(record: Record<string, number>): number {
  return Object.values(record).reduce((sum, n) => sum + n, 0);
}

/**
 * Applies a finished round's score changes, logs it, resets the in-progress
 * entries, and ends the game after the last scheduled round (lowest score
 * loses; ties go to whoever comes first in counting order).
 */
export function completeRound(
  state: ChineesPoepenGameState,
  record: ChineesPoepenRoundRecord,
): ChineesPoepenGameState {
  const scores = { ...state.scores };
  for (const id of state.playerIds) scores[id] += record.deltas[id] ?? 0;

  const rounds = [...state.rounds, record];
  const finished = rounds.length >= totalRounds(state);
  const loserId = finished
    ? state.playerIds.reduce((lowest, id) => (scores[id] < scores[lowest] ? id : lowest))
    : null;

  return {
    ...state,
    scores,
    rounds,
    currentBids: {},
    currentTricks: {},
    status: finished ? 'completed' : 'in_progress',
    loserId,
  };
}
