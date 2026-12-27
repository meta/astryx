// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for BreadcrumbItem (rn-library.md section 4; A §1.2). No upstream native additions exist; authored here.
import type {RNAdditions} from '../contract/additions';
import {
  ON_PRESS_PROP,
  ON_PRESS_REASON,
  ON_PRESS_SAME_MEANING,
} from '../internal/pressProps';

export const additions: RNAdditions = {
  name: 'BreadcrumbItem',
  /** The step's press target (or its text when it is not navigable). */
  baseTarget: 'root',
  /** The label is words (it also names the step in the trail's overflow menu); the start icon a shared icon name. */
  slots: {children: 'text', startIcon: 'icon'},
  callbacks: ['onClick'],
  sameMeaning: {
    onPress: ON_PRESS_SAME_MEANING,
    children: 'the words of the step, as on the web',
    onClick: 'a press of the step, as in Compose',
  },
  webOnly: {
    menu: 'menus on BreadcrumbItem stay off in v1 (DECISIONS A3): the options-or-elements union is not portable',
    menuSize: 'only sizes the menu, which is off in v1 (DECISIONS A3)',
  },
  libraryProps: {onPress: ON_PRESS_PROP},
  divergesFromUpstream: {onPress: ON_PRESS_REASON},
};
