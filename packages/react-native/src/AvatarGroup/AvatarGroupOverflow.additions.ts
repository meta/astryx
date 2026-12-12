// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for AvatarGroupOverflow (rn-library.md section 4; authored by A §1.2: upstream has no
// components/AvatarGroupOverflow.ts). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';
import {
  ON_PRESS_PROP,
  ON_PRESS_REASON,
  ON_PRESS_SAME_MEANING,
} from '../internal/pressProps';

export const additions: RNAdditions = {
  name: 'AvatarGroupOverflow',
  doc: {file: 'AvatarGroup/AvatarGroupOverflow'},
  /** The indicator itself (a View, or a Pressable with onClick); `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {
    /** Custom count words drawn inside the indicator (`12+`, `99+`); the accessible name still comes from `count`. */
    children: 'text',
  },
  sameMeaning: {
    children: "the component's content, as on the web",
    onClick: 'a press, as in Compose',
    onPress: ON_PRESS_SAME_MEANING,
  },
  libraryProps: {onPress: ON_PRESS_PROP},
  divergesFromUpstream: {onPress: ON_PRESS_REASON},
};
