// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DockedBar on iOS (Astryx router): the mini player is the native tabs host's bottom accessory (`bottomAccessory` in
 * index.ios.tsx — iOS 26's `UITabAccessory`, a docked view below 26), so the host places, paints and sizes the bar
 * and adds its height to every tab screen's insets. This keeps the stand-in's props and accessibility (a named
 * toolbar region; transparent, inert and hidden from screen readers while hidden) and reports no clearance of its own.
 */
import React, {useEffect} from 'react';
import {StyleSheet, View} from 'react-native';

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
  return (
    <View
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
