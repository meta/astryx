// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/chromeScrollReveal.ts
 * @input a chrome scroll source (platform/chromeScroll) and the reveal scroller it builds on its recorded scroll view
 * @output `setChromeScrollReveal`, `chromeScrollReveal`: the reveal scroller of a source, or null
 * @position A screen whose scroll view takes `useScreenScrollProps` has no RevealScrollerProvider (ScreenScroll's).
 *   Its chrome scroll source records the scroll view, so a surface that must keep its trigger in view (Popover's
 *   sheet) scrolls through the source instead.
 */
import type {RevealScroller} from '../platform/keyboardReveal';

const reveals = new WeakMap<object, RevealScroller>();

/** Registers `source`'s reveal scroller (createChromeScroll). */
export function setChromeScrollReveal(
  source: object,
  scroller: RevealScroller,
): void {
  reveals.set(source, scroller);
}

/** The reveal scroller of `source`, or null (no source, or one not made by createChromeScroll). */
export function chromeScrollReveal(
  source: object | null,
): RevealScroller | null {
  return source === null ? null : (reveals.get(source) ?? null);
}
