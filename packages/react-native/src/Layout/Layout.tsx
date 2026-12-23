// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Layout — five regions: header, start panel, content, end panel, footer (core Layout).
 * @input content, header, footer, start, end, height ('fill' | 'auto'), padding, defaultHasDividers; id/isHidden
 * @output a column View: header, a row (start, content, end; flips under RTL), footer
 * @position a page or a bounded area inside AppShell, a Section, a Card or a Dialog
 * RN/system control: React Native `View` flexbox; no system control lays out named regions. A `height="fill"` Layout
 * with no AppShell (or other frame) around it is the screen frame: it pads by the app-fed insets (`useInsets()`,
 * DECISIONS B3) and lifts its bottom edge above the keyboard (React Native Keyboard events only).
 * Composition: the slots render as given; LayoutContext gives LayoutHeader/Content/Footer/Panel their padding and
 * divider default, LayoutSlotContext tells a LayoutPanel which edge faces the content. No cloning.
 */
import React from 'react';
import {View} from 'react-native';
import type {ViewStyle} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {useInsets} from '../platform/insets';
import {useContainerInset} from '../internal/containerInset';
import {useAstryx} from '../theme/useAstryx';
import {LAYOUT_DEFAULT_INSET, useLayoutStyles} from './Layout.styles';
import type {LayoutCoreProps} from './Layout.contract';
import {
  LayoutContext,
  LayoutSlotContext,
  useLayoutContext,
  type LayoutContextValue,
} from './internal/context';
import {useFullWidth} from './internal/fullWidth';
import {
  SafeAreaOwnerContext,
  useIsSafeAreaOwned,
  useKeyboardHeight,
} from './internal/safeArea';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type LayoutProps = LayoutCoreProps & RNBaseProps;

export function Layout({
  content,
  header,
  footer,
  start,
  end,
  height = 'fill',
  padding,
  defaultHasDividers,
  ...base
}: LayoutProps): React.JSX.Element {
  useInspectable('Layout', base);
  const s = useLayoutStyles();
  const a = useAstryx();
  const parent = useLayoutContext();
  const container = useContainerInset();
  const owned = useIsSafeAreaOwned();
  const fullWidth = useFullWidth();
  const insets = useInsets();
  const isFrame = height === 'fill' && !owned;
  const keyboard = useKeyboardHeight(isFrame);
  // Core: a nested Layout does not inherit `padding`, but does inherit the divider default.
  const regionPadding = padding ?? container ?? LAYOUT_DEFAULT_INSET;
  const dividers = defaultHasDividers ?? parent?.defaultHasDividers;
  const value = React.useMemo<LayoutContextValue>(
    () => ({padding: regionPadding, defaultHasDividers: dividers}),
    [regionPadding, dividers],
  );
  const frame: ViewStyle | undefined = isFrame
    ? {
        paddingTop: insets.top,
        paddingBottom: Math.max(insets.bottom, keyboard),
        paddingStart: a.isRTL ? insets.right : insets.left,
        paddingEnd: a.isRTL ? insets.left : insets.right,
      }
    : undefined;
  const baseProps = baseTargetProps(base);
  return (
    <View
      {...baseProps}
      style={[s.root[height], fullWidth, frame, baseProps.style]}>
      <SafeAreaOwnerContext.Provider value={owned || isFrame}>
        <LayoutContext.Provider value={value}>
          {header}
          <View style={s.middle[height]}>
            {start !== undefined && start !== null && (
              <LayoutSlotContext.Provider value="start">
                {start}
              </LayoutSlotContext.Provider>
            )}
            <View style={s.contentSlot}>
              <LayoutSlotContext.Provider value={null}>
                {content}
              </LayoutSlotContext.Provider>
            </View>
            {end !== undefined && end !== null && (
              <LayoutSlotContext.Provider value="end">
                {end}
              </LayoutSlotContext.Provider>
            )}
          </View>
          {footer}
        </LayoutContext.Provider>
      </SafeAreaOwnerContext.Provider>
    </View>
  );
}
