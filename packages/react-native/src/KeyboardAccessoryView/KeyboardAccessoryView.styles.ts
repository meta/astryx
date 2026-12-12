// Copyright (c) Meta Platforms, Inc. and affiliates.

// KeyboardAccessoryView styles (rn-library.md section 4). The accessory paints nothing of its own: it is the frame whose
// bottom padding is the keyboard's overlap or the bottom inset, and the content keeps its own look (ChatLayout's dock
// paints the body fill and the density padding around it). The frame stretches to its parent's width.
import {createStyles} from '../styles/createStyles';

export const useKeyboardAccessoryViewStyles = createStyles(() => ({
  frame: {alignSelf: 'stretch'},
}));
