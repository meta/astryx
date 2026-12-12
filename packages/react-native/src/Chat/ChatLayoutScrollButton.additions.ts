// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for ChatLayoutScrollButton (rn-library.md section 4; authored by A §1.2: upstream has no
// components/ChatLayoutScrollButton.ts). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';
import {
  ON_PRESS_PROP,
  ON_PRESS_REASON,
  ON_PRESS_SAME_MEANING,
} from '../internal/pressProps';

export const additions: RNAdditions = {
  name: 'ChatLayoutScrollButton',
  /** The floating pill (a B03 Button or IconButton) frame; `id`/`isHidden` land on it. */
  baseTarget: 'root',
  callbacks: ['onClick'],
  sameMeaning: {
    onClick: 'a press, as in Compose',
    onPress: ON_PRESS_SAME_MEANING,
  },
  libraryProps: {onPress: ON_PRESS_PROP},
  divergesFromUpstream: {onPress: ON_PRESS_REASON},
};
