// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The docked bar above the tab bar (`DockedBarBand`, `useDockedBar`; ported from
 * packages/react-native-navigation's AstryxDockedBarBand / useAstryxDockedBar, which stay until the apps migrate).
 * - `useDockedBar({label, render})` returns tab options: the bar as the tabs' `bottomAccessory`. The system tab bar
 *   hosts it as iOS 26's `UITabAccessory` (a docked view below 26 and on Android); drawn tabs place it above their bar.
 *   Either way its height reaches every tab screen's `useScreenInsets().bottom`. `onOverflowChange` reports a bar
 *   taller than the system accessory, which the platform sizes (`SystemAccessorySlot`).
 * - `DockedBarBand`: the library's `DockedBar` placed over a screen's bottom edge by hand (above whatever the screen's
 *   insets already clear), reporting its height into that screen.
 */
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import type {LayoutChangeEvent} from 'react-native';
import {DockedBarView} from '../../BottomAccessory/internal/dockedBar';
import {isIOS} from '../../platform/constants';
import {useAstryx} from '../../theme/useAstryx';
import {useReportChromeInset, useScreenInsets} from '../core/insets';
import type {TabsOptions} from '../tabs/options';

export type DockedBarPlacement = 'floating' | 'regular' | 'inline';

export type DockedBarOptions = {
  /** The region's name for screen readers. */
  label: string;
  /** The bar's content for a placement (compact for `inline`). Keep it stable (`useCallback`). */
  render: (placement: DockedBarPlacement) => React.ReactNode;
  /** Takes the bar away. */
  isHidden?: boolean;
  /**
   * Called with `true` when the bar's content is taller than the system tab accessory the platform gives it (so it is
   * clipped: large text sizes), and with `false` once it fits again; silent while it fits, mount included. Under drawn
   * tabs the accessory grows to the bar, so it never reports. The name and the report-on-change rule are web core
   * OverflowList's; the argument is a flag because the bar is one region, not a list of items.
   */
  onOverflowChange?: (isOverflowing: boolean) => void;
  testID?: string;
};

/**
 * The system tab accessory's slot (`render="system"`; iOS 26: 48 pt expanded at every text size, the Android host
 * 48 dp): `null` outside one; inside, its measured height, `null` until its first layout. The drawn surfaces grow to
 * their content and provide none.
 */
const SystemAccessorySlotContext = React.createContext<{
  height: number | null;
} | null>(null);

/** The system tabs host wraps its accessory content in this: an empty, absolutely positioned probe measures the slot. */
export function SystemAccessorySlot({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  const [height, setHeight] = useState<number | null>(null);
  const onLayout = useCallback((event: LayoutChangeEvent) => {
    // Before the platform gives the slot its size, the slot wraps its in-flow content, which is none: 0 is not a size.
    const measured = event.nativeEvent.layout.height;
    const next = measured > 0 ? measured : null;
    setHeight(previous => (previous === next ? previous : next));
  }, []);
  const slot = useMemo(() => ({height}), [height]);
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
      <SystemAccessorySlotContext.Provider value={slot}>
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
 * The docked bar in a tab accessory, reporting a change in whether it fits the system slot; silent until the first
 * overflow. In the system slot the bar sits in a frame pinned to the slot's top and sides, where it was in the flow, but
 * free of the slot's height: laid out in the flow, the platform-sized slot constrains the content to its own height (a
 * text measures to the room it gets), so the bar's natural height can only be read outside it. Under drawn tabs the
 * surface grows to the bar, so the bar renders as it is and never reports.
 */
function DockedBarInAccessory({
  onOverflowChange,
  ...props
}: React.ComponentProps<typeof DockedBarView> & {
  onOverflowChange: {current: ((isOverflowing: boolean) => void) | undefined};
}): React.JSX.Element {
  const slot = React.useContext(SystemAccessorySlotContext);
  const [barHeight, setBarHeight] = useState<number | null>(null);
  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const next = event.nativeEvent.layout.height;
    setBarHeight(previous => (previous === next ? previous : next));
  }, []);
  const isOverflowing =
    slot !== null &&
    slot.height !== null &&
    barHeight !== null &&
    barHeight > slot.height + OVERFLOW_TOLERANCE;
  const reported = useRef(false);
  // The bar and the slot are laid out separately (either can change alone), so the report follows both.
  useEffect(() => {
    if (isOverflowing !== reported.current) {
      reported.current = isOverflowing;
      onOverflowChange.current?.(isOverflowing);
    }
  }, [isOverflowing, onOverflowChange]);
  const bar = <DockedBarView {...props} />;
  if (slot === null) {
    return bar;
  }
  return (
    <View pointerEvents="box-none" style={styles.measured} onLayout={onLayout}>
      {bar}
    </View>
  );
}

/** The docked bar for a tab navigator, as tab options to spread into its `screenOptions`. */
export function useDockedBar({
  label,
  render,
  isHidden = false,
  onOverflowChange,
  testID,
}: DockedBarOptions): {tabOptions: Pick<TabsOptions, 'bottomAccessory'>} {
  // The latest callback, read when the report fires: the tab options keep their identity as the app re-renders.
  const latestOverflow = useRef(onOverflowChange);
  latestOverflow.current = onOverflowChange;
  const reportsFit = onOverflowChange !== undefined;
  const bottomAccessory = useCallback(
    ({placement}: {placement: 'expanded' | 'inline'}) => {
      const mapped: DockedBarPlacement =
        placement === 'inline' ? 'inline' : 'regular';
      const props = {
        label,
        placement: mapped,
        ...(testID !== undefined ? {id: `${testID}-${mapped}`} : null),
      };
      return reportsFit ? (
        <DockedBarInAccessory {...props} onOverflowChange={latestOverflow}>
          {render(mapped)}
        </DockedBarInAccessory>
      ) : (
        <DockedBarView {...props}>{render(mapped)}</DockedBarView>
      );
    },
    [label, render, testID, reportsFit],
  );
  return useMemo(
    () => ({tabOptions: isHidden ? {} : {bottomAccessory}}),
    [isHidden, bottomAccessory],
  );
}

export type DockedBarBandProps = {
  children: React.ReactNode;
  /** The region's name for screen readers (DockedBar `label`). */
  label: string;
  /** Removed (not rendered): its inset goes back to 0. */
  isHidden?: boolean;
  testID?: string;
};

/** The library's floating docked bar over the screen's bottom edge, reporting its clearance into the screen. */
export function DockedBarBand({
  children,
  label,
  isHidden = false,
  testID,
}: DockedBarBandProps): React.JSX.Element | null {
  const a = useAstryx();
  const insets = useScreenInsets();
  const ios = isIOS();
  const gap = ios ? a.tokens.space.s2 : 0;
  const side = ios ? a.tokens.space.s3 : 0;
  const [height, setHeight] = useState(0);
  const reported = isHidden || height === 0 ? 0 : height + gap;
  useReportChromeInset('bottom', reported);
  // Placed above whatever else covers the bottom now (live), less its own report.
  const base = Math.max(0, insets.bottom - reported);
  if (isHidden) {
    return null;
  }
  return (
    <View
      testID={testID}
      pointerEvents="box-none"
      style={[
        styles.band,
        {
          left: insets.left + side,
          right: insets.right + side,
          bottom: base + gap,
        },
      ]}>
      <DockedBarView
        label={label}
        placement="floating"
        onHeightChange={setHeight}>
        {children}
      </DockedBarView>
    </View>
  );
}

const styles = StyleSheet.create({
  band: {position: 'absolute'},
  measured: {position: 'absolute', top: 0, left: 0, right: 0},
});
