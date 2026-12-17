// The exercises. Paths are relative to the site base.
import type { GymGame } from '../engine/plan.ts';
import type { MessageKey } from '../i18n/index.ts';

export type Area = 'calculation' | 'reading' | 'memory' | 'attention' | 'check';

export interface GameEntry {
  id: string;
  name: MessageKey;
  detail: MessageKey;
  area: Area;
  path: string;
  /** Short mark shown on the exercise tile. */
  mark: string;
}

export const games: GameEntry[] = [
  {
    id: 'speed-math',
    name: 'game.speedMath',
    detail: 'game.speedMath.detail',
    area: 'calculation',
    path: 'games/speed-math/',
    mark: '+',
  },
  {
    id: 'read-aloud',
    name: 'game.readAloud',
    detail: 'game.readAloud.detail',
    area: 'reading',
    path: 'games/read-aloud/',
    mark: 'Aa',
  },
  {
    id: 'self-check',
    name: 'game.selfCheck',
    detail: 'game.selfCheck.detail',
    area: 'check',
    path: 'games/self-check/',
    mark: '✓',
  },
];

/** Brain Gym games that can fill the second slot of the daily plan. */
export const gymGames: GymGame[] = [];

export const gameName = (id: string): MessageKey | undefined =>
  games.find((g) => g.id === id)?.name;
