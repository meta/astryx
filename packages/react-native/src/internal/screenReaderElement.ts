// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/screenReaderElement.ts
 * @input none (reads the platform and its version)
 * @output `screenReaderElementProps()`: the view props of a read-only element (no control)
 * @position Focus props for read-only elements: an Avatar or a Badge that is no press target. React Native on Android
 *   makes an `accessible` view keyboard-focusable, so it is a Tab, arrow key and D-pad stop. An image or a label is not
 *   in the web's Tab order. From Android 9 (API 28) the view sets `screenReaderFocusable` and not `accessible`, so it
 *   is not keyboard-focusable. It also sets `collapsable: false`. Without `accessible` nothing else keeps the view in
 *   the native tree, and React Native would mount its text beside it, outside the element. Android 8.1 and older have
 *   no `screenReaderFocusable`, so there the view stays `accessible`. iOS: `accessible`.
 */
import {Platform} from 'react-native';
import {isAndroid} from '../platform/constants';

/** The first Android API level with `View.setScreenReaderFocusable`. */
const SCREEN_READER_FOCUSABLE_API = 28;

export function screenReaderElementProps(): {
  accessible: boolean;
  screenReaderFocusable?: boolean;
  collapsable?: boolean;
} {
  return isAndroid() && Number(Platform.Version) >= SCREEN_READER_FOCUSABLE_API
    ? {accessible: false, screenReaderFocusable: true, collapsable: false}
    : {accessible: true};
}
