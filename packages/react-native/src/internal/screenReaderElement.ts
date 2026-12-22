// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/screenReaderElement.ts
 * @input whether the view is an element of its own (default yes; reads the platform and its version)
 * @output `screenReaderElementProps()`: the view props of a read-only element (no control)
 * @position Focus props for every read-only element of the library (an image, a status, a words value: an Avatar or a
 *   Badge that is no press target, a labelled Icon, an Image, VisuallyHidden's words, a surface's hidden name, with
 *   `false` while one is no element of its own; screenReaderElement.test.tsx renders each view that takes it here,
 *   beside the Avatar and Badge tests, and guards the source). React Native on Android makes an `accessible` view
 *   keyboard-focusable, so it is a Tab, arrow key and D-pad stop. An image or a label is not in the web's Tab order.
 *   From Android 9 (API 28) the view sets `screenReaderFocusable` and not `accessible`, so it is not keyboard-focusable.
 *   It also sets `collapsable: false`: without `accessible`, React Native would mount the view's text beside it, outside
 *   the element. Android 8.1 and older have no `screenReaderFocusable`, so there the view stays `accessible`. iOS:
 *   `accessible`.
 */
import {Platform} from 'react-native';
import {isAndroid} from '../platform/constants';

/** The first Android API level with `View.setScreenReaderFocusable`. */
const SCREEN_READER_FOCUSABLE_API = 28;

export function screenReaderElementProps(isElement = true): {
  accessible: boolean;
  screenReaderFocusable?: boolean;
  collapsable?: boolean;
} {
  if (!isElement) {
    return {accessible: false};
  }
  return isAndroid() && Number(Platform.Version) >= SCREEN_READER_FOCUSABLE_API
    ? {accessible: false, screenReaderFocusable: true, collapsable: false}
    : {accessible: true};
}
