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
  /** A recently added exercise: its Practice tile says "New". */
  isNew?: boolean;
  /** Added later: from this day on it is needed for "Tried every exercise". Earlier badges stay. */
  badgeFrom?: string;
}

export const games: GameEntry[] = [
  {
    id: 'speed-math',
    name: 'game.speedMath',
    detail: 'game.speedMath.detail',
    area: 'calculation',
    path: 'games/speed-math/',
  },
  {
    id: 'read-aloud',
    name: 'game.readAloud',
    detail: 'game.readAloud.detail',
    area: 'reading',
    path: 'games/read-aloud/',
  },
  {
    id: 'n-back',
    name: 'game.nBack',
    detail: 'game.nBack.detail',
    area: 'memory',
    path: 'games/n-back/',
  },
  {
    id: 'spatial-span',
    name: 'game.spatialSpan',
    detail: 'game.spatialSpan.detail',
    area: 'memory',
    path: 'games/spatial-span/',
  },
  {
    id: 'word-list',
    name: 'game.wordList',
    detail: 'game.wordList.detail',
    area: 'memory',
    path: 'games/word-list/',
  },
  {
    id: 'name-face',
    name: 'game.nameFace',
    detail: 'game.nameFace.detail',
    area: 'memory',
    path: 'games/name-face/',
  },
  {
    id: 'picture-recall',
    name: 'game.pictureRecall',
    detail: 'game.pictureRecall.detail',
    area: 'memory',
    path: 'games/picture-recall/',
  },
  {
    id: 'go-no-go',
    name: 'game.goNoGo',
    detail: 'game.goNoGo.detail',
    area: 'attention',
    path: 'games/go-no-go/',
  },
  {
    id: 'trail-making',
    name: 'game.trailMaking',
    detail: 'game.trailMaking.detail',
    area: 'attention',
    path: 'games/trail-making/',
  },
  {
    id: 'visual-search',
    name: 'game.visualSearch',
    detail: 'game.visualSearch.detail',
    area: 'attention',
    path: 'games/visual-search/',
  },
  {
    id: 'rule-switch',
    name: 'game.ruleSwitch',
    detail: 'game.ruleSwitch.detail',
    area: 'attention',
    path: 'games/rule-switch/',
    isNew: true,
    badgeFrom: '2027-01-01',
  },
  {
    id: 'self-check',
    name: 'game.selfCheck',
    detail: 'game.selfCheck.detail',
    area: 'check',
    path: 'games/self-check/',
  },
];

/** Brain Gym games that can fill the second slot of the daily plan. */
export const gymGames: GymGame[] = [
  { id: 'n-back', domain: 'memory' },
  { id: 'spatial-span', domain: 'memory' },
  { id: 'word-list', domain: 'memory' },
  { id: 'name-face', domain: 'memory' },
  { id: 'picture-recall', domain: 'memory' },
  { id: 'go-no-go', domain: 'attention' },
  { id: 'trail-making', domain: 'attention' },
  { id: 'visual-search', domain: 'attention' },
  { id: 'rule-switch', domain: 'attention' },
];

/** For the badge "Tried every exercise": the exercises that were added after others had earned it. */
export const badgeFrom: Record<string, string> = Object.fromEntries(
  games.flatMap((g) => (g.badgeFrom ? [[g.id, g.badgeFrom]] : [])),
);

export const gameName = (id: string): MessageKey | undefined =>
  games.find((g) => g.id === id)?.name;
