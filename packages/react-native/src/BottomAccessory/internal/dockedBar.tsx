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
 * Fit: the system tab accessory has the height the platform gives it, and taller content is clipped there. With
 *   `onOverflowChange` the bar compares its own laid-out height with that slot and reports a change (the drawn surfaces
 *   grow to their content, so there it never reports).
 * RN/system control: iOS 26 `UITabAccessory` through the router's native tabs where available (the navigation
 *   tier); otherwise none exists, so plain Views. Android has no system counterpart (Material 3's pattern is drawn).
 * Composition: not pressable itself; its children are (each through the press controller). The region is one toolbar
 *   for screen readers with its children inside.
 */
import React from 'react';
import {Platform, StyleSheet, View} from 'react-native';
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

/** The router's docked bar: DockedBar's props and the system accessory's fit report (`useDockedBar`). */
export type DockedBarViewProps = DockedBarProps & {
  /**
   * Inside the system tab accessory: called with `true` when the bar's content is taller than the slot the platform
   * gives it (it is clipped), and with `false` once it fits again. Silent while it fits, mount included.
   */
  onOverflowChange?: ((isOverflowing: boolean) => void) | undefined;
};

/**
 * The system tab accessory's measured height (`render="system"`: iOS 26's UITabAccessory, the docked view below 26 and
 * on Android): `null` outside a system accessory and before its first layout. The platform sizes that accessory, and
 * content laid out taller is clipped there; the drawn surfaces grow to their content instead, so they provide nothing.
 * The system tabs host wraps the accessory content in `SystemAccessorySlot`, whose probe is an empty, absolutely
 * positioned view: it takes no room, paints nothing, takes no touches and is not in the accessibility tree.
 */
export const SystemAccessorySlotContext = React.createContext<number | null>(
  null,
);
SystemAccessorySlotContext.displayName = 'AstryxSystemAccessorySlotContext';

export function SystemAccessorySlot({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  const [height, setHeight] = React.useState<number | null>(null);
  const onLayout = React.useCallback((event: LayoutChangeEvent) => {
    const next = event.nativeEvent.layout.height;
    setHeight(previous => (previous === next ? previous : next));
  }, []);
  return (
    <>
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={StyleSheet.absoluteFill}
        onLayout={onLayout}
        testID={SYSTEM_ACCESSORY_SLOT_PROBE_ID}
      />
      <SystemAccessorySlotContext.Provider value={height}>
        {children}
      </SystemAccessorySlotContext.Provider>
    </>
  );
}

/** The probe's test id. */
export const SYSTEM_ACCESSORY_SLOT_PROBE_ID = 'system-accessory-slot-probe';

/** Taller than the slot by more than this counts as overflowing (sub-point layout rounding does not). */
const OVERFLOW_TOLERANCE = 0.5;

/**
 * True inside the drawn tabs' accessory slot. The slot is a row. A `regular` or `inline` bar there fills the slot's
 * width. A row sizes a child that does not grow from its content. Content laid out with `flex: 1` adds no width to
 * that content. The system tab accessory and the floating bar do not set it.
 */
export const DockedBarFillsSlotContext = React.createContext(false);

/** The router's docked band (`useDockedBar`, `DockedBarBand`). */
export function DockedBarView({
  children,
  label,
  placement = 'floating',
  onHeightChange,
  onOverflowChange,
  ...base
}: DockedBarViewProps): React.JSX.Element {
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
  const reportsFit = onOverflowChange !== undefined;
  const [height, setHeight] = React.useState<number | null>(null);
  const onLayout = React.useCallback(
    (event: LayoutChangeEvent) => {
      const next = event.nativeEvent.layout.height;
      latest.current?.(next);
      if (reportsFit) {
        setHeight(previous => (previous === next ? previous : next));
      }
    },
    [reportsFit],
  );
  useOverflowReport(
    React.useContext(SystemAccessorySlotContext),
    isFloating ? null : height,
    onOverflowChange,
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

/** Reports a change in whether the bar's height fits the system slot's; silent until the first overflow. */
function useOverflowReport(
  slotHeight: number | null,
  barHeight: number | null,
  onOverflowChange: ((isOverflowing: boolean) => void) | undefined,
): void {
  const reported = React.useRef(false);
  const latest = React.useRef(onOverflowChange);
  latest.current = onOverflowChange;
  const isOverflowing =
    slotHeight !== null &&
    barHeight !== null &&
    barHeight > slotHeight + OVERFLOW_TOLERANCE;
  React.useEffect(() => {
    if (isOverflowing !== reported.current) {
      reported.current = isOverflowing;
      latest.current?.(isOverflowing);
    }
  }, [isOverflowing]);
}
