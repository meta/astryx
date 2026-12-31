// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/revealAbove.ts
 * @input a scroll owner (the RevealScroller of platform/keyboardReveal, or a chrome scroll source of
 *   platform/chromeScroll) and the reveal-above it registers
 * @output `RevealAbove`, `setRevealAbove`, `revealAboveOf`: scroll a window rect above a window line and give back the
 *   scroll it made
 * @position A surface that covers the bottom of the page (the date fields' bottom sheet, internal/sheetReveal) knows
 *   its own top. It asks the page's scroll owner to move the field above that line, and to scroll back on close.
 *   The registration stays internal: the public RevealScroller is unchanged.
 */
import type {Rect} from '../platform/keyboardReveal';

/** The view a reveal is for: it scrolls only when this view measures against the scroll view (React Native's `measureLayout`). */
export interface RevealTarget {
  measureLayout(
    relativeToNativeNode: unknown,
    onSuccess: (x: number, y: number, width: number, height: number) => void,
    onFail?: () => void,
  ): void;
}

/**
 * Scrolls so `rect` (window coordinates) ends a margin above `line` (a window y), never moving the rect's top past the
 * visible top. Resolves the scroll back to where it was, or null when nothing scrolled (the rect already clears the
 * line, no room, or the target is outside the scroll view). `animated` false jumps (Reduce Motion).
 */
export type RevealAbove = (
  rect: Rect,
  line: number,
  animated: boolean,
  target?: RevealTarget,
) => Promise<(() => void) | null>;

const owners = new WeakMap<object, RevealAbove>();

/** Registers `owner`'s reveal-above (useRevealScroller, createChromeScroll). */
export function setRevealAbove(owner: object, reveal: RevealAbove): void {
  owners.set(owner, reveal);
}

/** The reveal-above of `owner`, or null (no owner, or one the library did not make). */
export function revealAboveOf(owner: object | null): RevealAbove | null {
  return owner === null ? null : (owners.get(owner) ?? null);
}
