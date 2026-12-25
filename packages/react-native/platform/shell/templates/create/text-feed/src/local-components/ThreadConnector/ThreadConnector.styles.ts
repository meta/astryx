// Copyright (c) Meta Platforms, Inc. and affiliates.

// ThreadConnector styles (gap wave 4, LIBRARY ADDITION). The line is two border widths (`size.borderWidth` × 2) of
// `color.borderEmphasized` with round caps (`radius.full`), centred in the column; the `below` piece starts `space.s1`
// under the child and is at least `space.s2` long, then grows to the column's bottom (the next row's `above` piece
// continues it, so the line stays unbroken across rows of any height). Column insets are core space steps.
import type {ViewStyle} from 'react-native';
import {createStyles} from '@astryxdesign/react-native/styles';

export const useThreadConnectorStyles = createStyles(a => {
  const {space, size, color, radius} = a.tokens;
  return {
    column: {alignItems: 'center', alignSelf: 'stretch'} satisfies ViewStyle,
    line: {
      alignSelf: 'center',
      width: size.borderWidth * 2,
      borderRadius: radius.full,
      backgroundColor: color.borderEmphasized,
    } satisfies ViewStyle,
    below: {
      flexGrow: 1,
      minHeight: space.s2,
      marginTop: space.s1,
    } satisfies ViewStyle,
    footer: {marginTop: space.s1} satisfies ViewStyle,
  };
});
