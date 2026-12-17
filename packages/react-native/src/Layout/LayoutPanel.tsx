// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * LayoutPanel — a side panel of a Layout: navigation, settings, inspector (core LayoutPanel).
 * @input children, hasDivider, padding, isScrollable, label, width, resizable (useResizable's props: the width follows
 *   its size); id/isHidden
 * @output a fixed-width column (a vertical ScrollView when isScrollable) with a border on the edge facing the content
 * @position Layout's `start` or `end` slot (start is the left in LTR, the right in RTL)
 * RN/system control: React Native `View` / `ScrollView`. A split view (UISplitViewController, Compose list-detail
 * pane) belongs to the app's navigator and cannot be placed inside a region; `resizable` is web-only (no portable type).
 * Composition: reads LayoutContext for padding and LayoutSlotContext for its side; `label` is read first through a
 * VisuallyHidden copy.
 */
import React from 'react';
import {ScrollView, View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {useLayoutPanelStyles} from './LayoutPanel.styles';
import type {LayoutPanelCoreProps} from './LayoutPanel.contract';
import type {ResizableProps} from '../Resizable/ResizeHandle.contract';
import type {UseResizableResult} from '../Resizable/useResizable';
import {LayoutSlotContext, useRegionPadding} from './internal/context';
import {RegionName, textContent} from './internal/content';
import {ColumnContainer, useLogicalPadding} from './internal/spacing';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {KEYBOARD_PERSIST_TAPS} from '../internal/scroll/keyboardTaps';

/** `resizable` also takes useResizable's whole result (core: `ResizableRegion | ResizableProps`); restated here. */
export type LayoutPanelProps = Omit<LayoutPanelCoreProps, 'resizable'> & {
  resizable?: ResizableProps | UseResizableResult;
} & RNBaseProps;

export function LayoutPanel({
  children,
  hasDivider = false,
  padding,
  isScrollable = true,
  label,
  width,
  resizable,
  ...base
}: LayoutPanelProps): React.JSX.Element {
  useInspectable('LayoutPanel', base);
  const s = useLayoutPanelStyles();
  const slot = React.useContext(LayoutSlotContext);
  const step = useRegionPadding(padding);
  const {style, edges} = useLogicalPadding({padding: step});
  // The divider sits on the edge that faces the content: the end edge of a start panel and the reverse.
  const divider =
    hasDivider && (slot === 'end' ? s.divider.start : s.divider.end);
  // core: width is "ignored when resizable is provided; the hook controls width" (0 while collapsed).
  const region =
    resizable === undefined
      ? undefined
      : 'props' in resizable
        ? resizable.props
        : resizable;
  const shownWidth = region !== undefined ? region._size : width;
  // core: "the panel is inert while collapsed": clipped, untouchable and hidden from screen readers.
  const isCollapsed = region?._isCollapsed === true;
  const frame = [
    s.panel,
    shownWidth !== undefined && {width: shownWidth},
    divider,
    isCollapsed && s.collapsed,
  ];
  const inert = isCollapsed
    ? ({
        pointerEvents: 'none',
        accessibilityElementsHidden: true,
        importantForAccessibility: 'no-hide-descendants',
      } as const)
    : null;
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
        {...inert}
        style={[...frame, baseProps.style]}
        contentContainerStyle={[s.scrollContent, ...style]}>
        {inner}
      </ScrollView>
    );
  }
  return (
    <View
      {...baseProps}
      {...inert}
      style={[...frame, ...style, baseProps.style]}>
      {inner}
    </View>
  );
}
LayoutPanel.astryxPart = 'LayoutPanel';
