// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/ClickableCard/ClickableCard.doc.mjs) with this library's additions (./ClickableCard.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   target (HTML link target; a native card opens its href through the app opener (LinkProvider))
//   width (CSS length)
//   height (CSS length)
//   maxWidth (CSS length)
//   xstyle (web styling input)
// diverges from upstream:
//   onPress (React Native's name for core's onClick, a full equivalent; when both are given onPress runs)
//   onLongPress (Core ClickableCard has no hold handler; core names it onLongPress in its useLongPress hook)
// library additions (core does not document them; offered on iOS and Android): onPress, onLongPress
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** ClickableCard core contract: shared by iOS and Android. */
export interface ClickableCardCoreProps extends AstryxSharedBaseProps {
  /** Accessibility label. */
  label: string;
  /** Click handler: fires on card surface only. */
  onClick?: () => void;
  /** Navigation URL. Plain, new-tab, Cmd/Ctrl-click, and middle-click activation all follow the shared navigation rule described on the Link `href` prop. */
  href?: string;
  /** Disables the card and removes a link destination; the card keeps its tab stop and is announced as disabled. */
  isDisabled?: boolean;
  /** Card content. */
  children?: React.ReactNode;
  /** Inner padding. */
  padding?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Background color variant. */
  variant?:
    | 'default'
    | 'transparent'
    | 'muted'
    | 'blue'
    | 'cyan'
    | 'gray'
    | 'green'
    | 'orange'
    | 'pink'
    | 'purple'
    | 'red'
    | 'teal'
    | 'yellow';
  /** Resting shadow depth. Often raised to signal the whole card is clickable. */
  elevation?: 'none' | 'low' | 'med' | 'high';
  /** Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not. */
  onPress?: () => void;
  /** Called when the card is held for the long-press duration (LONG_PRESS_MS, 500 ms). The hold consumes the touch: the release does not also run onClick, and a touch that moves past the slop first runs neither. Screen readers reach it as the standard long-press action. Offer the same action somewhere in the main UI too. */
  onLongPress?: () => void;
}

export const CLICKABLE_CARD_CONTRACT: ContractData = {
  name: 'ClickableCard',
  baseTarget: 'root',
  core: {
    label: {kind: 'string', required: true},
    onClick: {kind: 'fn', required: false},
    href: {kind: 'string', required: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
    children: {kind: 'content', required: false},
    padding: {
      kind: 'numberEnum',
      required: false,
      values: [0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10],
      default: 4,
    },
    variant: {
      kind: 'enum',
      required: false,
      values: [
        'default',
        'transparent',
        'muted',
        'blue',
        'cyan',
        'gray',
        'green',
        'orange',
        'pink',
        'purple',
        'red',
        'teal',
        'yellow',
      ],
      default: 'default',
    },
    elevation: {
      kind: 'enum',
      required: false,
      values: ['none', 'low', 'med', 'high'],
      default: 'none',
    },
    onPress: {kind: 'fn', required: false},
    onLongPress: {kind: 'fn', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['target', 'width', 'height', 'maxWidth', 'xstyle'],
  divergesFromUpstream: ['onPress', 'onLongPress'],
  typeOverrides: [],
};
