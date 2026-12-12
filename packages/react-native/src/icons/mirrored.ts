// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Directional icons mirrored under right-to-left layout (proposal B §5.7): a component draws these with
 * `transform: [{scaleX: -1}]` when `useAstryx().isRTL`. Arrows up/down, check and close do not mirror.
 * `reply` (a library addition) points toward the inline start, so it mirrors; media playback glyphs (play, next,
 * previous) keep their direction in RTL, as the platforms' media controls do.
 */
import type {IconName} from './registry';

export const MIRRORED_ICONS: ReadonlySet<IconName> = new Set<IconName>([
  'chevronLeft',
  'chevronRight',
  'chevronsLeft',
  'chevronsRight',
  'externalLink',
  'reply',
  'undo',
  'arrowRight',
  'arrowLeft',
]);

export function isMirroredIcon(name: IconName, isRTL: boolean): boolean {
  return isRTL && MIRRORED_ICONS.has(name);
}
