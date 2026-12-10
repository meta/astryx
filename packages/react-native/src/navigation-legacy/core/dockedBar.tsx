// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The docked bar's placement where the system draws none (gap wave 3), shared by every router entry: the library's
 * `DockedBar` (floating) in an absolutely positioned band right above the tab bar. Its bottom is the window's bottom
 * safe area plus the tab bar the tab listener measured (`AstryxTabScreenLayout`), so on iOS it follows the bar as it
 * minimizes; it reports its clearance (height and gap) to `AstryxInsetsProvider`, which adds it to the `chrome` inset
 * (toasts) and to ScreenScroll's bottom inset.
 *
 * - iOS (before 26, or a JS tab bar): an inset bar, `space.s3` from the screen sides (plus their safe area), `space.s2`
 *   above the tab bar, drawn on the surface material by the library.
 * - Android (Material 3): a full-width band flush on the navigation bar.
 *
 * Render it once, beside the tab navigator, inside `AstryxInsetsProvider` (the React Navigation entry's
 * `useAstryxDockedBar` does). Router-agnostic: no navigator import. Not checked on a device.
 */
import React from 'react';
import {Platform, StyleSheet, View} from 'react-native';
import {DockedBarView} from '../../BottomAccessory/internal/dockedBar';
import {useAstryx} from '../../index';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useReportDockedBarClearance, useTabBarChrome} from './insets';

export interface AstryxDockedBarBandProps {
  /** The bar's content. */
  children: React.ReactNode;
  /** The region's name for screen readers (DockedBar `label`). */
  label: string;
  /** Removed (not rendered): its clearance goes back to 0. */
  isHidden?: boolean;
  testID?: string;
}

export function AstryxDockedBarBand({
  children,
  label,
  isHidden = false,
  testID,
}: AstryxDockedBarBandProps): React.JSX.Element | null {
  const a = useAstryx();
  const insets = useSafeAreaInsets();
  const tabBar = useTabBarChrome();
  const report = useReportDockedBarClearance();
  const isIOS = Platform.OS === 'ios';
  const gap = isIOS ? a.tokens.space.s2 : 0;
  const side = isIOS ? a.tokens.space.s3 : 0;
  const [height, setHeight] = React.useState(0);
  React.useEffect(() => {
    report?.(isHidden || height === 0 ? 0 : height + gap);
  }, [report, isHidden, height, gap]);
  React.useEffect(() => () => report?.(0), [report]);
  if (isHidden) return null;
  return (
    <View
      testID={testID}
      pointerEvents="box-none"
      style={[
        styles.band,
        {
          left: insets.left + side,
          right: insets.right + side,
          bottom: insets.bottom + tabBar + gap,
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
