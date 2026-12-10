// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * LayoutFooter — the bottom bar of a Layout: action bars, pagination, status (core LayoutFooter).
 * @input children, hasDivider, label; id/isHidden
 * @output a View padded by its Layout's region padding, with a top border when it has a divider
 * @position Layout's `footer` slot; a `height="fill"` Layout lifts it above the keyboard
 * RN/system control: React Native `View`; a system toolbar belongs to the app's navigator and cannot hold arbitrary
 * content. Words as children render as body Text.
 * Composition: reads LayoutContext (padding, divider default); `label` is read first through a VisuallyHidden copy.
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {useLayoutFooterStyles} from './LayoutFooter.styles';
import type {LayoutFooterCoreProps} from './LayoutFooter.contract';
import {useRegionDivider, useRegionPadding} from './internal/context';
import {RegionName, textContent} from './internal/content';
import {useFullWidth} from './internal/fullWidth';
import {ColumnContainer, useLogicalPadding} from './internal/spacing';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type LayoutFooterProps = LayoutFooterCoreProps & RNBaseProps;

export function LayoutFooter({
  children,
  hasDivider,
  label,
  ...base
}: LayoutFooterProps): React.JSX.Element {
  useInspectable('LayoutFooter', base);
  const s = useLayoutFooterStyles();
  const padding = useRegionPadding(undefined);
  const divider = useRegionDivider(hasDivider);
  const fullWidth = useFullWidth();
  const {style, edges} = useLogicalPadding({padding});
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
LayoutFooter.astryxPart = 'LayoutFooter';
