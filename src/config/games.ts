// The exercises. Paths are relative to the site base.
import type { MessageKey } from '../i18n/index.ts';

export type Area = 'calculation' | 'reading' | 'memory' | 'attention';

export interface GameEntry {
  id: string;
  name: MessageKey;
  detail: MessageKey;
  area: Area;
  path: string;
}

export const games: GameEntry[] = [
  {
    id: 'speed-math',
    name: 'game.speedMath',
    detail: 'game.speedMath.detail',
    area: 'calculation',
    path: 'games/speed-math/',
  },
];
