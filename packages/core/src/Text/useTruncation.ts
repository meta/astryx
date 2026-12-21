// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useTruncation.ts
 * @input Uses React hooks, sharedResizeObserver, sharedMutationObserver,
 *   flatTree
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
import {parentAcrossShadow} from '../utils/flatTree';

export interface UseTruncationOptions {
  /** Maximum number of lines before truncation; 0 turns it off. */
  maxLines: number;

  /**
   * Pass true while the text is shown in full; the hook keeps reporting
   * whether it is cut off when clamped.
   */
  isExpanded?: boolean;
}

export interface UseTruncationReturn {
  /** Ref callback to attach to the text element */
  ref: RefCallback<HTMLElement>;

  /** Whether the text is currently truncated (overflowing) */
  isTruncated: boolean;

  /** Full text content for tooltip display */
  fullText: string;
}

/**
 * Whether the walk finds no box that turns, skews, flips or tilts the element
 * through its `transform`, `rotate` or `scale`. A `rotate`, a `matrix3d()` or
 * any unread value counts as a turn. The walk follows the flat tree. It does
 * not read `translate` or `offset-path`, and it cannot see inside a closed
 * shadow root.
 */
function hasAxisAlignedFrame(element: HTMLElement): boolean {
  let node: Node | null = element;
  for (; node?.nodeType === 1; node = parentAcrossShadow(node)) {
    const {rotate, scale, transform} = getComputedStyle(node as Element);
    // A computed 2D transform without a turn, skew or flip reads
    // `matrix(a, 0, 0, d, …)` with a and d positive.
    if (
      (rotate && rotate !== 'none') ||
      scale?.includes('-') ||
      (transform &&
        transform !== 'none' &&
        !/^matrix\([^-,][^,]*, -?0, -?0, [^-]/.test(transform))
    ) {
      return false;
    }
  }
  return true;
}

/**
 * Whether an element's text overflows its line clamp. Multi-line content
 * taller than the box overflows; a Range gives its size, since a line clamp
 * can clamp scrollHeight. In an axis-aligned frame a line counts by its
 * vertical center, so padding that is even above and below an inline child,
 * or differs by less than a line, is not overflow.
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
    if (rects.length > 0) {
      const height = element.offsetHeight;
      const width = element.offsetWidth;
      if (contentBox.height <= height) {
        return false;
      }
      // A box with no height clips every line.
      if (height === 0) {
        return true;
      }
      // The height ratio maps layout pixels to the rects' viewport pixels.
      const box = element.getBoundingClientRect();
      const scaleY = box.height / height;
      const paddingBottom =
        parseFloat(getComputedStyle(element).paddingBottom) || 0;
      const contentBottom =
        box.top +
        (element.clientTop + element.clientHeight - paddingBottom) * scaleY;
      for (const rect of rects) {
        if (rect.height > 0 && rect.top + rect.height / 2 > contentBottom) {
          return true;
        }
      }
      // In a turned or flipped frame the line rects do not follow the lines,
      // so the content height decides. Two signs show a turn the style walk
      // cannot reach: lines that run upward, or axes that cannot share one
      // scale. Offset sizes round to whole pixels, so each axis's scale is a
      // range: its size over its offset plus or minus half a pixel.
      return (
        box.width * (height - 0.5) > box.height * (width + 0.5) ||
        box.height * (width - 0.5) > box.width * (height + 0.5) ||
        rects[0].top > rects[rects.length - 1].top ||
        !hasAxisAlignedFrame(element)
      );
    }
  } catch {
    // Fallback to scrollHeight (e.g. jsdom in tests)
  }
  return element.scrollHeight > element.offsetHeight;
}

/**
 * Hook for detecting text overflow/truncation.
 *
 * One shared ResizeObserver and one shared MutationObserver serve every
 * instance. Content changes re-measure too, so a fixed-width line whose text
 * changes keeps a current tooltip and truncated state.
 *
 * - Single-line: compares scrollWidth > offsetWidth
 * - Multi-line: a Range's height against the box, then the lines'
 *   vertical centers (the Text record lists the limits)
 *
 * @example
 * ```
 * const truncation = useTruncation({ maxLines: 2 });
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
  /**
   * Called after each measurement with the measured element and its answer.
   * Keep it stable: a new function observes the element again.
   */
  onMeasure?: (element: HTMLElement, isTruncated: boolean) => void;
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
  const {
    maxLines,
    isExpanded = false,
    measuresOnInterest = false,
    onMeasure,
  } = options;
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
      onMeasure?.(element, answerRef.current.isTruncated);
    },
    [maxLines, setIsTruncated, setFullText, onMeasure],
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
