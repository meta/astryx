// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * EmptyNote: a quiet empty state inside a screen that already has its title — two lines of the library Text, no second
 * heading (the library EmptyState always draws one; gap ledger, shared with the Photo feed).
 */
import React from 'react';
import {View} from 'react-native';
import {Text} from '@astryxdesign/react-native';
import {createStyles} from '@astryxdesign/react-native/styles';

const useNoteStyles = createStyles(a => ({
  root: {
    paddingHorizontal: a.tokens.space.s6,
    paddingVertical: a.tokens.space.s10,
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
  body?: string;
  testID?: string;
}): React.JSX.Element {
  const s = useNoteStyles();
  return (
    <View style={s.root} testID={testID}>
      <Text weight="semibold" justify="center">
        {title}
      </Text>
      {body ? (
        <Text color="secondary" justify="center">
          {body}
        </Text>
      ) : null}
    </View>
  );
}
