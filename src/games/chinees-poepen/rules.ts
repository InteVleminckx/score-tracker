/**
 * Chinees poepen rules, kept in one place so house-rule tweaks (round
 * schedule, bonus, King of Hearts penalty) don't require touching the
 * actions or the UI.
 */

export type ChineesPoepenVariant = 'standard' | 'extended';

export const CHINEES_POEPEN_VARIANTS: readonly ChineesPoepenVariant[] = ['standard', 'extended'];

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 7;

/** Points for saying the exact number of tricks, on top of the tricks said. */
export const CORRECT_BID_BONUS = 10;

/** Score change for whoever ends up with the King of Hearts (extended version only). */
export const HEARTS_KING_PENALTY = -10;

export type RoundSpec = { kind: 'tricks'; cards: number } | { kind: 'heartsKing' };

const tricks = (cards: number): RoundSpec => ({ kind: 'tricks', cards });
const HEARTS_KING: RoundSpec = { kind: 'heartsKing' };

/** 1 → 7, three rounds of 7, back down to 1: 15 rounds. */
const STANDARD_SCHEDULE: RoundSpec[] = [1, 2, 3, 4, 5, 6, 7, 7, 7, 6, 5, 4, 3, 2, 1].map(tricks);

/** Same as standard, with a King of Hearts round after the second 7: 16 rounds. */
const EXTENDED_SCHEDULE: RoundSpec[] = [
  ...STANDARD_SCHEDULE.slice(0, 8),
  HEARTS_KING,
  ...STANDARD_SCHEDULE.slice(8),
];

/** Narrows an untyped stored variant id, falling back to standard for unknown/missing values. */
export function toVariant(variant: string | null): ChineesPoepenVariant {
  return variant === 'extended' ? 'extended' : 'standard';
}

/** The full list of rounds to play for a variant. */
export function roundSchedule(variant: ChineesPoepenVariant): RoundSpec[] {
  return variant === 'extended' ? EXTENDED_SCHEDULE : STANDARD_SCHEDULE;
}

/**
 * Points for one player in a tricks round: exact → bonus + tricks said;
 * otherwise minus how far off they were (in either direction).
 */
export function scoreBid(bid: number, tricksTaken: number): number {
  return bid === tricksTaken ? CORRECT_BID_BONUS + bid : -Math.abs(bid - tricksTaken);
}

/**
 * The bid the last bidder may not make, so the total said never equals the
 * number of cards (someone must always be wrong). Null if no bid is blocked
 * (the others already said more than there are cards).
 */
export function forbiddenLastBid(cards: number, sumOfOtherBids: number): number | null {
  const forbidden = cards - sumOfOtherBids;
  return forbidden >= 0 ? forbidden : null;
}

/**
 * Players in turn order for a round: the starting player moves one seat
 * further every round (following the dealer), King of Hearts rounds included.
 */
export function turnOrder(playerIds: string[], roundIndex: number): string[] {
  const start = roundIndex % playerIds.length;
  return [...playerIds.slice(start), ...playerIds.slice(0, start)];
}
