// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file observeMainOverflow.ts
 * @input A scroll container that holds its content as direct children with
 *   no wrapper: AppShell's main region under `height="fill"`, or a scrolling
 *   LayoutContent, LayoutPanel or StackItem
 * @output observeMainOverflow(main, onChange, readsTabStops): reports whether
 *   main's content overflows it on either axis, and when asked whether that
 *   content holds a Tab stop, once the browser first lays it out and on
 *   every change, and returns the function that stops observing
 * @position Internal and never exported. AppShell makes main a
 *   keyboard stop only while it overflows. useScrollRegionProps names a
 *   scrolling region only while it overflows. Main has no inner content
 *   box, so its content grows inside it without resizing it: its direct
 *   children's sizes are watched instead.
 *
 * SYNC: When modified, update:
 * - /packages/core/src/AppShell/AppShell.tsx
 * - /packages/core/src/AppShell/observeMainOverflow.test.ts
 * - /packages/core/src/hooks/useScrollRegionProps.ts
 */

import {
  getLogicalAxisMapping,
  measureLogicalScrollAxis,
} from '../hooks/scrollGeometry';
import {observeMutations} from '../utils/sharedMutationObserver';
import {FOCUSABLE_SELECTOR} from '../hooks/focusableSelector';
import {
  observeResizeAfterLayout,
  splitFirstResizeDelivery,
} from '../utils/sharedResizeObserver';

/**
 * Main's content: layout attributes, text and children, all the way down.
 * One shared observer serves every registration with these options.
 */
const CONTENT_MUTATIONS: MutationObserverInit = {
  attributes: true,
  attributeFilter: ['class', 'dir', 'hidden', 'style'],
  characterData: true,
  childList: true,
  subtree: true,
};

/**
 * Calls `onChange` with whether `main`'s content overflows it on either axis:
 * once with the first measurement, then whenever the answer changes. Signals
 * coalesce into one measurement. A hidden, disconnected or zero-size main is
 * unknown rather than fitting: the last answer stands until a later signal
 * measures it.
 *
 * Main attaches in React's commit, where a read forces a style and layout
 * pass before the browser's own. So the first measurement waits for the
 * first resize notification, which comes after the browser lays main or a
 * child out. Where no ResizeObserver exists, main is measured at once. A
 * later measurement runs in a task after the browser paints. A read in a
 * frame callback lays out the frame's changes before the browser does.
 */
export function observeMainOverflow(
  main: HTMLElement,
  onChange: (overflows: boolean, holdsTabStop?: boolean) => void,
  readsTabStops = false,
): () => void {
  let isActive = true;
  let frame: number | null = null;
  let task: ReturnType<typeof setTimeout> | null = null;
  let overflows: boolean | null = null;
  let holdsTabStop = false;
  // Before the first notification, a signal reads nothing: the layout that
  // the notification follows includes the change.
  let isLaidOut = false;

  const measure = () => {
    task = null;
    // This read also answers a signal whose frame callback has not run yet.
    if (frame != null) {
      window.cancelAnimationFrame(frame);
      frame = null;
    }
    if (!isActive) {
      return;
    }
    const computedStyle = getComputedStyle(main);
    const mapping = getLogicalAxisMapping(
      computedStyle.writingMode,
      computedStyle.direction,
    );
    const inline = measureLogicalScrollAxis(main, 'inline', mapping);
    const block = measureLogicalScrollAxis(main, 'block', mapping);
    if (inline == null || block == null) {
      return;
    }
    const next = inline.isScrollable || block.isScrollable;
    // The same content mutations that change the overflow add and remove
    // links and controls, so the content's Tab stops are read here too.
    const nextHoldsTabStop =
      readsTabStops &&
      [...main.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)].some(
        element =>
          element.tabIndex >= 0 && element.closest('[hidden], [inert]') == null,
      );
    if (next !== overflows || nextHoldsTabStop !== holdsTabStop) {
      overflows = next;
      holdsTabStop = nextHoldsTabStop;
      if (readsTabStops) {
        onChange(next, nextHoldsTabStop);
      } else {
        onChange(next);
      }
    }
  };

  // A task posted during the frame's rendering steps, such as a resize
  // notification, runs after that frame paints.
  const measureAfterPaint = () => {
    if (isActive && isLaidOut && task == null) {
      task = setTimeout(measure, 0);
    }
  };
  // Any other signal comes before the frame that lays its change out. Its
  // frame callback posts the measurement, so it runs after that frame paints.
  const scheduleMeasure = () => {
    if (isActive && isLaidOut && frame == null && task == null) {
      frame = window.requestAnimationFrame(() => {
        frame = null;
        measureAfterPaint();
      });
    }
  };

  // The first notification measures at once: the browser has just laid out,
  // so the read forces no pass.
  const onResize = splitFirstResizeDelivery(() => {
    isLaidOut = true;
    measure();
  }, measureAfterPaint);

  // Main keeps its size while its content grows; its children do not. Each
  // direct child's size is watched, following the children as they change.
  // A child that another observer already watches sends no first
  // notification; main's own registration covers that.
  const childObservers = new Map<Element, () => void>();
  const syncChildObservers = () => {
    const children = new Set(Array.from(main.children));
    for (const [child, stop] of childObservers) {
      if (!children.has(child)) {
        stop();
        childObservers.delete(child);
      }
    }
    for (const child of children) {
      if (!childObservers.has(child)) {
        const stop = observeResizeAfterLayout(child, entry => {
          if (entry != null) {
            onResize();
          }
        });
        childObservers.set(child, stop ?? (() => {}));
      }
    }
  };
  const onContentChange = () => {
    syncChildObservers();
    scheduleMeasure();
  };

  syncChildObservers();
  const stopObservingMain = observeResizeAfterLayout(main, onResize);
  if (stopObservingMain == null) {
    onResize();
  }
  const stopObservingContent = observeMutations(
    main,
    CONTENT_MUTATIONS,
    onContentChange,
  );
  window.addEventListener('resize', scheduleMeasure);
  window.visualViewport?.addEventListener('resize', scheduleMeasure);
  main.addEventListener('load', scheduleMeasure, true);
  main.addEventListener('transitionend', scheduleMeasure);
  main.addEventListener('animationend', scheduleMeasure);
  // A font that loads after layout changes the content's size, and the event
  // reports it. Chromium updates style and layout when a script reads
  // `fonts.ready`, so the observer does not read it.
  const fonts = document.fonts;
  fonts?.addEventListener?.('loadingdone', scheduleMeasure);

  return () => {
    isActive = false;
    if (frame != null) {
      window.cancelAnimationFrame(frame);
      frame = null;
    }
    if (task != null) {
      clearTimeout(task);
      task = null;
    }
    stopObservingMain?.();
    stopObservingContent();
    for (const stop of childObservers.values()) {
      stop();
    }
    childObservers.clear();
    window.removeEventListener('resize', scheduleMeasure);
    window.visualViewport?.removeEventListener('resize', scheduleMeasure);
    main.removeEventListener('load', scheduleMeasure, true);
    main.removeEventListener('transitionend', scheduleMeasure);
    main.removeEventListener('animationend', scheduleMeasure);
    fonts?.removeEventListener?.('loadingdone', scheduleMeasure);
  };
}
