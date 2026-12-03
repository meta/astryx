// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useTruncation.ts
 * @input Uses React hooks, sharedResizeObserver, sharedMutationObserver
 * @output Exports useTruncation hook for detecting text overflow, and
 *   useTruncationMeasure, its internal form with Core's measure-on-interest
 *   mode
 * @position Hook; consumed by Text.tsx, Heading.tsx and Lightbox.tsx
 *
 * SYNC: When modified, update:
 * - /packages/core/src/Text/Text.doc.mjs
 */

import {useCallback, useRef, useState, type RefCallback} from 'react';
import {observeResizeAfterLayout} from '../utils/sharedResizeObserver';
import {observeContent} from '../utils/sharedMutationObserver';

export interface UseTruncationOptions {
  /**
   * Maximum number of lines before truncation.
   * 0 = no truncation, hook returns isTruncated: false
   */
  maxLines: number;

  /**
   * Pass true while the text is shown in full; the hook keeps reporting
   * whether it is cut off when clamped.
   */
  isExpanded?: boolean;
}

export interface UseTruncationReturn {
  /**
   * Ref callback to attach to the text element
   */
  ref: RefCallback<HTMLElement>;

  /**
   * Whether the text is currently truncated (overflowing)
   */
  isTruncated: boolean;

  /**
   * Full text content for tooltip display
   */
  fullText: string;
}

const AXIS_ALIGNED_EPSILON = 1e-6;

/**
 * Whether a computed `transform`, `rotate` or `scale` value keeps the box's
 * axes in place and unflipped. A value it cannot read counts as turned.
 */
function keepsAxes(property: string, value: string): boolean {
  if (value === '' || value === 'none') {
    return true;
  }
  if (property === 'rotate') {
    return Number.parseFloat(value) === 0 && !/[xyz]/.test(value);
  }
  if (property === 'scale') {
    return value.split(/\s+/).every(part => Number.parseFloat(part) > 0);
  }
  const match = /^matrix(3d)?\((.*)\)$/.exec(value);
  if (match == null) {
    return false;
  }
  const m = match[2].split(',').map(Number);
  // The terms that turn, skew, flip or tilt a box: the off-diagonal and
  // perspective terms, and a scale that is not positive.
  const [scaleX, scaleY, offAxis] =
    match[1] == null
      ? [m[0], m[3], [m[1], m[2]]]
      : [m[0], m[5], [m[1], m[2], m[3], m[4], m[6], m[7], m[8], m[9]]];
  return (
    scaleX > 0 &&
    scaleY > 0 &&
    offAxis.every(term => Math.abs(term) < AXIS_ALIGNED_EPSILON)
  );
}

/** Whether no box from the element up to the root turns, skews or flips it. */
function hasAxisAlignedFrame(element: HTMLElement): boolean {
  for (
    let node: Element | null = element;
    node != null;
    node = node.parentElement
  ) {
    const style = getComputedStyle(node);
    for (const property of ['transform', 'rotate', 'scale']) {
      if (!keepsAxes(property, style.getPropertyValue(property))) {
        return false;
      }
    }
  }
  return true;
}

/**
 * Whether an element's text overflows its line clamp. Single-line text
 * overflows horizontally. Multi-line text overflows when its content is
 * taller than the box. With -webkit-line-clamp, browsers may report the
 * clamped size as scrollHeight, so the content's size comes from a Range.
 * In a box that no ancestor turns or flips, a line counts by its vertical
 * center, so the block padding of an inline child (a padded link) that
 * makes the content taller is not overflow.
 */
function measureTruncation(element: HTMLElement, maxLines: number): boolean {
  if (maxLines === 1) {
    return element.scrollWidth > element.offsetWidth;
  }
  try {
    const range = document.createRange();
    range.selectNodeContents(element);
    const rects = range.getClientRects();
    const contentBox = range.getBoundingClientRect();
    range.detach();
    if (rects.length > 0) {
      if (contentBox.height <= element.offsetHeight) {
        return false;
      }
      // The rects are in viewport pixels and the client sizes in layout
      // pixels. In an axis-aligned box the ratio of the two heights maps one
      // to the other.
      const box = element.getBoundingClientRect();
      const scaleY = box.height / element.offsetHeight;
      const paddingBottom =
        Number.parseFloat(getComputedStyle(element).paddingBottom) || 0;
      const contentBottom =
        box.top +
        (element.clientTop + element.clientHeight - paddingBottom) * scaleY;
      for (const rect of rects) {
        if (rect.height > 0 && rect.top + rect.height / 2 > contentBottom) {
          return true;
        }
      }
      // No line lies below the clamp. That holds only in a box whose lines
      // run along its axes; in a turned or flipped box the content height
      // decides.
      return !hasAxisAlignedFrame(element);
    }
  } catch {
    // Fallback to scrollHeight (e.g. jsdom in tests)
  }
  return element.scrollHeight > element.offsetHeight;
}

/**
 * Hook for detecting text overflow/truncation.
 *
 * Uses a shared ResizeObserver singleton (via observeResize) for size
 * changes and a shared MutationObserver singleton (via observeContent) for
 * content changes, so even hundreds of table cells create one observer of
 * each kind. Observing content matters because an element whose text changes
 * without resizing (a fixed-width status line) must still be re-measured for
 * the tooltip text and the truncated state to follow the current content.
 *
 * - Single-line: compares scrollWidth > offsetWidth
 * - Multi-line: reads the content's size with a Range, bypassing
 *   -webkit-line-clamp's clamped scrollHeight. In a box no ancestor turns
 *   or flips, a line whose vertical center lies below the clamp counts, so
 *   the block padding of an inline child does not
 *
 * @example
 * ```
 * const truncation = useTruncation({ maxLines: 2 });
 *
 * <div ref={truncation.ref} style={{ WebkitLineClamp: 2 }}>
 *   {text}
 * </div>
 *
 * {truncation.isTruncated && <Tooltip>{truncation.fullText}</Tooltip>}
 * ```
 */
