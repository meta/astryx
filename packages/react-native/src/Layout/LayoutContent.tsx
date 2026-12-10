// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * LayoutContent — the main, scrollable area of a Layout (core LayoutContent).
 * @input children, padding, isScrollable, label; id/isHidden
 * @output a vertical ScrollView (a View when isScrollable is false) padded by its own or its Layout's padding
 * @position Layout's `content` slot; fills the width the panels leave and the height between header and footer
 * RN/system control: React Native `ScrollView`, the platform scroll view (UIScrollView / Android ScrollView).
 * Composition: reads LayoutContext for padding; publishes a block container to B03's StackContext so full-bleed
 * Dividers inside it reach its edges; `label` is read first through a VisuallyHidden copy.
 */
import React from 'react';
import {ScrollView, View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {useLayoutContentStyles} from './LayoutContent.styles';
import type {LayoutContentCoreProps} from './LayoutContent.contract';
import {useRegionPadding} from './internal/context';
import {RegionName, textContent} from './internal/content';
import {useFullWidth} from './internal/fullWidth';
import {ColumnContainer, useLogicalPadding} from './internal/spacing';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {KEYBOARD_PERSIST_TAPS} from '../internal/scroll/keyboardTaps';

export type LayoutContentProps = LayoutContentCoreProps & RNBaseProps;

export function LayoutContent({
  children,
  padding,
  isScrollable = true,
  label,
  ...base
}: LayoutContentProps): React.JSX.Element {
  useInspectable('LayoutContent', base);
  const s = useLayoutContentStyles();
  const step = useRegionPadding(padding);
  const {style, edges} = useLogicalPadding({padding: step});
  const fullWidth = useFullWidth();
  const baseProps = baseTargetProps(base);
  const inner = (
    <>
      <RegionName label={label} />
      <ColumnContainer edges={edges}>{textContent(children)}</ColumnContainer>
    </>
  );
  if (isScrollable) {
    return (
      <ScrollView
        {...KEYBOARD_PERSIST_TAPS}
        {...baseProps}
        style={[s.region, fullWidth, baseProps.style]}
        contentContainerStyle={[s.scrollContent, ...style]}>
        {inner}
      </ScrollView>
    );
  }
  return (
    <View
      {...baseProps}
      style={[s.region, fullWidth, ...style, baseProps.style]}>
      {inner}
    </View>
  );
}
LayoutContent.astryxPart = 'LayoutContent';
