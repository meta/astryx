// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The bottom room a scroll view's content pads on Android (internal; not exported from any entry): the router's screens
 * provide it (navigation/core/insets), and the screen scroll helpers (navigation/chrome/screen) and ListGroupedPage read
 * it, so both pad by one rule.
 */
import React, {createContext, useContext} from 'react';
import {useChromeInsets, useInsets} from '../insets';

/** null: no screen above (useScrollContentBottomInset() then reads the window's bottom inset and the app's chrome). */
const ScrollContentBottomContext = createContext<number | null>(null);
ScrollContentBottomContext.displayName = 'ScrollContentBottomContext';

/**
 * For the router's screens: the bottom room their scroll content pads on Android (useScrollContentBottomInset). `null`
 * (a modal window's content, which covers the screen's bars) reads the window's insets and chrome again.
 */
export function ScrollContentBottomProvider({
  value,
  children,
}: {
  value: number | null;
  children: React.ReactNode;
}): React.JSX.Element {
  return React.createElement(
    ScrollContentBottomContext.Provider,
    {value},
    children,
  );
}

/**
 * The bottom room a scroll view's content pads on Android, where no automatic adjustment clears the bottom edge and the
 * app runs edge to edge. One rule for the screen scroll helpers and ListGroupedPage. Inside a screen: the screen's bottom
 * inset less the chrome laid out in flow below the scroll view (a keyboard accessory), and the window's inset only where
 * the screen's frame reaches it and no in-flow chrome rests on it; a drawn bar over the bottom edge counts whole. So a
 * sheet that stops short of the bottom pads nothing, and a scroll view above a composer pads nothing. Outside a screen:
 * the window's bottom inset plus the app's chrome over that edge (InsetsProvider `chrome`).
 */
export function useScrollContentBottomInset(): number {
  const screen = useContext(ScrollContentBottomContext);
  const window = useInsets();
  const chrome = useChromeInsets();
  return screen ?? Math.max(0, window.bottom) + Math.max(0, chrome.bottom);
}
