// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChipGroup — deprecated: TokenGroup groups the same chips (Token elements, or the deprecated Chip).
 * @input children (Chip or Token elements with `value`), label, type, value, onChange, size, isDisabled, layout;
 *   id/isHidden
 * @output exactly what TokenGroup draws
 * @position filter bars under a search field, prompt suggestions above a composer, category rows on a map sheet
 * RN/system control: React Native horizontal `ScrollView` for the scrolling row; a wrapping View otherwise
 *   (TokenGroup's).
 * Composition: the props pass through unchanged; the inspector lists it as ChipGroup.
 */
import React from 'react';
import {useInspectable} from '../platform/inspect/InspectProvider';
import type {RNBaseProps} from '../contract/base';
import {TokenGroupView} from '../Token/internal/tokenGroup';
import type {ChipGroupCoreProps} from './ChipGroup.contract';

/** @deprecated Use TokenGroupProps. Removed in 0.8.0. */
export type ChipGroupProps = ChipGroupCoreProps & RNBaseProps;

/** @deprecated Use TokenGroup (the same props, the same group). Removed in 0.8.0. */
export function ChipGroup(props: ChipGroupProps): React.JSX.Element {
  const {...base} = props;
  useInspectable('ChipGroup', base, undefined, base.size);
  return <TokenGroupView inspectName="ChipGroup" {...base} />;
}
