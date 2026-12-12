// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/SelectableCard/SelectableCard.doc.mjs) with this library's additions (./SelectableCard.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   width (CSS length)
//   height (CSS length)
//   maxWidth (CSS length)
//   xstyle (web styling input)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** SelectableCard core contract: shared by iOS and Android. */
export interface SelectableCardCoreProps extends AstryxSharedBaseProps {
  /** Accessibility label. */
  label: string;
  /** Controlled selection state. */
  isSelected: boolean;
  /** Called when toggled. */
  onChange: (isSelected: boolean) => void;
  /** Disables the card. */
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
  /** Resting shadow depth. The selection ring composes on top, so a selected card keeps its shadow. */
  elevation?: 'none' | 'low' | 'med' | 'high';
}

export const SELECTABLE_CARD_CONTRACT: ContractData = {
  name: 'SelectableCard',
  baseTarget: 'root',
  core: {
    label: {kind: 'string', required: true},
    isSelected: {kind: 'boolean', required: true},
    onChange: {kind: 'fn', required: true},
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
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['width', 'height', 'maxWidth', 'xstyle'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
