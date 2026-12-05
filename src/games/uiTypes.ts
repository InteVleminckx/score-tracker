import type { ComponentType } from 'react';
import type { Player } from '../domain/models/Player';
import type { GameEngine } from './types';

export interface RoundEntryProps {
  /** Players in the game's fixed counting order. */
  players: Player[];
}

/** A rule variant the player picks when creating a game (e.g. standard vs. extended). */
export interface GameVariant {
  id: string;
  nameKey: string;
}

export interface GameTypeDefinition {
  id: string;
  nameKey: string;
  descriptionKey?: string;
  engine: GameEngine;
  RoundEntry: ComponentType<RoundEntryProps>;
  /** If set, the player picker requires exactly this many players (e.g. Wiezen needs 4). */
  requiredPlayers?: number;
  /** If set, the player picker allows at most this many players. */
  maxPlayers?: number;
  /** If set, the new-game screen asks to pick one; the first is the default. */
  variants?: GameVariant[];
}
