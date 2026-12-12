// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Token/Token.doc.mjs) with this library's additions (./Token.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   xstyle (web styling input)
// diverges from upstream:
//   onPress (React Native's name for core's onClick, a full equivalent; when both are given onPress runs)
//   removeLabel (a filter chip read as "Remove filter Category": core's remove button reads its catalog word and the label; a filter chip needs the caller's words)
// library additions (core does not document them; offered on iOS and Android): onPress, removeLabel
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';

/** Token core contract: shared by iOS and Android. */
export interface TokenCoreProps extends AstryxSharedBaseProps {
  /** Text label displayed inside the token. */
  label: string;
  /** The size of the token. */
  size?: 'sm' | 'md' | 'lg';
  /** Color variant of the token. */
  color?:
    | 'default'
    | 'red'
    | 'orange'
    | 'yellow'
    | 'green'
    | 'teal'
    | 'cyan'
    | 'blue'
    | 'purple'
    | 'pink'
    | 'gray';
  /** Optional icon rendered before the label. */
  icon?: IconName;
  /** Whether the token is disabled; reduces opacity and blocks interactions. */
  isDisabled?: boolean;
  /** Callback fired when the remove button is clicked. When provided, an X button is rendered inside the token. */
  onRemove?: () => void;
  /** Click handler. When provided, the token renders as a <span> container with an invisible <button> inside for accessibility. */
  onClick?: () => void;
  /** Link URL. When provided, the token renders as an <a> element. The destination follows the shared navigation rule described on the Link `href` prop. */
  href?: string;
  /** Accessible description applied via aria-description on the root element. */
  description?: string;
  /** Content rendered after the label and before the remove button. */
  endContent?: React.ReactNode;
  /** Visually hides the label using a screen-reader-only clip technique; the label remains accessible. */
  isLabelHidden?: boolean;
  /** Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not. */
  onPress?: () => void;
  /** The remove button's spoken name, in place of "Remove," and the label ("Remove filter Category"). Only with onRemove. */
  removeLabel?: string;
}

export const TOKEN_CONTRACT: ContractData = {
  name: 'Token',
  baseTarget: 'root',
  core: {
    label: {kind: 'string', required: true},
    size: {
      kind: 'enum',
      required: false,
      values: ['sm', 'md', 'lg'],
      default: 'md',
    },
    color: {
      kind: 'enum',
      required: false,
      values: [
        'default',
        'red',
        'orange',
        'yellow',
        'green',
        'teal',
        'cyan',
        'blue',
        'purple',
        'pink',
        'gray',
      ],
      default: 'default',
    },
    icon: {kind: 'icon', required: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
    onRemove: {kind: 'fn', required: false},
    onClick: {kind: 'fn', required: false},
    href: {kind: 'string', required: false},
    description: {kind: 'string', required: false},
    endContent: {kind: 'content', required: false},
    isLabelHidden: {kind: 'boolean', required: false, default: false},
    onPress: {kind: 'fn', required: false},
    removeLabel: {kind: 'string', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle'],
  divergesFromUpstream: ['onPress', 'removeLabel'],
  typeOverrides: [],
};
