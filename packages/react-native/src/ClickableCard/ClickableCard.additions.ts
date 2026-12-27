// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for ClickableCard (rn-library.md section 4; authored by A §1.2: upstream has no
// components/ClickableCard.ts). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';
import {
  ON_PRESS_PROP,
  ON_PRESS_REASON,
  ON_PRESS_SAME_MEANING,
} from '../internal/pressProps';

export const additions: RNAdditions = {
  name: 'ClickableCard',
  /** The card is the press target (one Pressable); `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {label: 'text', children: 'content'},
  callbacks: ['onClick'],
  sameMeaning: {
    onClick: 'a press, as in Compose',
    children: "the component's content, as on the web",
    onLongPress:
      "a hold, as React Native's Pressable onLongPress (no event argument), past the shared press controller",
    onPress: ON_PRESS_SAME_MEANING,
  },
  divergesFromUpstream: {
    onPress: ON_PRESS_REASON,
    onLongPress:
      'Core ClickableCard has no hold handler; core names it onLongPress in its useLongPress hook',
  },
  libraryProps: {
    onPress: ON_PRESS_PROP,
    onLongPress: {
      type: {kind: 'fn', args: []},
      optional: true,
      doc: 'Called when the card is held for the long-press duration (LONG_PRESS_MS, 500 ms). The hold consumes the touch: the release does not also run onClick, and a touch that moves past the slop first runs neither. Screen readers reach it as the standard long-press action. Offer the same action somewhere in the main UI too.',
    },
  },
  webOnly: {
    target:
      'HTML link target; a native card opens its href through the app opener (LinkProvider)',
  },
};
