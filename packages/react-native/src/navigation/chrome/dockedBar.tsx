// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The docked bar above the tab bar (`DockedBarBand`, `useDockedBar`; ported from
 * packages/react-native-navigation's AstryxDockedBarBand / useAstryxDockedBar, which stay until the apps migrate).
 * - `useDockedBar({label, render})` returns tab options: the bar as the tabs' `bottomAccessory`. The system tab bar
 *   hosts it as iOS 26's `UITabAccessory` (a docked view below 26 and on Android); drawn tabs place it above their bar.
 *   Either way its height reaches every tab screen's `useScreenInsets().bottom`. Drawn tabs grow the accessory surface
 *   to the bar's height; the system accessory has the height the platform gives it (iOS 26: 48 pt expanded at every
 *   text size), so taller content is clipped there and `onOverflowChange` reports it, for the app to show it another
 *   way.
 * - `DockedBarBand`: the library's `DockedBar` placed over a screen's bottom edge by hand (above whatever the screen's
 *   insets already clear), reporting its height into that screen.
 */
import React, {useCallback, useMemo, useRef, useState} from 'react';
import {StyleSheet, View} from 'react-native';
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
  const reportOverflow = useCallback(
    (isOverflowing: boolean) => latestOverflow.current?.(isOverflowing),
    [],
  );
  const bottomAccessory = useCallback(
    ({placement}: {placement: 'expanded' | 'inline'}) => {
      const mapped: DockedBarPlacement =
        placement === 'inline' ? 'inline' : 'regular';
      return (
        <DockedBarView
          label={label}
          placement={mapped}
          {...(reportsFit ? {onOverflowChange: reportOverflow} : null)}
          {...(testID !== undefined ? {id: `${testID}-${mapped}`} : null)}>
          {render(mapped)}
        </DockedBarView>
      );
    },
    [label, render, testID, reportsFit, reportOverflow],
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

const styles = StyleSheet.create({band: {position: 'absolute'}});
