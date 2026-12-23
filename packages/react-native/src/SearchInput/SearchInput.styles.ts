// Copyright (c) Meta Platforms, Inc. and affiliates.

// SearchInput styles (LIBRARY ADDITION). The drawn field is SearchField's (src/SearchField/SearchField.styles.ts: the
// filled capsule, the magnifier, the clear button and the way out). These are the native presentation's row: the system
// search field fills the room the way out (Cancel, Back) and the end content leave it, `space.s2` apart.
import type {ViewStyle} from 'react-native';
import {createStyles} from '../styles/createStyles';

export const useSearchInputStyles = createStyles(a => ({
  nativeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: a.tokens.space.s2,
  } satisfies ViewStyle,
  nativeField: {flexGrow: 1, flexShrink: 1, minWidth: 0} satisfies ViewStyle,
}));
