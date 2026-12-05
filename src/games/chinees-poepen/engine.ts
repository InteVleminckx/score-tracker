import type { GameEngine, GameSummary } from '../types';
import { initialChineesPoepenState, type ChineesPoepenGameState } from './state';
import { deserializeChineesPoepenAction } from './actions';
import { toVariant } from './rules';

export const chineesPoepenEngine: GameEngine = {
  gameTypeId: 'chinees-poepen',

  initialState(playerIds: string[], variant: string | null): ChineesPoepenGameState {
    return initialChineesPoepenState(playerIds, toVariant(variant));
  },

  deserializeAction: deserializeChineesPoepenAction,

  summarize(rawState: unknown, playerIds: string[]): GameSummary {
    const state = rawState as ChineesPoepenGameState;
    return {
      status: state.status,
      loserId: state.loserId,
      // Mid-round while any bid or trick count has been entered.
      roundResolved:
        Object.keys(state.currentBids).length === 0 &&
        Object.keys(state.currentTricks).length === 0,
      leaderboard: playerIds.map((id) => ({ playerId: id, score: state.scores[id] ?? 0 })),
    };
  },
};
