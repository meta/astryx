// Copyright (c) Meta Platforms, Inc. and affiliates.

/** The previews MediaTheme's examples render (private): the backdrop outside and the content inside. */
import React from 'react';
import {Text, View} from 'react-native';
import {useMediaThemeStyles} from '../MediaTheme.styles';
import {textRamp} from '../typography';

/** The surface a MediaTheme sits on, painted from the ambient theme (outside the MediaTheme). */
export function MediaSurface({
  side,
  children,
}: {
  side: 'dark' | 'light';
  children: React.ReactNode;
}): React.JSX.Element {
  const s = useMediaThemeStyles();
  return <View style={[s.surface, s.side[side]]}>{children}</View>;
}

/** Content inside the MediaTheme: its words and chip read the flipped tokens. */
export function MediaSample({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action: string;
}): React.JSX.Element {
  const s = useMediaThemeStyles();
  return (
    <View style={s.content}>
      <Text style={s.title} {...textRamp('body')}>
        {title}
      </Text>
      <Text style={s.body} {...textRamp('supporting')}>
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
