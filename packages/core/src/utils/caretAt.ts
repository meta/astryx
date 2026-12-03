// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file caretAt.ts
 * @input A document, a client point and the shadow roots to look into
 * @output caretAt: the caret position the engine puts at that point
 * @position An internal utility. The keyboard height reads it apart from the
 *   selection lock, so a page that locks no selection does not load the lock.
 */

/** The caret position the engine puts at a point, by either query. */
export function caretAt(
  doc: Document,
  x: number,
  y: number,
  shadowRoots: ReadonlyArray<ShadowRoot>,
): {node: Node; offset: number} | null {
  const queries = doc as Document & {
    caretPositionFromPoint?: (
      x: number,
      y: number,
      options?: {shadowRoots?: ShadowRoot[]},
    ) => {offsetNode: Node; offset: number} | null;
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
  };
  if (typeof queries.caretPositionFromPoint === 'function') {
    // Without the roots, a point over shadow text answers at its host.
    const position =
      shadowRoots.length > 0
        ? queries.caretPositionFromPoint(x, y, {
            shadowRoots: [...shadowRoots],
          })
        : queries.caretPositionFromPoint(x, y);
    return position == null
      ? null
      : {node: position.offsetNode, offset: position.offset};
  }
  if (typeof queries.caretRangeFromPoint === 'function') {
    const range = queries.caretRangeFromPoint(x, y);
    return range == null
      ? null
      : {node: range.startContainer, offset: range.startOffset};
  }
  return null;
}
