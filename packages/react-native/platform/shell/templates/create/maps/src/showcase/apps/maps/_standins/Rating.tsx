// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Rating — a small HAND-BUILT STAND-IN for the place card (gap ledger: Maps · read-only rating, G32): read-only stars
 * with the value and the review count, one spoken label. The library has no Rating; swap for one when it is added.
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import {Text, useAstryx} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {createStyles} from '@astryxdesign/react-native/styles';
import {textStyle} from '@astryxdesign/react-native/theme';
import {STRINGS} from '../strings';

const useStyles = createStyles(a => ({
  rating: {flexDirection: 'row', alignItems: 'center', gap: a.tokens.space.s1},
  stars: {flexDirection: 'row'},
}));

export function Rating({
  value,
  reviews,
}: {
  value: number;
  reviews?: string;
}): React.JSX.Element {
  const a = useAstryx();
  const s = useStyles();
  const label = formatMessage(STRINGS.rating, {rating: value.toFixed(1)});
  return (
    <View
      style={s.rating}
      accessible
      accessibilityRole="text"
      accessibilityLabel={reviews ? `${label}, ${reviews}` : label}>
      <Text type="label" weight="semibold">
        {value.toFixed(1)}
      </Text>
      <View
        style={s.stars}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        {[1, 2, 3, 4, 5].map(star => (
          <RNText
            key={star}
            style={[
              textStyle(a, 'label'),
              {
                color:
                  value >= star - 0.25
                    ? a.tokens.color.iconYellow
                    : a.tokens.color.textDisabled,
              },
            ]}>
            {STRINGS.starGlyph}
          </RNText>
        ))}
      </View>
      {reviews ? (
        <Text type="supporting" color="secondary">
          {reviews}
        </Text>
      ) : null}
    </View>
  );
}
