// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Chat/internal/rowGap.tsx
 * @input The gap (dp) ChatMessageList resolved from `gap` or its density
 * @output `RowGapContext` and `RowGap`, the FlatList separator that reads it (a stable component type, so FlatList
 *   never re-creates separators when the gap changes)
 * @position ChatMessageList's ItemSeparatorComponent.
 */
import React from 'react';
import {View} from 'react-native';

export const RowGapContext = React.createContext(0);
RowGapContext.displayName = 'AstryxChatRowGapContext';

export function RowGap(): React.JSX.Element {
  const height = React.useContext(RowGapContext);
  return <View style={{height}} />;
}
