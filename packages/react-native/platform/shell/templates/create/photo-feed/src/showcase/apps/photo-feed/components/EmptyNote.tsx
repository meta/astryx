// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * EmptyNote: a quiet empty state — a title line and a body line, centred — without a heading of its own, so a screen
 * keeps its one heading (the native title). The library's EmptyState always renders a heading.
 */
import React from 'react';
import {View} from 'react-native';
import {Text} from '@astryxdesign/react-native';
import {createStyles} from '@astryxdesign/react-native/styles';

const useEmptyStyles = createStyles(a => ({
  root: {
    paddingVertical: a.tokens.space.s10,
    paddingHorizontal: a.tokens.space.s6,
    gap: a.tokens.space.s1,
    alignItems: 'center',
  },
}));

export function EmptyNote({
  title,
  body,
  testID,
}: {
  title: string;
  body: string;
  testID?: string;
}): React.JSX.Element {
  const s = useEmptyStyles();
  return (
    <View style={s.root} testID={testID} accessible>
      <Text type="large" weight="semibold" justify="center">
        {title}
      </Text>
      <Text color="secondary" justify="center">
        {body}
      </Text>
    </View>
  );
}
