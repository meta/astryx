// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/screenReaderElement.ts
 * @input none (reads the platform and its version)
 * @output `screenReaderElementProps()`: the view props of a screen-reader element that is no control
 * @position Accessibility props for read-only elements (an Avatar or a Badge that is no press target). React Native
 *   on Android makes an `accessible` view keyboard-focusable: a Tab, arrow key and D-pad stop. A read-only element is
 *   one screen-reader element and no keyboard stop, as an image or a label is not in the web's Tab order. From
 *   Android 9 (API 28) the view is `screenReaderFocusable` instead of `accessible`: TalkBack still lands on it, and
 *   Tab moves from the control before it to the control after it. Android 8.1 and older have no screen-reader-only
 *   element, so there it stays `accessible` (and a keyboard stop) to stay in TalkBack's order. iOS: `accessible`.
 */
import {Platform} from 'react-native';
import {isAndroid} from '../platform/constants';

/** The first Android API level with `View.setScreenReaderFocusable`. */
const SCREEN_READER_FOCUSABLE_API = 28;

export function screenReaderElementProps(): {
  accessible: boolean;
  screenReaderFocusable?: boolean;
} {
  return isAndroid() && Number(Platform.Version) >= SCREEN_READER_FOCUSABLE_API
    ? {accessible: false, screenReaderFocusable: true}
    : {accessible: true};
}
