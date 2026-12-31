// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/revealAbove.ts
 * @input a scroll owner (the RevealScroller of platform/keyboardReveal, or a chrome scroll source of
 *   platform/chromeScroll), the reveal-above it registers, and the room a chrome scroll source can add under its content
 * @output `RevealAbove`, `setRevealAbove`, `revealAboveOf`: scroll a window rect above a window line and give back the
 *   scroll it made; `RevealRoom`, `setRevealRoom`, `revealRoomOf`, `useRevealRoom`: temporary room under the content;
 *   `markRevealRoom`, `revealRoomIn`: which content style already carries it
 * @position A surface that covers the bottom of the page (the date fields' bottom sheet, internal/sheetReveal) knows
 *   its own top. It asks the page's scroll owner to move the field above that line, and to scroll back on close. Android's
 *   scroll view stops at the content's end, so a field near the end needs room under the content first: the screen's
 *   chrome scroll source holds that room, and the screen's content padding adds it (navigation/chrome/screen). The
 *   registrations stay internal: the public RevealScroller is unchanged.
 */
import React from 'react';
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
 * Room under the page's content while a surface covers its bottom. `ensure(shift)` adds what a scroll by `shift` dp
 * needs past the content's end (none where the platform scrolls past it) and resolves once the content has grown, or
 * after a short wait. `clear()` removes it.
 */
export interface RevealRoom {
  ensure(shift: number): Promise<void>;
  clear(): void;
  /** The room now (dp), and its changes: for the content padding that draws it. */
  get(): number;
  subscribe(listener: () => void): () => void;
}

/**
 * Scrolls so `rect` (window coordinates) ends a margin above `line` (a window y), never moving the rect's top past the
 * visible top. With `room`, it first makes the content long enough for the scroll. Resolves the scroll back to where it
 * was (and the room removed once that scroll settles), or null when nothing scrolled (the rect already clears the line,
 * no room, or the target is outside the scroll view). `animated` false jumps (Reduce Motion).
 */
export type RevealAbove = (
  rect: Rect,
  line: number,
  animated: boolean,
  target?: RevealTarget,
  room?: RevealRoom | null,
) => Promise<(() => void) | null>;

const owners = new WeakMap<object, RevealAbove>();
const rooms = new WeakMap<object, RevealRoom>();

/** Registers `owner`'s reveal-above (useRevealScroller, createChromeScroll). */
export function setRevealAbove(owner: object, reveal: RevealAbove): void {
  owners.set(owner, reveal);
}

/** The reveal-above of `owner`, or null (no owner, or one the library did not make). */
export function revealAboveOf(owner: object | null): RevealAbove | null {
  return owner === null ? null : (owners.get(owner) ?? null);
}

/** Registers a chrome scroll source's room (createChromeScroll). */
export function setRevealRoom(owner: object, room: RevealRoom): void {
  rooms.set(owner, room);
}

/** The room of `owner`, or null. */
export function revealRoomOf(owner: object | null): RevealRoom | null {
  return owner === null ? null : (rooms.get(owner) ?? null);
}

const marked = new WeakMap<object, number>();

/**
 * Marks a content style that already carries `room` dp of reveal room in its bottom padding (the screen's scroll
 * helpers). A page that compares bottom paddings (ListGroupedPage) takes the room out first and adds it back after,
 * so the room is never absorbed by a larger bottom of the page's own.
 */
export function markRevealRoom<T extends object>(style: T, room: number): T {
  if (room > 0) {
    marked.set(style, room);
  }
  return style;
}

/** The reveal room a content style (or a style array) already carries, from `markRevealRoom`; 0 when none. */
export function revealRoomIn(style: unknown): number {
  if (Array.isArray(style)) {
    return style.reduce<number>((sum, part) => sum + revealRoomIn(part), 0);
  }
  return typeof style === 'object' && style !== null
    ? (marked.get(style) ?? 0)
    : 0;
}

const noRoom = () => () => undefined;
const zero = () => 0;

/** The room `owner` adds under its content now (dp), re-rendering when it changes; 0 without a room. */
export function useRevealRoom(owner: object | null): number {
  const room = revealRoomOf(owner);
  return React.useSyncExternalStore(
    room ? room.subscribe : noRoom,
    room ? room.get : zero,
    room ? room.get : zero,
  );
}
