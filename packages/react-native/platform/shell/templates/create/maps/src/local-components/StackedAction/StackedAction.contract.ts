// Copyright (c) Meta Platforms, Inc. and affiliates.

// Added here: core Button draws its icon beside its label
// and has no stacked layout. `label`, `icon`, `variant` (core Button's primary and secondary), `isDisabled`, `width`
// (core Button's content/fill) and `onClick` keep core Button's names and meaning; `isPressed` is core ToggleButton's.
// web-only, not offered here: none (no web counterpart)
// diverges from upstream: onPress (React Native's name for core's onClick, a full equivalent; when both are given onPress runs)
// type overrides: none
// checkContract warnings: none (not run: hand-written)
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '@astryxdesign/react-native';

/** StackedAction core contract: shared by iOS and Android. */
export interface StackedActionCoreProps extends AstryxSharedBaseProps {
  /** The visible words under the icon; also the accessible name. They wrap to two lines rather than truncate early. */
  label: string;
  /** The icon above the label. */
  icon: IconName;
  /** core Button's variants: `primary` the accent fill with on-accent ink, `secondary` the neutral fill. */
  variant?: 'primary' | 'secondary';
  /** A toggle's state (core ToggleButton): set, the action is a toggle button and draws the primary look while pressed. */
  isPressed?: boolean;
  /** Disabled: not pressable, drawn in the disabled colours, announced as disabled. */
  isDisabled?: boolean;
  /** core Button's width: `fill` shares the row equally with its siblings (an action row), `content` hugs the words. */
  width?: 'content' | 'fill';
  /** Press handler. */
  onClick?: () => void;
  /** Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not. */
  onPress?: () => void;
}

export const STACKED_ACTION_CONTRACT: ContractData = {
  name: 'StackedAction',
  baseTarget: 'root',
  core: {
    label: {kind: 'string', required: true},
    icon: {kind: 'icon', required: true},
    variant: {
      kind: 'enum',
      required: false,
      values: ['primary', 'secondary'],
      default: 'secondary',
    },
    isPressed: {kind: 'boolean', required: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
    width: {
      kind: 'enum',
      required: false,
      values: ['content', 'fill'],
      default: 'fill',
    },
    onClick: {kind: 'fn', required: false},
    onPress: {kind: 'fn', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: ['onPress'],
  typeOverrides: [],
};
