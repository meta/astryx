// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Showcase stand-in for the lab ChatUnreadDivider, which is web-only (gap G11: graduate + RN port); not an Astryx
 * component.
 * An error-coloured rule with its label ("3 unread messages") where unread messages begin, as the lab draws it. One
 * text element for screen readers; the rules are decorative.
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import {createStyles} from '@astryxdesign/react-native/styles';
import {textStyle} from '@astryxdesign/react-native/theme';

const useStyles = createStyles(a => {
  const {space, color, size} = a.tokens;
  return {
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s2,
      paddingVertical: space.s2,
    },
    line: {
      flex: 1,
      height: size.borderWidth,
      backgroundColor: color.borderError,
    },
    label: {
      ...textStyle(a, 'supporting'),
      color: color.textError,
      ...a.fonts.resolve(
        a.tokens.font.family.body,
        a.tokens.font.weight.semibold,
      ),
    },
  };
});

export function UnreadDivider({label}: {label: string}): React.JSX.Element {
  const s = useStyles();
  return (
    <View
      style={s.row}
      accessible
      accessibilityRole="text"
      accessibilityLabel={label}
      testID="messages-unread-divider">
      <View style={s.line} />
      <RNText style={s.label}>{label}</RNText>
      <View style={s.line} />
    </View>
  );
}
