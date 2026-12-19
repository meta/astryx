// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/AppHeader/internal/searchScrim.tsx
 * @input Where the dim starts (`top`, below the search row), what a tap does (`onPress`: the search's Cancel), a test id,
 *   and extra style (the drawn AppHeader gives it a height and follows its row's rise)
 * @output The dim over the content while a header search field is being edited (`obscureBackground`): the overlay
 *   scrim colour, blocking touches on the content; a tap ends the search. Out of the accessibility tree: a screen reader
 *   ends the search with the field's Cancel or the escape gesture (the header handles `onAccessibilityEscape`).
 * @position Under a header search row: the router's system-bar row (HeaderSearchField) and the drawn AppHeader's search
 *   row share it, so both dim the same way.
 */
import React from 'react';
import type {StyleProp, ViewStyle} from 'react-native';
import {scrimColors} from '../../Overlay/Overlay.styles';
import {Pressable} from '../../platform/Pressable';
import {createStyles} from '../../styles/createStyles';

const useStyles = createStyles(a => ({
  scrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: scrimColors(a).dark,
  },
}));

export function HeaderSearchScrim({
  top,
  onPress,
  testID,
  style,
}: {
  top: number;
  onPress: () => void;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}): React.JSX.Element {
  const s = useStyles();
  return (
    <Pressable
      style={[s.scrim, {top}, style]}
      onPress={onPress}
      accessible={false}
      importantForAccessibility="no"
      {...(testID !== undefined ? {testID} : null)}
    />
  );
}
