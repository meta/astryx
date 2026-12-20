// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * A screen reader's stop that keyboard focus skips: words or a control a screen reader reads or adjusts but nobody sees
 * (VisuallyHidden's words, a hidden surface name, a 1 × 1 page control).
 *
 * iOS: `accessible` (VoiceOver's element; there is no keyboard focus on such a view). Android: `accessible` makes a View
 * or Text focusable, and keyboard focus (Tab, the arrow keys, a D-pad) visits every focusable view, so it would be an
 * invisible Tab stop; `screenReaderFocusable` instead makes it TalkBack's stop alone (API 28 and later; below that
 * TalkBack reads a Text as the unfocusable text it is). Props to spread on the host view.
 */
import {isAndroid} from '../constants';

export type ScreenReaderStopProps = {
  accessible: boolean;
  screenReaderFocusable?: boolean;
};

export function screenReaderOnlyStop(isStop: boolean): ScreenReaderStopProps {
  return isAndroid()
    ? {accessible: false, screenReaderFocusable: isStop}
    : {accessible: isStop};
}
