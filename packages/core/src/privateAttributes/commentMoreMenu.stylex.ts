// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file privateAttributes/commentMoreMenu.stylex.ts
 * @input The wrapper of a comment's more menu
 * @output commentMoreMenuProps, which marks the wrapper, and the readers that
 *   find its trigger button
 * @position Owner module of the private comment-more-menu attribute: the only
 *   file that writes its name. CommentActions marks the wrapper; the Comments
 *   family moves focus to its trigger after an action. No package entry
 *   exports it.
 */

/** Spread on the wrapper of a comment's more menu. */
export const commentMoreMenuProps = {
  'data-astryx-comment-more-menu': '',
} as const;

/** The trigger button of the more menu inside `root`, or null. */
export function commentMoreMenuTrigger(
  root: ParentNode | null,
): HTMLElement | null {
  return (
    root?.querySelector<HTMLElement>(
      '[data-astryx-comment-more-menu] button',
    ) ?? null
  );
}

/** The trigger button when `element` is a more menu's wrapper, else null. */
export function moreMenuTriggerOf(element: Element): HTMLElement | null {
  return element.matches('[data-astryx-comment-more-menu]')
    ? element.querySelector<HTMLElement>('button')
    : null;
}
