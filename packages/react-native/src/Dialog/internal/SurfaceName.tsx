// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Dialog/internal/SurfaceName.tsx
 * @input A presentation surface's name (`label`) and how Android reads it
 * @output A visually hidden Text element holding the name, the surface's first stop
 * @position Private to the B09 presentation surfaces (Popover, HoverCard, BottomSheet), beside SurfaceContent.
 *   React Native exposes no region or dialog name for a container that is not itself one
 *   element: a container label is skipped on iOS and, on Android, read as a pane description or not at all (A §4.2, X5),
 *   so the name is its own element. `container` exposure (BottomSheet, whose panel keeps its label, read by TalkBack in
 *   the emulator inspection): the element is iOS-only and not important for accessibility on Android, so the name is read once there.
 */
import React from 'react';
import {Platform, Text} from 'react-native';
import type {HostInstance} from 'react-native';
import {useVisuallyHiddenStyles} from '../../VisuallyHidden/VisuallyHidden.styles';

export interface SurfaceNameProps {
  readonly label: string;
  readonly nameRef?: React.Ref<HostInstance> | undefined;
  readonly testID?: string | undefined;
  /** `element` (default): the name is this element on both platforms. `container`: Android reads the surface's own label. */
  readonly androidExposure?: 'element' | 'container';
  /** The name is the surface's title: a heading element (BottomSheet), so a screen reader hears it as one on open. */
  readonly isHeading?: boolean;
}

export function SurfaceName({
  label,
  nameRef,
  testID,
  androidExposure = 'element',
  isHeading = false,
}: SurfaceNameProps): React.JSX.Element {
  const styles = useVisuallyHiddenStyles();
  const isElement =
    androidExposure === 'element' ||
    Platform.select({ios: true, default: false});
  return (
    <Text
      ref={isElement ? nameRef : undefined}
      {...(Platform.OS === 'android'
        ? {accessible: false, screenReaderFocusable: isElement}
        : {accessible: isElement})}
      {...(isElement && isHeading
        ? {accessibilityRole: 'header' as const}
        : null)}
      {...(isElement ? null : {importantForAccessibility: 'no' as const})}
      style={styles.root.clip}
      {...(testID !== undefined ? {testID} : null)}>
      {label}
    </Text>
  );
}
