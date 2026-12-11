// Copyright (c) Meta Platforms, Inc. and affiliates.

// HAND-WRITTEN CONTRACT: no core .doc.mjs; reduced from packages/core/src/Token/Token.doc.mjs by A §1.2
// Core's chip is Token ("token, chip, tag, pill … filter chip"): Chip keeps Token's names, types and defaults for
// `label`, `size`, `icon`, `isDisabled`, `onRemove`, `onClick`, `href`, `description` and `endContent`. Token's
// `color` and `isLabelHidden` are not offered (chips draw state, not categories). Added here: `variant` (filter, assist, suggestion, input), the
// `isSelected` / `onSelectedChange` pair (core ToggleButton's `onPressedChange` shape) and `value` (a member id inside
// a ChipGroup, as core ToggleButton's `value` inside ToggleButtonGroup).
// web-only, not offered here: none of the kept props (Token's xstyle is web styling)
// diverges from upstream: onPress (React Native's name for core's onClick, a full equivalent; when both are given onPress runs)
// type overrides: none (Token's event handlers take no event here, as in this library's Token)
// checkContract warnings: none (not run: hand-written)
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';

/**
 * Chip core contract: shared by iOS and Android.
 * @deprecated Use TokenChipCoreProps (Token with a variant). Removed in 0.8.0.
 */
export interface ChipCoreProps extends AstryxSharedBaseProps {
  /** Text label displayed inside the chip (core Token). */
  label: string;
  /** filter: selects (a check when on); assist: an action with a leading icon; suggestion: a reply or prompt to insert; input: a removable entry (Token's look). Default: filter inside a selecting ChipGroup, else assist. */
  variant?: 'filter' | 'assist' | 'suggestion' | 'input';
  /** The size of the chip (core Token). */
  size?: 'sm' | 'md' | 'lg';
  /** Optional icon rendered before the label (core Token); a selected filter chip shows a check instead. */
  icon?: IconName;
  /** Whether a filter chip is on (standalone; inside a ChipGroup the group's value decides). */
  isSelected?: boolean;
  /** Called with the new state when a standalone filter chip is pressed. */
  onSelectedChange?: (isSelected: boolean) => void;
  /** The member's id inside a ChipGroup (the group's value lists the selected ones). */
  value?: string;
  /** Whether the chip is disabled; blocks interactions (core Token). */
  isDisabled?: boolean;
  /** Called on a press (core Token `onClick`). */
  onClick?: () => void;
  /** Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not. */
  onPress?: () => void;
  /** Called by the chip's remove button, which shows when set (core Token `onRemove`). */
  onRemove?: () => void;
  /** Link URL (core Token `href`): the chip opens it on a press, after onClick. */
  href?: string;
  /** Accessible description (core Token; read as the hint). */
  description?: string;
  /** Content after the label and before the remove button (core Token). */
  endContent?: React.ReactNode;
}

/** @deprecated Chip is Token's selectable variants. Removed in 0.8.0. */
export const CHIP_CONTRACT: ContractData = {
  name: 'Chip',
  baseTarget: 'root',
  core: {
    label: {kind: 'string', required: true},
    variant: {
      kind: 'enum',
      required: false,
      values: ['filter', 'assist', 'suggestion', 'input'],
    },
    size: {
      kind: 'enum',
      required: false,
      values: ['sm', 'md', 'lg'],
      default: 'md',
    },
    icon: {kind: 'icon', required: false},
    isSelected: {kind: 'boolean', required: false, default: false},
    onSelectedChange: {kind: 'fn', required: false},
    value: {kind: 'string', required: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
    onClick: {kind: 'fn', required: false},
    onPress: {kind: 'fn', required: false},
    onRemove: {kind: 'fn', required: false},
    href: {kind: 'string', required: false},
    description: {kind: 'string', required: false},
    endContent: {kind: 'content', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: ['onPress'],
  typeOverrides: [],
};
