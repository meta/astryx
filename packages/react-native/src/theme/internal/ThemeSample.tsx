// Copyright (c) Meta Platforms, Inc. and affiliates.

/** The preview Theme's examples render inside it (private): shows which theme reached the subtree. */
import React from 'react';
import {Text, View} from 'react-native';
import {useThemeStyles} from '../Theme.styles';
import {textRamp} from '../typography';

export function ThemeSample({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action: string;
}): React.JSX.Element {
  const s = useThemeStyles();
  return (
    <View style={s.card}>
      <Text
        style={s.title}
        accessibilityRole="header"
        {...textRamp({heading: 4})}>
        {title}
      </Text>
      <Text style={s.body} {...textRamp('body')}>
        {body}
      </Text>
      <View style={s.chip}>
        <Text style={s.chipLabel} {...textRamp('label')}>
          {action}
        </Text>
      </View>
    </View>
  );
}
