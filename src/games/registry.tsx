import type { GameTypeDefinition } from './uiTypes';
import { yinEngine } from './yin';
import { RoundEntry as YinRoundEntry } from './yin/RoundEntry';
import { exampleEngine } from './example';
import { RoundEntry as ExampleRoundEntry } from './example/RoundEntry';
import { wiezenEngine } from './wiezen';
import { RoundEntry as WiezenRoundEntry } from './wiezen/RoundEntry';
import { chineesPoepenEngine } from './chinees-poepen';
import { RoundEntry as ChineesPoepenRoundEntry } from './chinees-poepen/RoundEntry';
import {
  CHINEES_POEPEN_VARIANTS,
  MAX_PLAYERS as CHINEES_POEPEN_MAX_PLAYERS,
} from './chinees-poepen/rules';

const yinGameType: GameTypeDefinition = {
  id: yinEngine.gameTypeId,
  nameKey: 'gameTypes.yin.name',
  descriptionKey: 'gameTypes.yin.description',
  engine: yinEngine,
  RoundEntry: YinRoundEntry,
};

const wiezenGameType: GameTypeDefinition = {
  id: wiezenEngine.gameTypeId,
  nameKey: 'gameTypes.wiezen.name',
  descriptionKey: 'gameTypes.wiezen.description',
  engine: wiezenEngine,
  RoundEntry: WiezenRoundEntry,
  requiredPlayers: 4,
};

const exampleGameType: GameTypeDefinition = {
  id: exampleEngine.gameTypeId,
  nameKey: 'gameTypes.example.name',
  descriptionKey: 'gameTypes.example.description',
  engine: exampleEngine,
  RoundEntry: ExampleRoundEntry,
};

const chineesPoepenGameType: GameTypeDefinition = {
  id: chineesPoepenEngine.gameTypeId,
  nameKey: 'gameTypes.chinees-poepen.name',
  descriptionKey: 'gameTypes.chinees-poepen.description',
  engine: chineesPoepenEngine,
  RoundEntry: ChineesPoepenRoundEntry,
  maxPlayers: CHINEES_POEPEN_MAX_PLAYERS,
  variants: CHINEES_POEPEN_VARIANTS.map((id) => ({
    id,
    nameKey: `chineesPoepen.variant.${id}`,
  })),
};

/**
 * The UI-facing list of playable game types. `import.meta.env.DEV` is
 * statically replaced with `false` by Vite in production builds, so Rollup's
 * dead-code elimination drops both this branch and the (now unreferenced)
 * example RoundEntry import from the GitHub Pages bundle entirely.
 */
export const gameTypeDefinitions: GameTypeDefinition[] = [
  yinGameType,
  wiezenGameType,
  chineesPoepenGameType,
  ...(import.meta.env.DEV ? [exampleGameType] : []),
];

export function getGameTypeDefinition(id: string): GameTypeDefinition | undefined {
  return gameTypeDefinitions.find((def) => def.id === id);
}
