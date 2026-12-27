// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Stack/internal/ExampleTile.tsx
 * @input A word to show
 * @output A muted tile (examples only) and a bordered frame that makes a stack's own bounds visible; `isFill` makes the
 *   frame as wide as the room it is offered (the Layout family's width floor), so the stack inside it stretches to that
 *   width and shows where its horizontal alignment puts the items
 * @position Used by the Stack, StackItem, HStack and VStack examples; not exported.
 */
import React from 'react';
import {View} from 'react-native';
import {useFullWidth} from '../../Layout/internal/fullWidth';
import {Text} from '../../Text/Text';
import {useStackStyles} from '../Stack.styles';

export function ExampleTile({
  label,
  isTall = false,
}: {
  label: string;
  isTall?: boolean;
}): React.JSX.Element {
  const s = useStackStyles();
  return (
    <View style={[s.exampleTile, isTall && s.exampleTileTall]}>
      <Text type="label">{label}</Text>
    </View>
  );
}

export function ExampleFrame({
  isFill = false,
  children,
}: {
  isFill?: boolean;
  children: React.ReactNode;
}): React.JSX.Element {
  const s = useStackStyles();
  const fullWidth = useFullWidth();
  return <View style={[s.exampleFrame, isFill && fullWidth]}>{children}</View>;
}