export function useTruncation(
  options: UseTruncationOptions,
): UseTruncationReturn {
  const {ref, isTruncated, fullText} = useTruncationMeasure(options);
  return {ref, isTruncated, fullText};
}

/** @internal */
export interface TruncationMeasureOptions extends UseTruncationOptions {
  /**
   * Measures at each hover, tap or focus (`measure`), not at mount, for
   * text that mounts many times at once, such as a Table's default cells.
   * After the first measurement, a content change measures again.
   */
  measuresOnInterest?: boolean;
}

/** @internal */
export interface TruncationMeasureReturn extends UseTruncationReturn {
  /** With `measuresOnInterest`: measures now and returns the answer. */
  measure: (() => boolean) | undefined;
}

/**
 * useTruncation with Core's internal modes. Text calls this; the public hook
 * calls it without them.
 * @internal
 */
export function useTruncationMeasure(
  options: TruncationMeasureOptions,
): TruncationMeasureReturn {
  const {maxLines, isExpanded = false, measuresOnInterest = false} = options;
  const [isTruncated, setTruncatedState] = useState(false);
  const [fullText, setFullTextState] = useState('');
  // The values last set as state. A measurement that finds the same values
  // sets nothing, so a list that mounts many texts dispatches no updates
  // that would change nothing.
  const shownRef = useRef({isTruncated: false, fullText: ''});
  const setIsTruncated = useCallback((value: boolean) => {
    if (shownRef.current.isTruncated !== value) {
      shownRef.current.isTruncated = value;
      setTruncatedState(value);
    }
  }, []);
  const setFullText = useCallback((value: string) => {
    if (shownRef.current.fullText !== value) {
      shownRef.current.fullText = value;
      setFullTextState(value);
    }
  }, []);
  const elementRef = useRef<HTMLElement | null>(null);
  const unobserveRef = useRef<(() => void) | null>(null);
  const unobserveContentRef = useRef<(() => void) | null>(null);
  // The last measured answer, which the text keeps while it is expanded.
  const answerRef = useRef({isTruncated: false, fullText: ''});
  // The text an expanded element kept its answer for when it went.
  const keptForRef = useRef<HTMLElement | null>(null);

  const checkTruncation = useCallback(
    (element: HTMLElement) => {
      if (maxLines === 0) {
        setIsTruncated(false);
        return;
      }

      // Capture full text content
      answerRef.current.fullText = element.textContent ?? '';
      setFullText(answerRef.current.fullText);

      answerRef.current.isTruncated = measureTruncation(element, maxLines);
      setIsTruncated(answerRef.current.isTruncated);
    },
    [maxLines, setIsTruncated, setFullText],
  );

  const ref: RefCallback<HTMLElement> = useCallback(
    (element: HTMLElement | null) => {
      // Cleanup previous observation. Unsubscribing by callback rather than
      // by element leaves any other observer of the same node untouched.
      unobserveRef.current?.();
      unobserveRef.current = null;
      unobserveContentRef.current?.();
      unobserveContentRef.current = null;

      const previous = elementRef.current;
      elementRef.current = element;

      // Shown in full, the text keeps the answer it had when clamped.
      if (isExpanded) {
        if (element != null) {
          setIsTruncated(answerRef.current.isTruncated);
          setFullText(answerRef.current.fullText);
        } else {
          keptForRef.current = previous;
        }
        return;
      }

      // A kept answer is about the text it measured. Other text starts from
      // none, as it does after its old element goes.
      const keptFor = keptForRef.current;
      keptForRef.current = null;
      if (keptFor != null && element !== keptFor) {
        answerRef.current = {isTruncated: false, fullText: ''};
        setIsTruncated(false);
        setFullText('');
      }

      // Text that measures on interest waits for its first hover, tap or
      // focus: it measures and observes nothing at mount.
      if (element && maxLines > 0 && measuresOnInterest) {
        return;
      }

      if (element && maxLines > 0) {
        // Observe via the shared singleton, if available. The observer's
        // first notification measures a new element. The browser sends it
        // after its own layout, so mounting text forces no layout pass. The
        // truncated state only decides whether to compose the tooltip, so
        // nothing paints differently.
        const unobserve = observeResizeAfterLayout(element, () => {
          checkTruncation(element);
        });
        if (unobserve == null) {
          checkTruncation(element);
        }
        unobserveRef.current = unobserve;
        // New text in a box that keeps its size fires no resize, so the
        // captured text and truncated state would otherwise stay stale.
        unobserveContentRef.current = observeContent(element, () => {
          checkTruncation(element);
        });
      } else {
        setIsTruncated(false);
        setFullText('');
      }
    },
    [
      maxLines,
      isExpanded,
      measuresOnInterest,
      checkTruncation,
      setIsTruncated,
      setFullText,
    ],
  );

  // Measures the attached text at a hover, tap or focus. The first call also
  // follows content changes from then on, so an open tooltip follows the text.
  const measureNow = useCallback((): boolean => {
    const element = elementRef.current;
    if (element == null || maxLines === 0) {
      return false;
    }
    checkTruncation(element);
    unobserveContentRef.current ??= observeContent(element, () => {
      checkTruncation(element);
    });
    return answerRef.current.isTruncated;
  }, [maxLines, checkTruncation]);

  return {
    ref,
    isTruncated,
    fullText,
    measure: measuresOnInterest ? measureNow : undefined,
  };
}
