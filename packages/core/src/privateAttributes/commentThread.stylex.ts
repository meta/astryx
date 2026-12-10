// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file privateAttributes/commentThread.stylex.ts
 * @input A comment thread's surface and its thread id
 * @output commentThreadProps, which marks the surface with its thread, and the
 *   readers that find a thread's surface, its id, and the threads in a region
 * @position Owner module of the private comment-thread attribute: the only
 *   file that writes its name. CommentThread marks its surface; the Comments
 *   family reads the marks to move focus after a delete. No package entry
 *   exports it.
 */

const COMMENT_THREAD = 'data-astryx-comment-thread';

/** Spread on a thread's surface: marks it with its thread's id. */
export function commentThreadProps(
  threadId: string,
): Readonly<Record<string, string>> {
  return {[COMMENT_THREAD]: threadId};
}

/** The surface of the thread that holds `element`, or null. */
export function commentThreadOf(element: Element | null): HTMLElement | null {
  return element?.closest<HTMLElement>(`[${COMMENT_THREAD}]`) ?? null;
}

/** The thread id a surface carries, or null. */
export function commentThreadIdOf(surface: Element): string | null {
  return surface.getAttribute(COMMENT_THREAD);
}

/** The thread surfaces inside `root`, in document order. */
export function commentThreadsIn(root: ParentNode): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(`[${COMMENT_THREAD}]`));
}
