// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The six reactions (a long press on Like offers them; a tap on Like gives or takes back Like). Each has a title-style
 * name, the emoji the summary row and the context menu draw (Unicode, no brand art) and the glyph the Like button
 * shows once the reaction is chosen. The menu's glyphs for laugh/wow/sad/angry are app-registered masks
 * (`_standins/icons`); `heartFill` is the library's.
 */
import type {IconName} from '@astryxdesign/react-native';
import type {ReactionId} from './data';
import {REACTION_IDS} from './data';
import {STRINGS} from './strings';

export interface Reaction {
  readonly id: ReactionId;
  readonly label: string;
  readonly emoji: string;
  readonly icon: IconName;
}

export const REACTIONS: Readonly<Record<ReactionId, Reaction>> = {
  like: {
    id: 'like',
    label: STRINGS.reactLike,
    emoji: '👍',
    icon: 'social:thumbsUpFill',
  },
  love: {id: 'love', label: STRINGS.reactLove, emoji: '❤️', icon: 'heartFill'},
  laugh: {
    id: 'laugh',
    label: STRINGS.reactLaugh,
    emoji: '😆',
    icon: 'social:laugh',
  },
  wow: {id: 'wow', label: STRINGS.reactWow, emoji: '😮', icon: 'social:wow'},
  sad: {id: 'sad', label: STRINGS.reactSad, emoji: '😢', icon: 'social:sad'},
  angry: {
    id: 'angry',
    label: STRINGS.reactAngry,
    emoji: '😠',
    icon: 'social:angry',
  },
};

export const REACTION_LIST: readonly Reaction[] = REACTION_IDS.map(
  id => REACTIONS[id],
);

/** The post's reaction counts with yours added, and the top three kinds by count (the summary's emoji stack). */
export function reactionTotals(
  base: Readonly<Record<ReactionId, number>>,
  mine: ReactionId | undefined,
): {total: number; top: ReactionId[]; counts: Record<ReactionId, number>} {
  const counts = {...base} as Record<ReactionId, number>;
  if (mine) {
    counts[mine] += 1;
  }
  const total = REACTION_IDS.reduce((sum, id) => sum + counts[id], 0);
  const top = REACTION_IDS.filter(id => counts[id] > 0)
    .sort(
      (x, y) =>
        counts[y] - counts[x] ||
        REACTION_IDS.indexOf(x) - REACTION_IDS.indexOf(y),
    )
    .slice(0, 3);
  return {total, top, counts};
}
