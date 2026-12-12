// Copyright (c) Meta Platforms, Inc. and affiliates.

// Shared screen styles for the Photo feed (tokens only).
import {createStyles} from '@astryxdesign/react-native/styles';

export const useScreenStyles = createStyles(a => {
  const {space, color} = a.tokens;
  return {
    screen: {flex: 1, backgroundColor: color.backgroundBody},
    center: {flexGrow: 1, justifyContent: 'center', padding: space.s4},
    section: {
      paddingHorizontal: space.s4,
      paddingTop: space.s5,
      paddingBottom: space.s2,
    },
    padded: {paddingHorizontal: space.s4},
  };
});
