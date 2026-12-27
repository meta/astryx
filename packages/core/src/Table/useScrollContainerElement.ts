// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useScrollContainerElement.ts
 * @input A `scrollContainer` ref, the Table's `<table>`, and a callback
 * @output useScrollContainerElement: reads the ref's element after each
 *   commit and reports whether it scrolls the Table's rows
 * @position Table's one hook for a `scrollContainer` ref; only a Table given
 *   a ref calls it
 */

import {useEffect, type RefObject} from 'react';
import {warnOnce} from '../utils/devWarning';

// Bundlers replace this value at build time. The declaration lets a product
// without Node's types type-check this file.
declare const process: {readonly env: {readonly NODE_ENV?: string}};

/**
 * Reads `container`'s element after each commit and reports `'page'` while it
 * holds an element around the Table that scrolls on the block axis, or none.
 * That element is the document's scrolling element, a ScrollableArea viewport
 * that scrolls on the block axis (it says so from its first render, before it
 * measures itself and while it still clips), or a scroll container on the
 * block axis. A box that does not scroll, such as a plain wrapper or a Card,
 * counts as none: the header would stick to a scroller outside it.
 */
export function useScrollContainerElement(
  container: RefObject<HTMLElement | null>,
  tableRef: RefObject<HTMLTableElement | null>,
  onRead: (mode: 'page' | undefined) => void,
): void {
  // Effect: synchronizes the Table with the caller's scroll element. Not a callback, ref callback or CSS because the ref is the caller's, so no callback of the Table runs when it attaches; an ancestor attaches it after the Table's own layout effects; and whether it holds the Table and can scroll its rows is known only after the commit.
  useEffect(() => {
    const table = tableRef.current;
    const element = container.current;
    const holds = Boolean(element && table && element.contains(table));
    if (process.env.NODE_ENV !== 'production' && element && !holds) {
      warnOnce(
        'table-scroll-container-outside',
        'Table',
        'scrollContainer holds an element that does not contain the Table, so the Table scrolls as without it. Pass a ref to an element around the Table.',
      );
    }
    const axis = element?.getAttribute('data-scroll-axis');
    onRead(
      holds &&
        element &&
        (element === element.ownerDocument.scrollingElement ||
          (axis != null
            ? axis !== 'inline'
            : !/visible|clip/.test(getComputedStyle(element).overflowY)))
        ? 'page'
        : undefined,
    );
  });
}
