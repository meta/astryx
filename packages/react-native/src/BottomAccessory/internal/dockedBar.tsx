// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DockedBar — deprecated (removed in 0.8.0): it leaves the library; above an app-drawn TabBar, use its
 * `bottomAccessory` (a BottomAccessory); the router keeps its own docked band (`useDockedBar`). A persistent bar docked above the tab bar
 * on every tab, such as a mini player.
 * @input children, label, placement (floating, regular, inline), onHeightChange; id/isHidden
 * @output a toolbar region named by `label`: floating, the library draws the bar (iOS: inset, container radius, medium
 *   shadow, surface material; Android: Material 3's full-width band on the surface fill with a top hairline); regular or
 *   inline, it is the content of the system tab accessory and paints nothing (UIKit draws the glass); reports its height
 * @position above the tab bar: the navigation tier places it (`useDockedBar` in
 *   @astryxdesign/react-native/navigation hands it to the native tab bar's iOS 26 `bottomAccessory`, or positions the
 *   floating bar over the safe area and the measured tab bar elsewhere and feeds its height to ScreenScroll and toasts)
 * RN/system control: iOS 26 `UITabAccessory` through the router's native tabs where available (the navigation
 *   tier); otherwise none exists, so plain Views. Android has no system counterpart (Material 3's pattern is drawn).
 * Composition: not pressable itself; its children are (each through the press controller). The region is one toolbar
 *   for screen readers with its children inside.
 */
import React from 'react';
import {Platform, View} from 'react-native';
import type {LayoutChangeEvent} from 'react-native';
import type {RNBaseProps} from '../../contract/base';
import {baseTargetProps} from '../../internal/base';
import {
  MaterialBackdrop,
  useSurfaceMaterial,
} from '../../platform/capabilities/MaterialSurface';
import {useAstryx} from '../../theme/useAstryx';
import type {DockedBarCoreProps} from '../../DockedBar/DockedBar.contract';
import {useDockedBarStyles} from '../../DockedBar/DockedBar.styles';
import {
  COMPACT_LABEL,
  CompactLabelContext,
} from '../../Button/internal/labelLayout';

export type DockedBarProps = DockedBarCoreProps & RNBaseProps;

/** The router's docked band (`useDockedBar`, `DockedBarBand`; the deprecated DockedBar is this component under its old name). */
export function DockedBarView({
  children,
  label,
  placement = 'floating',
  onHeightChange,
  ...base
}: DockedBarProps): React.JSX.Element {
  const s = useDockedBarStyles();
  const a = useAstryx();
  const paint = useSurfaceMaterial();
  const baseProps = baseTargetProps(base);
  const isFloating = placement === 'floating';
  // The iOS floating bar is a controls-layer surface: material paint. Android's band and the system accessory are not.
  const isMaterial = isFloating && Platform.select({ios: true, default: false});
  const latest = React.useRef(onHeightChange);
  latest.current = onHeightChange;
  const onLayout = React.useCallback(
    (event: LayoutChangeEvent) =>
      latest.current?.(event.nativeEvent.layout.height),
    [],
  );
  return (
    <View
      {...baseProps}
      accessibilityRole="toolbar"
      accessibilityLabel={label}
      onLayout={onLayout}
      style={[
        isFloating ? s.floating : s[placement],
        isMaterial && paint === 'opaque' && s.opaque,
        baseProps.style,
      ]}>
      {isMaterial ? (
        <MaterialBackdrop
          paint={paint}
          fill={a.tokens.color.backgroundSurface}
          cornerRadius={a.tokens.radius.container}
        />
      ) : null}
      {/* Bar items keep one line, as iOS's tab accessory and toolbar items do (Button/internal/labelLayout). */}
      <CompactLabelContext.Provider value={COMPACT_LABEL}>
        {children}
      </CompactLabelContext.Provider>
    </View>
  );
}

DockedBarView.astryxPart = 'DockedBar';
