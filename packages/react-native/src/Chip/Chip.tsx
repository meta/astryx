// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Chip — deprecated: Token's selectable variants (`<Token variant="filter" isSelected={…} />`) draw the same chip.
 * @input label, variant, size, icon, isSelected, onSelectedChange, value, isDisabled, onClick, onRemove, href,
 *   description, endContent; id/isHidden
 * @output exactly what a selectable Token draws
 * @position filter rows, prompt suggestions, category rows, recipient entries; inside a ChipGroup or alone
 * RN/system control: none fits — React Native has no chip; a View row with `Pressable` (as Token).
 * Composition: the props pass through unchanged; the inspector lists it as Chip.
 */
import React from 'react';
import {useInspectable} from '../platform/inspect/InspectProvider';
import type {RNBaseProps} from '../contract/base';
import {ChipView} from '../Token/internal/chip';
import type {ChipCoreProps} from './Chip.contract';

/** @deprecated Use TokenChipProps (Token with a variant). Removed in 0.8.0. */
export type ChipProps = ChipCoreProps & RNBaseProps;

/**
 * @deprecated Use Token with a variant: `<Token label="Open now" variant="filter" isSelected={on} onSelectedChange={setOn} />`
 * (the same props, the same look). Removed in 0.8.0.
 */
export function Chip(props: ChipProps): React.JSX.Element {
  const {...base} = props;
  useInspectable('Chip', base, base.variant, base.size);
  return <ChipView inspectName="Chip" {...base} />;
}
