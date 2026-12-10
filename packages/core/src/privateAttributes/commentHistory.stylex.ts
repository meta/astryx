// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file privateAttributes/commentHistory.stylex.ts
 * @input The Edited control that opens a comment's edit history
 * @output commentHistoryProps, which marks the control, and
 *   commentHistoryControl, which finds it
 * @position Owner module of the private comment-history attribute: the only
 *   file that writes its name. The Comments family marks the control and
 *   returns focus to it when the history closes. No package entry exports
 *   it.
 */

/** Spread on the control that opens a comment's edit history. */
export const commentHistoryProps = {'data-astryx-comment-history': ''} as const;

/** The control inside `root` that opens the edit history, or null. */
export function commentHistoryControl(
  root: ParentNode | null,
): HTMLElement | null {
  return (
    root?.querySelector<HTMLElement>('[data-astryx-comment-history]') ?? null
  );
}
