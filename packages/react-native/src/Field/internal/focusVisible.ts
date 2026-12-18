// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Field/internal/focusVisible.ts
 * @input Whether a field's control has focus, and the touches that start inside the field's box
 * @output `isFocusVisible`: true while focused when the focus did not arrive from a touch (hardware keyboard,
 *   a screen reader, a programmatic focus such as `hasAutoFocus`); `onTouchStart` to put on the box's view
 * @position Read by ControlBox (TextInput, TextArea, NumberInput and the other ControlBox fields) and InputGroup.
 *   Any focus keeps the accent border; only this decides the `focus.outline*` ring (the web's `:focus-visible`
 *   idea, reduced to "was the last thing that happened in this box a touch"). Touch events bubble through the
 *   box's view whichever child (the RN TextInput, an adornment) becomes the responder, so a touch on the input
 *   itself counts. A touch that starts in the box but turns into a scroll and never focuses leaves the flag set
 *   until the next focus change of that field (listed in TextInput's gaps).
 */
import React from 'react';

export interface FocusVisible {
  readonly isFocusVisible: boolean;
  readonly onTouchStart: () => void;
}

export function useFocusVisible(isFocused: boolean): FocusVisible {
  const touched = React.useRef(false);
  const focused = React.useRef(isFocused);
  const [visible, setVisible] = React.useState(false);
  // Before paint: a touch focus never draws the ring for a frame; a keyboard focus draws it in the same frame.
  React.useLayoutEffect(() => {
    focused.current = isFocused;
    setVisible(isFocused && !touched.current);
    touched.current = false;
  }, [isFocused]);
  const onTouchStart = React.useCallback(() => {
    // A touch while already focused (the clear button, moving the caret) is not the origin of a focus.
    if (!focused.current) {
      touched.current = true;
    }
  }, []);
  return {isFocusVisible: isFocused && visible, onTouchStart};
}
