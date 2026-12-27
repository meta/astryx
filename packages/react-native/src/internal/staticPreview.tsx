// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/staticPreview.tsx
 * @input A surface's name, its style and the drawn content
 * @output One accessibility element, "Preview of <name>, open" (or "Preview of an open surface"), over content hidden
 *   from screen readers
 * @position The doc-site drawings of an open surface (PopoverPreview, the option-list previews, DrawerPreview, a static
 *   MenuPreview). They sit beside the live trigger, so their rows must not read as live controls: VoiceOver and
 *   TalkBack reach the drawing as one named picture, and the trigger opens the real surface. Not exported.
 */
import React from 'react';
import {StyleSheet, View, type StyleProp, type ViewStyle} from 'react-native';
import {formatMessage, useStrings} from '../i18n/strings';
import {screenReaderElementProps} from './screenReaderElement';

/** The container layout the hiding view takes over from the frame, so the content lays out as if it were the frame's. */
const CONTAINER_KEYS = [
  'flexDirection',
  'flexWrap',
  'alignItems',
  'alignContent',
  'justifyContent',
  'gap',
  'rowGap',
  'columnGap',
] as const;

/**
 * The hiding view between the frame and the content is layout-transparent: it fills the frame (grows along its axis,
 * stretches across it) and lays the content out with the frame's own container props (a row frame such as the drawer
 * preview's keeps its row; without them the drawer panel shrank and the scrim stopped filling the frame).
 */
export function passThroughStyle(style: StyleProp<ViewStyle>): ViewStyle {
  const flat = StyleSheet.flatten(style) ?? {};
  const inner: Record<string, unknown> = {
    flexGrow: 1,
    flexShrink: 1,
    alignSelf: 'stretch',
  };
  for (const key of CONTAINER_KEYS) {
    if (flat[key] !== undefined) {
      inner[key] = flat[key];
    }
  }
  return inner as ViewStyle;
}

export function StaticPreview({
  name,
  style,
  testID,
  children,
}: {
  name?: string | undefined;
  style?: StyleProp<ViewStyle>;
  testID?: string | undefined;
  children: React.ReactNode;
}): React.JSX.Element {
  const strings = useStrings();
  return (
    <View
      {...screenReaderElementProps()}
      accessibilityRole="image"
      accessibilityLabel={
        name !== undefined && name !== ''
          ? formatMessage(strings.previewOf, {name})
          : strings.previewUnnamed
      }
      style={style}
      {...(testID !== undefined ? {testID} : null)}>
      <View
        style={passThroughStyle(style)}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden>
        {children}
      </View>
    </View>
  );
}
