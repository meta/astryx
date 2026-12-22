// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DockedBar on iOS (Astryx router): the mini player is the native tabs host's bottom accessory (`bottomAccessory` in
 * index.ios.tsx — iOS 26's `UITabAccessory`, a docked view below 26), so the host places, paints and sizes the bar
 * and adds its height to every tab screen's insets. This keeps the stand-in's props and accessibility (a named
 * toolbar region; transparent, inert and hidden from screen readers while hidden) and reports no clearance of its own.
 * On Android (the drawn tab bar, which hosts the bar in the app's own views) it also reports its top as a docked bottom
 * accessory (`useBottomAccessoryTopReport`) while shown, so a host's floating control (the Showcase's tools button)
 * rests above the bar instead of on its Next button, and screens keep their last row clear of both. Not on iOS: there
 * the bar lives in the system's accessory view, whose measure is not the window's, and the tools button already rests
 * above it.
 */
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Platform, StyleSheet, View} from 'react-native';
import {useBottomAccessoryTopReport} from '@astryxdesign/react-native';

export interface DockedBarProps {
  children: React.ReactNode;
  /** Hidden: transparent, inert and hidden from screen readers (while Now Playing is open). */
  isHidden?: boolean;
  /**
   * While hidden, stay drawn (inert and hidden from screen readers only): Now Playing covers the bar while open and fades
   * into it as it lands on the capsule, so the bar must already be there under it.
   */
  isDrawnWhileHidden?: boolean;
  /** The bar's height plus its gap above the tab bar, whenever it changes: always 0 here (the host clears it). */
  onClearanceChange?: (clearance: number) => void;
  /** The region's name for screen readers. */
  label: string;
  testID?: string;
}

/** Whether the bar reports its top (the drawn tab bar only; see above). */
const REPORTS_TOP = Platform.OS !== 'ios';

export function DockedBar({
  children,
  isHidden = false,
  isDrawnWhileHidden = false,
  onClearanceChange,
  label,
  testID,
}: DockedBarProps): React.JSX.Element {
  useEffect(() => {
    onClearanceChange?.(0);
  }, [onClearanceChange]);
  // The bar's top in the window, measured on each layout (null while it has no size).
  const bar = useRef<React.ComponentRef<typeof View>>(null);
  const [top, setTop] = useState<number | null>(null);
  const measure = useCallback(() => {
    if (!REPORTS_TOP) {
      return;
    }
    bar.current?.measureInWindow((_x, y, width, height) =>
      setTop(width > 0 && height > 0 ? Math.round(y) : null),
    );
  }, []);
  useBottomAccessoryTopReport(REPORTS_TOP && !isHidden ? top : null);
  return (
    <View
      ref={bar}
      onLayout={measure}
      testID={testID}
      accessibilityLabel={label}
      accessibilityRole="toolbar"
      pointerEvents={isHidden ? 'none' : 'box-none'}
      accessibilityElementsHidden={isHidden}
      importantForAccessibility={isHidden ? 'no-hide-descendants' : 'auto'}
      style={
        isHidden && !isDrawnWhileHidden
          ? [styles.fill, styles.hidden]
          : styles.fill
      }>
      {children}
    </View>
  );
}

// The bar fills the accessory the host sizes (UIKit's 48 pt), so the mini row can centre its content in it.
const styles = StyleSheet.create({fill: {flexGrow: 1}, hidden: {opacity: 0}});
