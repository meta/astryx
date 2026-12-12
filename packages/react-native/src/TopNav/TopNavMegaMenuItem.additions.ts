// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for TopNavMegaMenuItem (rn-library.md section 4; A §1.2). No upstream native additions exist; authored here.
import type {RNAdditions} from '../contract/additions';
import {
  ON_PRESS_PROP,
  ON_PRESS_REASON,
  ON_PRESS_SAME_MEANING,
} from '../internal/pressProps';

export const additions: RNAdditions = {
  name: 'TopNavMegaMenuItem',
  /** The row press target. */
  baseTarget: 'root',
  /** Core's `icon` is free-form content; here it is a shared icon name (FR17). */
  slots: {icon: 'icon'},
  callbacks: ['onClick'],
  sameMeaning: {
    onClick: 'a press, as in Compose',
    onPress: ON_PRESS_SAME_MEANING,
  },
  webOnly: {
    as: 'a web link element type (LinkProvider’s `component`); routing goes through LinkProvider’s opener',
    hasCloseOnSelect: 'new in core 0.7.17; not offered here yet',
  },
  libraryProps: {onPress: ON_PRESS_PROP},
  divergesFromUpstream: {onPress: ON_PRESS_REASON},
};
