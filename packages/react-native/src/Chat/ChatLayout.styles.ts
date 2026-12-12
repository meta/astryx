// Copyright (c) Meta Platforms, Inc. and affiliates.

// ChatLayout styles (rn-library.md section 4; proposal B §2.2). Core ChatLayout: the frame fills its owner on no fill
// of its own; the message area is full width (compact, balanced) or centred at 800 px with `space.s4` inline padding
// (spacious) and keeps `space.s6` clear above the dock; ChatMessageList pads its rows. The dock paints
// `color.backgroundBody` (core's frosted-glass layer is not drawn, gap) with inline and bottom padding s2/s3/s4 · s2/s3/s3
// on its content (`dockPad`); below the content the KeyboardAccessoryView inside it pads by the keyboard overlap or the
// app-fed bottom inset (`dockWidth` keeps the spacious composer at the message area's max width; the dock itself — its
// fill or chrome bar — spans the frame). With the platform's
// keyboard dock the dock is laid over the list (`dockOverlay`): the list keeps its frame and pads its content instead,
// and the dock moves the list's content with the keyboard natively (ChatMessageList, the `overlay` context value).
import {createStyles} from '../styles/createStyles';

/** Core ChatLayout `messageAreaSpacious` / `dockInnerSpacious` max width (800 px, a literal); compact and balanced are full width. */
export const CHAT_LAYOUT_SPACIOUS_MAX_WIDTH = 800;

export const useChatLayoutStyles = createStyles(a => {
  const {space, color} = a.tokens;
  return {
    root: {flex: 1, alignSelf: 'stretch'},
    messages: {
      flex: 1,
      alignSelf: 'center',
      width: '100%',
      paddingBottom: space.s6,
    },
    // The dock over the list (overlay): the list fills the frame to its bottom and pads its own content below the last
    // row by the dock's resting extent plus this gap (the s6 the in-flow layout keeps between the list and the dock).
    messagesUnderDock: {paddingBottom: 0},
    dockOverlay: {position: 'absolute', start: 0, end: 0, bottom: 0},
    width: {
      compact: {},
      balanced: {},
      spacious: {
        maxWidth: CHAT_LAYOUT_SPACIOUS_MAX_WIDTH,
        paddingHorizontal: space.s4,
      },
    },
    empty: {flex: 1, alignItems: 'center', justifyContent: 'center'},
    // The dock spans the frame edge to edge (its body fill, or the accessory's chrome bar, reads as one bar on iPad);
    // the composer inside keeps the message column's width (`dockColumn` + `dockWidth`).
    dock: {
      alignSelf: 'stretch',
      width: '100%',
      backgroundColor: color.backgroundBody,
    },
    dockColumn: {alignSelf: 'center', width: '100%'},
    // With a chrome bar (`dockChrome`), the accessory paints the dock: no body fill behind the glass.
    dockClear: {backgroundColor: 'transparent'},
    dockWidth: {
      compact: {},
      balanced: {},
      spacious: {maxWidth: CHAT_LAYOUT_SPACIOUS_MAX_WIDTH},
    },
    dockPad: {
      compact: {paddingHorizontal: space.s2, paddingBottom: space.s2},
      balanced: {paddingHorizontal: space.s3, paddingBottom: space.s3},
      spacious: {paddingHorizontal: space.s4, paddingBottom: space.s3},
    },
    scrollButton: {
      position: 'absolute',
      start: 0,
      end: 0,
      bottom: '100%',
      alignItems: 'center',
      paddingBottom: space.s2,
    },
  };
});
