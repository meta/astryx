// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChatMessageList's pure position rules (internal; the list and its tests read them, never the root barrel): whether a
 * scroll event is at the content's end, and what a change of the rows means for the list's position.
 */
import type {NativeScrollEvent} from 'react-native';
import {CHAT_LIST_LATEST_THRESHOLD} from '../ChatMessageList.styles';

/** Whether a scroll event's offset is within the threshold of the content's end (the "at the latest" rule). */
export function isAtEnd(
  event: NativeScrollEvent,
  threshold: number = CHAT_LIST_LATEST_THRESHOLD,
): boolean {
  const {contentOffset, contentSize, layoutMeasurement, contentInset} = event;
  // A bottom content inset (the native keyboard dock's, moving the list's content with the keyboard) is scrollable
  // room past the content: the end is that much further down.
  const insetBottom = contentInset?.bottom ?? 0;
  return (
    contentSize.height +
      insetBottom -
      (contentOffset.y + layoutMeasurement.height) <=
    threshold
  );
}

/**
 * What a change of the rows means for the list's position: `append` (new rows at the end: follow when at the latest,
 * else light the button), `prepend` (older rows above the first one: the visible row keeps its place), `same` (the same
 * rows, maybe one of them changed: a streaming step), or `replaced` (another thread: start again at the end).
 */
export function classifyRows(
  previous: readonly string[],
  next: readonly string[],
): 'append' | 'prepend' | 'same' | 'replaced' {
  if (previous.length === 0) {
    return next.length === 0 ? 'same' : 'replaced';
  }
  if (next.length === 0) {
    return 'replaced';
  }
  const oldFirst = previous[0]!;
  const oldLast = previous[previous.length - 1]!;
  const newLast = next[next.length - 1]!;
  if (next[0] === oldFirst) {
    if (next.length === previous.length) {
      return 'same';
    }
    return next.length > previous.length &&
      next[previous.length - 1] === oldLast
      ? 'append'
      : 'replaced';
  }
  // The old first row is further down: rows were put above it.
  const at = next.indexOf(oldFirst);
  if (at > 0 && next.length - at >= previous.length && newLast === oldLast) {
    return 'prepend';
  }
  return 'replaced';
}
