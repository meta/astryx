// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DockedBar's drawing: a persistent bar docked above the tab bar on every tab, such as a mini player (the router's own
 * docked band, `useDockedBar`; above an app-drawn TabBar an app uses its `bottomAccessory`, a BottomAccessory).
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
import type {DockedBarCoreProps} from '../../DockedBar/internal/props';
import {useDockedBarStyles} from '../../DockedBar/DockedBar.styles';
import {
  COMPACT_LABEL,
  CompactLabelContext,
} from '../../Button/internal/labelLayout';

export type DockedBarProps = DockedBarCoreProps & RNBaseProps;

/**
 * True inside a drawn accessory slot that lays its content out in a row (Android's drawn tabs): a `regular` or `inline`
 * bar there fills the slot's width. A row sizes a child that does not grow from its content, and content laid out with
 * `flex: 1` adds no width to it, so without this the bar, and anything `flex: 1` in it, laid out at zero width.
 */
export const DockedBarFillsSlotContext = React.createContext(false);

/** The router's docked band (`useDockedBar`, `DockedBarBand`). */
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
  const fillsSlot = React.useContext(DockedBarFillsSlotContext) && !isFloating;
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
        fillsSlot && s.fillSlot,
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
