// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * LayoutHeader — the top bar of a Layout: titles, app bars, toolbars (core LayoutHeader).
 * @input children, hasDivider, label, paddingBlockEnd; id/isHidden
 * @output a View padded by its Layout's region padding, with a bottom border when it has a divider
 * @position Layout's `header` slot
 * RN/system control: React Native `View`. A system navigation bar belongs to the app's navigator, not to a region
 * inside a screen, and cannot hold arbitrary content. Words as children render as body Text.
 * Composition: reads LayoutContext (padding, divider default); `label` is read first through a VisuallyHidden copy.
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {useLayoutHeaderStyles} from './LayoutHeader.styles';
import type {LayoutHeaderCoreProps} from './LayoutHeader.contract';
import {useRegionDivider, useRegionPadding} from './internal/context';
import {RegionName, textContent} from './internal/content';
import {useFullWidth} from './internal/fullWidth';
import {ColumnContainer, useLogicalPadding} from './internal/spacing';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type LayoutHeaderProps = LayoutHeaderCoreProps & RNBaseProps;

export function LayoutHeader({
  children,
  hasDivider,
  label,
  paddingBlockEnd,
  ...base
}: LayoutHeaderProps): React.JSX.Element {
  useInspectable('LayoutHeader', base);
  const s = useLayoutHeaderStyles();
  const padding = useRegionPadding(undefined);
  const divider = useRegionDivider(hasDivider);
  const fullWidth = useFullWidth();
  const {style, edges} = useLogicalPadding({padding, paddingBlockEnd});
  const baseProps = baseTargetProps(base);
  return (
    <View
      {...baseProps}
      style={[
        s.region,
        fullWidth,
        ...style,
        divider && s.divider,
        baseProps.style,
      ]}>
      <RegionName label={label} />
      <ColumnContainer edges={edges}>{textContent(children)}</ColumnContainer>
    </View>
  );
}
LayoutHeader.astryxPart = 'LayoutHeader';
