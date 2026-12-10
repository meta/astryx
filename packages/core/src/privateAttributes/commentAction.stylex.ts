// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file privateAttributes/commentAction.stylex.ts
 * @input One of a comment's header action buttons and its action
 * @output commentActionProps, which marks the button with its action, and
 *   visibleCommentAction, which finds the copy of it that can take focus
 * @position Owner module of the private comment-action attribute: the only
 *   file that writes its name. CommentActions marks each header button; the
 *   Comments family reads the marks to move focus after an action. No package
 *   entry exports it.
 */

import {isInMeasureCopy} from './measureCopy.stylex';

const COMMENT_ACTION = 'data-astryx-comment-action';

/** Spread on a comment's header action button: marks it with its action. */
export function commentActionProps(
  action: string,
): Readonly<Record<string, string>> {
  return {[COMMENT_ACTION]: action};
}

/**
 * The button for `action` inside `root` that shows. OverflowList renders a
 * hidden copy of each item to measure it, and only the shown copy can take
 * focus.
 */
export function visibleCommentAction(
  root: ParentNode | null,
  action: string,
): HTMLElement | null {
  if (root == null) {
    return null;
  }
  return (
    Array.from(
      root.querySelectorAll<HTMLElement>(`[${COMMENT_ACTION}="${action}"]`),
    ).find(button => !isInMeasureCopy(button)) ?? null
  );
}
