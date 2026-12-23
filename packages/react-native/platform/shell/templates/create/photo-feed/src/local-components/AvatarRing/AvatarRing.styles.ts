// Copyright (c) Meta Platforms, Inc. and affiliates.

// AvatarRing styles (gap wave 3, LIBRARY ADDITION). The ring is two round frames around the Avatar: the outer one painted
// (unseen: a linear gradient through the data scale's mid stops dataYellow3 → dataOrange3 → dataPink3 → dataPurple3 at
// 45°, through the library's gradient primitive, internal/gradient.ts, with dataYellow3's solid first stop where
// gradients are not drawn — M4: the icon colours, which are dark text-contrast tones (Neutral's iconOrange is #622700),
// drew a flat maroon ring where a story ring is bright; seen: a
// `borderEmphasized` ring half as thick), the inner one the `backgroundBody` gap that separates the ring from the photo.
// Ring and gap are `space.s0_5` each (the unseen ring; the seen ring is `size.borderWidth`, kept as wide overall so a
// rail of mixed states lines up). Avatars do not grow with the text size, so neither does the ring.
import type {ViewStyle} from 'react-native';
import {linearGradientFill} from '../internal/gradient';
import {createStyles} from '@astryxdesign/react-native/styles';

/** The unseen ring's gradient angle (CSS degrees: from the bottom-start corner toward the top-end). */
export const AVATAR_RING_ANGLE = 45;

/** The unseen ring's gradient stops: the theme's bright data-scale mid tones (yellow, orange, pink, purple). */
export function AVATAR_RING_STOPS(c: {
  dataYellow3: string;
  dataOrange3: string;
  dataPink3: string;
  dataPurple3: string;
}): string[] {
  return [c.dataYellow3, c.dataOrange3, c.dataPink3, c.dataPurple3];
}

export const useAvatarRingStyles = createStyles(a => {
  const c = a.tokens.color;
  const ring = a.tokens.space.s0_5;
  const gap = a.tokens.space.s0_5;
  const round = {borderRadius: a.tokens.radius.full} satisfies ViewStyle;
  return {
    unseen: {
      ...round,
      padding: ring,
      ...linearGradientFill(AVATAR_RING_STOPS(c), AVATAR_RING_ANGLE),
    } satisfies ViewStyle,
    // As wide overall as the unseen ring: a thin border plus the rest as extra gap.
    seen: {
      ...round,
      padding: Math.max(0, ring - a.tokens.size.borderWidth),
      borderWidth: a.tokens.size.borderWidth,
      borderColor: c.borderEmphasized,
    } satisfies ViewStyle,
    gap: {
      ...round,
      padding: gap,
      backgroundColor: c.backgroundBody,
    } satisfies ViewStyle,
    // Hugs only where its parent stretches (Stack/internal/selfAlign): the parent's alignment places it otherwise.
    root: {} satisfies ViewStyle,
  };
});
