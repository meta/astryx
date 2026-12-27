// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * A root screen's title display at accessibility text sizes. On iOS the system bar's large title is one line in UIKit's
 * own large face, so at the largest sizes it cuts a long one-word title ("Notifica…", "Marketp…"); the inline title in
 * the bar shows the word whole. So on iOS at accessibility text sizes a screen asks its stack for the inline title. At the
 * regular sizes the large title stays, and on Android too: the drawn large title wraps and shows the word whole.
 */
import {Platform} from 'react-native';
import {useStackAtLargeText} from '@astryxdesign/react-native';
import {INLINE_TITLE, LARGE_TITLE} from '../../nav';
import type {StackOptions} from '../../nav';

export type TitleDisplayMode = 'large' | 'inline';

/** How the title shows (pure; exported for tests): the large title, except on iOS at accessibility text sizes. */
export function largeTextTitleDisplayMode(
  os: typeof Platform.OS,
  isLargeText: boolean,
): TitleDisplayMode {
  return os === 'ios' && isLargeText ? 'inline' : 'large';
}

/**
 * The stack options for a display mode, without a title (the screen's own stays). The system bar reads the large title
 * from the stack's options, so a screen sets these on its stack (with its other options, or through `setOptions`).
 */
export function titleDisplayOptions(mode: TitleDisplayMode): StackOptions {
  return mode === 'inline' ? INLINE_TITLE : LARGE_TITLE;
}

/** This platform's title display at the current text size. */
export function useLargeTextTitleDisplayMode(): TitleDisplayMode {
  return largeTextTitleDisplayMode(Platform.OS, useStackAtLargeText());
}
