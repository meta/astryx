// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/chromeScrollReveal.ts
 * @input a chrome scroll source (platform/chromeScroll) and the reveal scroller it builds on its recorded scroll view
 * @output `ChromeScrollReveal`, `setChromeScrollReveal`, `chromeScrollReveal`: the reveal type, its registration, and the reveal of a source, or null;
 *   `ChromeScrollContext`: the provided chrome scroll source (platform/chromeScroll provides it; a modal surface clears it)
 * @position A screen whose scroll view takes `useScreenScrollProps` has no RevealScrollerProvider (ScreenScroll's).
 *   Its chrome scroll source records the scroll view, so a surface that must keep its trigger in view (Popover's
 *   sheet) scrolls through the source instead.
 */
import React from 'react';
import type {ChromeScroll} from '../platform/chromeScroll';
import type {Rect} from '../platform/keyboardReveal';

/** The chrome scroll source provided to a screen's content, or null. */
export const ChromeScrollContext = React.createContext<ChromeScroll | null>(
  null,
);
ChromeScrollContext.displayName = 'AstryxChromeScrollContext';

/**
 * Scrolls the source's scroll view so `rect` (window coordinates) and `below` dp under it sit inside the view's frame.
 * `animated` false jumps (Reduce Motion). Resolves true once a scroll settled.
 */
export type ChromeScrollReveal = (
  rect: Rect,
  below: number,
  animated: boolean,
) => Promise<boolean>;

const reveals = new WeakMap<object, ChromeScrollReveal>();

/** Registers `source`'s reveal (createChromeScroll). */
export function setChromeScrollReveal(
  source: object,
  reveal: ChromeScrollReveal,
): void {
  reveals.set(source, reveal);
}

/** The reveal of `source`, or null (no source, or one not made by createChromeScroll). */
export function chromeScrollReveal(
  source: object | null,
): ChromeScrollReveal | null {
  return source === null ? null : (reveals.get(source) ?? null);
}
