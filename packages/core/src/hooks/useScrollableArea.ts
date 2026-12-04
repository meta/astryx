// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useScrollableArea.ts
 * @input Logical scroll intent, focus-time keyboard delegation, caller-owned viewport/content props
 * @output Safe prop getters, native keyboard entry, and stable per-axis effective scroll state
 * @position Canonical behavior core for ScrollableArea and structure-owning adopters
 *
 * Geometry and style signals cause one full measurement per frame. A scroll
 * moves only the offset, so it reads only box geometry.
 *
 * SYNC: When modified, update:
 * - /packages/core/src/hooks/useScrollableArea.doc.mjs
 * - /packages/core/src/hooks/useScrollableArea.test.tsx
 * - /packages/core/src/hooks/index.ts
 */

import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type Ref,
  type RefAttributes,
  type RefCallback,
} from 'react';
import * as stylex from '@stylexjs/stylex';
import type {BaseProps} from '../BaseProps';
import {attachScrollKeyboardDelegation} from './scrollKeyboardDelegation';
import {useIsomorphicLayoutEffect} from './useIsomorphicLayoutEffect';
import {mergeProps} from '../utils/mergeProps';
import {mergeRefs} from '../utils/mergeRefs';
import {
  observeResizeAfterLayout,
  splitFirstResizeDelivery,
} from '../utils/sharedResizeObserver';
import {
  getLogicalAxisMapping,
  measureLogicalOverflowGeometry,
  measureLogicalScrollAxis,
  measureLogicalScrollPosition,
  type LogicalAxisMapping,
  type LogicalOverflowGeometry,
} from './scrollGeometry';
import {publishScrollGeometry} from './scrollGeometrySubscriptions';
import {
  registerScrollOwner,
  unregisterScrollOwner,
} from './scrollOwnerRegistry';

/** Logical axis or axes where native scrolling is requested. */
export type ScrollAxis = 'inline' | 'block' | 'both';
/** Whether effective axes pass scroll gestures to ancestors at an edge. */
export type ScrollOverscroll = 'allow' | 'contain';
/** Whether a fitting viewport deliberately remains a Sticky containing boundary. */
export type ScrollStickyContainment = 'whenScrollable' | 'always';

/**
 * Where keyboard scrolling is reached: caller-owned content, a named viewport,
 * or a named viewport that delegates forward Tab entry into its content.
 */
export type ScrollKeyboardAccess =
  | {owner: 'content'}
  | {owner: 'viewport'; label: string; role?: 'group' | 'region'}
  | {
      owner: 'contentOrViewport';
      label: string;
      role?: 'group' | 'region';
    };

/** Effective ownership and logical edge state for one requested axis. */
export interface ScrollAxisState {
  isScrollable: boolean;
  atStart: boolean;
  atEnd: boolean;
}

/** Per-axis effective scroll state published by the hook. */
export interface ScrollableAreaState {
  inline: ScrollAxisState;
  block: ScrollAxisState;
}

export interface UseScrollableAreaOptions {
  /** Logical axis or axes where scrolling is allowed. */
  axis: ScrollAxis;
  /** Keyboard reachability owner; a named viewport joins the tab order while effective. */
  keyboardAccess: ScrollKeyboardAccess;
  /** Edge propagation on effective axes. @default 'allow' */
  overscroll?: ScrollOverscroll;
  /** Sticky containment while fitting. @default 'whenScrollable' */
  stickyContainment?: ScrollStickyContainment;
}

export type ScrollableElementProps<E extends HTMLElement> = BaseProps<E> &
  RefAttributes<E>;

export interface UseScrollableAreaResult {
  getViewportProps<E extends HTMLElement>(
    props?: ScrollableElementProps<E>,
  ): ScrollableElementProps<E>;
  getContentProps<E extends HTMLElement>(
    props?: ScrollableElementProps<E>,
  ): ScrollableElementProps<E>;
  state: ScrollableAreaState;
}

const INACTIVE_AXIS_STATE: ScrollAxisState = {
  isScrollable: false,
  atStart: true,
  atEnd: true,
};
const INITIAL_STATE: ScrollableAreaState = {
  inline: INACTIVE_AXIS_STATE,
  block: INACTIVE_AXIS_STATE,
};
const INITIAL_OVERFLOW: LogicalOverflowGeometry = {
  inline: false,
  block: false,
};
const INITIAL_MAPPING: LogicalAxisMapping = {
  inline: 'x',
  block: 'y',
  inlineReversed: false,
  blockReversed: false,
};
const LOGICAL_AXES = ['inline', 'block'] as const;

const styles = stylex.create({
  overflow: (
    overflowX: 'auto' | 'hidden' | 'clip',
    overflowY: 'auto' | 'hidden' | 'clip',
  ) => ({overflowX, overflowY}),
  // Where the viewport's classic scrollbars are, so a mask on the viewport can
  // keep them crisp (scrollEdgeFade.ts): each one's thickness, and the border
  // between it and the box edge. An overlay scrollbar takes no space and
  // measures 0.
  scrollbars: (x: number, y: number, insetX: number, insetY: number) => ({
    '--_scroll-bar-x': `${x}px`,
    '--_scroll-bar-y': `${y}px`,
    '--_scroll-bar-inset-x': `${insetX}px`,
    '--_scroll-bar-inset-y': `${insetY}px`,
  }),
});

interface ScrollbarSize {
  x: number;
  y: number;
  insetX: number;
  insetY: number;
}

const NO_SCROLLBARS: ScrollbarSize = {x: 0, y: 0, insetX: 0, insetY: 0};

// StyleX writes a dynamic variable under a prefixed name, such as
// `--x---_scroll-bar-y`.
const SCROLLBAR_VAR_DECLARATION = /--[\w-]*_scroll-bar-[a-z-]+\s*:[^;]*;?\s*/g;

/** An inline style string less the scrollbar variables the hook writes. */
function withoutScrollbarVars(style: string | null): string {
  return (style ?? '').replace(SCROLLBAR_VAR_DECLARATION, '').trim();
}

function scrollbarsEqual(a: ScrollbarSize, b: ScrollbarSize): boolean {
  return (
    a.x === b.x && a.y === b.y && a.insetX === b.insetX && a.insetY === b.insetY
  );
}

/**
 * The inline declarations of an ancestor that change what the hook measures
 * without changing a box: the axis mapping, and whether the boxes exist. A
 * size change reaches the hook through the resize observers whatever caused
 * it.
 */
const ANCESTOR_STYLE_PROPERTIES = [
  'direction',
  'writing-mode',
  'display',
  'visibility',
  'content-visibility',
] as const;

function inlineDeclaration(
  cssText: string | null,
  property: string,
): string | null {
  if (cssText == null || !cssText.includes(property)) {
    return null;
  }
  const match = new RegExp(`(?:^|;)\\s*${property}\\s*:\\s*([^;]*)`, 'i').exec(
    cssText,
  );
  return match == null ? null : match[1].trim();
}

/**
 * Whether an ancestor's `style` attribute changed a declaration the
 * measurement depends on (ANCESTOR_STYLE_PROPERTIES), between its old and new
 * text.
 */
function inlineStyleChangesMapping(
  before: string | null,
  after: string | null,
): boolean {
  if (before === after) {
    return false;
  }
  return ANCESTOR_STYLE_PROPERTIES.some(
    property =>
      inlineDeclaration(before, property) !==
      inlineDeclaration(after, property),
  );
}

function axisIsRequested(requested: ScrollAxis, axis: 'inline' | 'block') {
  return requested === axis || requested === 'both';
}

function statesEqual(a: ScrollableAreaState, b: ScrollableAreaState): boolean {
  return (
    a.inline.isScrollable === b.inline.isScrollable &&
    a.inline.atStart === b.inline.atStart &&
    a.inline.atEnd === b.inline.atEnd &&
    a.block.isScrollable === b.block.isScrollable &&
    a.block.atStart === b.block.atStart &&
    a.block.atEnd === b.block.atEnd
  );
}

function overflowEqual(
  a: LogicalOverflowGeometry,
  b: LogicalOverflowGeometry,
): boolean {
  return a.inline === b.inline && a.block === b.block;
}

/**
 * React renders a component again for a same-value update that follows the
 * component's own update, and only then bails out.
 */
function setIfChanged(
  last: {current: boolean},
  set: (value: boolean) => void,
  value: boolean,
): void {
  if (last.current !== value) {
    last.current = value;
    set(value);
  }
}

function mappingsEqual(a: LogicalAxisMapping, b: LogicalAxisMapping): boolean {
  return (
    a.inline === b.inline &&
    a.block === b.block &&
    a.inlineReversed === b.inlineReversed &&
    a.blockReversed === b.blockReversed
  );
}

function withoutOwnedOverflow(
  style: CSSProperties | undefined,
): CSSProperties | undefined {
  if (style == null) {
    return undefined;
  }
  const result = {...style};
  delete result.overflow;
  delete result.overflowX;
  delete result.overflowY;
  delete result.overflowInline;
  delete result.overflowBlock;
  return result;
}

function useStableComposedRef(
  internalRef: RefCallback<HTMLElement>,
): (externalRef: Ref<HTMLElement> | undefined) => RefCallback<HTMLElement> {
  const cachedExternalRef = useRef<Ref<HTMLElement> | undefined>(undefined);
  const cachedComposedRef = useRef<RefCallback<HTMLElement> | null>(null);
  return useCallback(
    (externalRef: Ref<HTMLElement> | undefined) => {
      if (
        cachedComposedRef.current != null &&
        Object.is(cachedExternalRef.current, externalRef)
      ) {
        return cachedComposedRef.current;
      }
      const composed = mergeRefs(externalRef, internalRef);
      cachedExternalRef.current = externalRef;
      cachedComposedRef.current = composed;
      return composed;
    },
    [internalRef],
  );
}

/**
 * Adds axis-aware scroll behavior to caller-owned viewport and content boxes.
 * The returned prop getters compose refs and preserve caller props, so spread
 * order cannot detach measurement or override behavior-owned accessibility.
 *
 * @example
 * ```
 * const {getViewportProps, getContentProps, state} = useScrollableArea({
 *   axis: 'block',
 *   keyboardAccess: {owner: 'viewport', label: 'Activity history'},
 * });
 * return (
 *   <div {...getViewportProps({xstyle: styles.viewport})}>
 *     <div {...getContentProps()}>{children}</div>
 *   </div>
 * );
 * ```
 */
export function useScrollableArea({
  axis,
  keyboardAccess,
  overscroll = 'allow',
  stickyContainment = 'whenScrollable',
}: UseScrollableAreaOptions): UseScrollableAreaResult {
  const [viewport, setViewport] = useState<HTMLElement | null>(null);
  const [content, setContent] = useState<HTMLElement | null>(null);
  const [measured, setMeasured] = useState<ScrollableAreaState>(INITIAL_STATE);
  const [overflow, setOverflow] =
    useState<LogicalOverflowGeometry>(INITIAL_OVERFLOW);
  const [mapping, setMapping] = useState<LogicalAxisMapping>(INITIAL_MAPPING);
  const [scrollbars, setScrollbars] = useState<ScrollbarSize>(NO_SCROLLBARS);
  const [isViewportFocused, setViewportFocused] = useState(false);
  const viewportFocusedRef = useRef(false);
  const stateRef = useRef<ScrollableAreaState>(INITIAL_STATE);
  const measureRef = useRef<(() => void) | null>(null);

  const viewportRef = useCallback((node: HTMLElement | null) => {
    setViewport(current => (current === node ? current : node));
    if (node == null) {
      return;
    }
    const syncFocus = () => {
      // Only a viewport with no scrollable axis reads this state, and the
      // measurement that ends its scrolling reads focus again, so a scrollable
      // one can skip the render.
      const {inline, block} = stateRef.current;
      if (inline.isScrollable || block.isScrollable) {
        return;
      }
      setIfChanged(
        viewportFocusedRef,
        setViewportFocused,
        node.ownerDocument.activeElement === node,
      );
    };
    syncFocus();
    node.addEventListener('focusin', syncFocus);
    node.addEventListener('focusout', syncFocus);
    // React runs this cleanup instead of calling the ref with null, so the
    // viewport state has to clear here as well.
    return () => {
      node.removeEventListener('focusin', syncFocus);
      node.removeEventListener('focusout', syncFocus);
      setIfChanged(viewportFocusedRef, setViewportFocused, false);
      setViewport(null);
    };
  }, []);
  const contentRef = useCallback((node: HTMLElement | null) => {
    setContent(current => (current === node ? current : node));
  }, []);
  const getComposedViewportRef = useStableComposedRef(viewportRef);
  const getComposedContentRef = useStableComposedRef(contentRef);

  // Syncs the scroll geometry with the viewport and content nodes. It measures
  // them, then follows resize, scroll, transition and font events.
  useIsomorphicLayoutEffect(() => {
    if (viewport == null || content == null) {
      return;
    }

    let frame: number | null = null;
    let isActive = true;
    // Before the first resize notification, a signal reads nothing: the
    // layout that the notification follows includes the change.
    let isLaidOut = false;
    // What the last full measurement read from computed style and geometry.
    // A scroll changes neither, so the scroll path reuses them.
    let measuredMapping = INITIAL_MAPPING;
    let measuredOverflow = INITIAL_OVERFLOW;

    const publish = (nextState: ScrollableAreaState) => {
      stateRef.current = nextState;
      registerScrollOwner(viewport, nextState);
      setMeasured(current =>
        statesEqual(current, nextState) ? current : nextState,
      );
    };
    let hasContentInvalidation = true;
    let hasLayoutInvalidation = true;

    // Measures now; `measure` is the frame callback that also clears the
    // pending frame. The same-commit remeasure below calls this one, so a frame
    // already scheduled stays the only pending one.
    const measureNow = () => {
      const computedStyle = getComputedStyle(viewport);
      const nextMapping = getLogicalAxisMapping(
        computedStyle.writingMode,
        computedStyle.direction,
      );
      const inlineOverflow = axisIsRequested(axis, 'inline')
        ? measureLogicalOverflowGeometry(viewport, 'inline', nextMapping)
        : false;
      const blockOverflow = axisIsRequested(axis, 'block')
        ? measureLogicalOverflowGeometry(viewport, 'block', nextMapping)
        : false;
      const inline = axisIsRequested(axis, 'inline')
        ? measureLogicalScrollAxis(viewport, 'inline', nextMapping)
        : INACTIVE_AXIS_STATE;
      const block = axisIsRequested(axis, 'block')
        ? measureLogicalScrollAxis(viewport, 'block', nextMapping)
        : INACTIVE_AXIS_STATE;

      // Hidden, disconnected, and zero-size viewports are unknown rather than
      // fitting. Keep the last valid state until a bounded signal remeasures.
      if (
        inlineOverflow == null ||
        blockOverflow == null ||
        inline == null ||
        block == null
      ) {
        return;
      }

      // Focus events do not always reach the viewport (Chromium fires none
      // while the page lacks system focus), and this commit may drop the tab
      // stop that keeps focus here. A scrollable viewport never reads it.
      if (!inline.isScrollable && !block.isScrollable) {
        setIfChanged(
          viewportFocusedRef,
          setViewportFocused,
          viewport.ownerDocument.activeElement === viewport,
        );
      }

      const nextOverflow = {
        inline: inlineOverflow,
        block: blockOverflow,
      };
      const nextState = {inline, block};
      measuredMapping = nextMapping;
      measuredOverflow = nextOverflow;
      // Measured DOM geometry decides whether the viewport becomes a CSS
      // scroll container.
      // eslint-disable-next-line @eslint-react/set-state-in-effect -- a viewport that scrolls from its first frame measures in the layout effect, so its tab stop renders before that frame paints
      setOverflow(current =>
        overflowEqual(current, nextOverflow) ? current : nextOverflow,
      );
      // The measured DOM state is the hook's output.
      publish(nextState);
      publishScrollGeometry(
        viewport,
        hasContentInvalidation,
        hasLayoutInvalidation,
      );
      hasContentInvalidation = false;
      hasLayoutInvalidation = false;
      // A writing-mode change remaps the behavior-owned physical CSS.
      // eslint-disable-next-line @eslint-react/set-state-in-effect -- as setOverflow above
      setMapping(current =>
        mappingsEqual(current, nextMapping) ? current : nextMapping,
      );
      // jsdom and a hidden viewport report no geometry; NaN reads as 0.
      const border = (
        side:
          | 'borderTopWidth'
          | 'borderRightWidth'
          | 'borderBottomWidth'
          | 'borderLeftWidth',
      ) => parseFloat(computedStyle[side]) || 0;
      const isRtl = computedStyle.direction === 'rtl';
      const nextScrollbars = {
        x: Math.max(
          0,
          (viewport.offsetWidth || 0) -
            (viewport.clientWidth || 0) -
            border('borderLeftWidth') -
            border('borderRightWidth'),
        ),
        y: Math.max(
          0,
          (viewport.offsetHeight || 0) -
            (viewport.clientHeight || 0) -
            border('borderTopWidth') -
            border('borderBottomWidth'),
        ),
      };
      // The border beyond a scrollbar counts only where a scrollbar takes
      // space. A vertical scrollbar sits on the left in RTL.
      const measuredScrollbars = {
        ...nextScrollbars,
        insetX:
          nextScrollbars.x > 0
            ? border(isRtl ? 'borderLeftWidth' : 'borderRightWidth')
            : 0,
        insetY: nextScrollbars.y > 0 ? border('borderBottomWidth') : 0,
      };
      // eslint-disable-next-line @eslint-react/set-state-in-effect -- the measured scrollbars decide the fade mask's opaque layers
      setScrollbars(current =>
        scrollbarsEqual(current, measuredScrollbars)
          ? current
          : measuredScrollbars,
      );
    };

    const measure = () => {
      frame = null;
      measureNow();
    };

    const scheduleMeasure = () => {
      if (!isActive || !isLaidOut || frame != null) {
        return;
      }
      frame = window.requestAnimationFrame(measure);
    };

    // A scroll moves only the offset, so it derives the logical edges from
    // box geometry when the event fires. Style and layout are usually still
    // clean then, so no computed style is read and no frame is requested.
    // When the scroll cannot explain a change (overflow on a requested axis
    // appears or goes away, or the offset sign does not match the writing
    // direction), it schedules the full measurement.
    const onScroll = () => {
      if (!isActive || !isLaidOut || frame != null) {
        // The first measurement, or a full one for this frame, is pending.
        return;
      }
      const current = stateRef.current;
      let next = current;
      for (const logicalAxis of LOGICAL_AXES) {
        if (!axisIsRequested(axis, logicalAxis)) {
          continue;
        }
        const position = measureLogicalScrollPosition(
          viewport,
          logicalAxis,
          measuredMapping,
        );
        if (position == null) {
          return;
        }
        if (
          position.overflows !== measuredOverflow[logicalAxis] ||
          position.contradictsMapping
        ) {
          scheduleMeasure();
          return;
        }
        const axisState = current[logicalAxis];
        if (
          !axisState.isScrollable ||
          (axisState.atStart === position.atStart &&
            axisState.atEnd === position.atEnd)
        ) {
          continue;
        }
        next = {
          ...next,
          [logicalAxis]: {
            isScrollable: true,
            atStart: position.atStart,
            atEnd: position.atEnd,
          },
        };
      }
      if (next !== current) {
        publish(next);
      }
      publishScrollGeometry(viewport);
    };

    const scheduleContentMeasure = () => {
      hasContentInvalidation = true;
      scheduleMeasure();
    };
    const scheduleLayoutMeasure = () => {
      hasLayoutInvalidation = true;
      scheduleContentMeasure();
    };
    // An ancestor's inline style reaches the measurement two ways: through the
    // viewport's or the content's box, which the resize observers report, or
    // through the axis mapping and the boxes' existence. So an ancestor's
    // `style` mutation counts only when one of those declarations changed.
    // A surface that moves under a finger writes its transform on every input
    // sample; measuring on each of those forced a style recalculation and a
    // layout every frame of the drag.
    const isUnmappedAncestorStyle = (record: MutationRecord) => {
      const target = record.target;
      return (
        record.type === 'attributes' &&
        record.attributeName === 'style' &&
        target instanceof Element &&
        !viewport.contains(target) &&
        !content.contains(target) &&
        !inlineStyleChangesMapping(
          record.oldValue,
          target.getAttribute('style'),
        )
      );
    };
    // The hook writes the scrollbar variables to the viewport's inline style
    // itself (`styles.scrollbars`). A style change that touches only those
    // changes no geometry.
    const isOwnScrollbarStyle = (record: MutationRecord) =>
      record.type === 'attributes' &&
      record.attributeName === 'style' &&
      record.target === viewport &&
      withoutScrollbarVars(record.oldValue) ===
        withoutScrollbarVars(viewport.getAttribute('style'));
    // A change below the content root, such as a mounted row, is content
    // only. A change to the content root, the viewport or an ancestor can
    // change how mounted content fits.
    const onMutations = (records: MutationRecord[]) => {
      const counted = records.filter(
        record =>
          !isUnmappedAncestorStyle(record) && !isOwnScrollbarStyle(record),
      );
      if (counted.length === 0) {
        return;
      }
      if (
        counted.some(
          record =>
            record.target === content || !content.contains(record.target),
        )
      ) {
        scheduleLayoutMeasure();
      } else {
        scheduleContentMeasure();
      }
    };
    // The effect runs in React's commit, where a read forces a style and
    // layout pass before the browser's own. So the first measurement waits
    // for the first resize notification, which comes after the browser lays
    // the viewport or the content out. A viewport that keeps its sticky
    // containment measures in the commit instead (below).
    const onResize = splitFirstResizeDelivery(() => {
      isLaidOut = true;
      measureNow();
    }, scheduleLayoutMeasure);
    registerScrollOwner(viewport, stateRef.current);
    measureRef.current = measureNow;
    // A viewport that keeps its sticky containment scrolls from its first
    // frame, and a scroller must be a tab stop while it overflows. So it
    // measures here, once, before that frame paints. Every other viewport
    // clips until it is measured, and reads nothing here.
    if (stickyContainment === 'always') {
      isLaidOut = true;
      measureNow();
    }
    const stopObservingViewport = observeResizeAfterLayout(viewport, onResize);
    // A content box that another observer already watches sends no first
    // notification; the viewport's own registration covers that.
    const stopObservingContent = observeResizeAfterLayout(content, entry => {
      if (entry != null) {
        onResize();
      }
    });
    if (stopObservingViewport == null) {
      // No ResizeObserver exists, so nothing reports a layout. The viewport
      // is measured at once, and again in the next frame.
      onResize();
      scheduleLayoutMeasure();
    }

    viewport.addEventListener('scroll', onScroll, {passive: true});
    window.addEventListener('resize', scheduleMeasure);
    window.visualViewport?.addEventListener('resize', scheduleMeasure);
    content.addEventListener('load', scheduleMeasure, true);
    viewport.addEventListener('transitionend', scheduleMeasure);
    viewport.addEventListener('animationend', scheduleMeasure);
    content.addEventListener('transitionend', scheduleMeasure);
    content.addEventListener('animationend', scheduleMeasure);

    // Geometry invalidation is independent of keyboard eligibility. The latter
    // is inspected only on native keyboard entry, never by these observers.
    const mutationObserver =
      typeof MutationObserver === 'undefined'
        ? null
        : new MutationObserver(onMutations);
    mutationObserver?.observe(viewport, {
      attributes: true,
      attributeFilter: ['class', 'dir', 'hidden', 'style'],
      attributeOldValue: true,
    });
    mutationObserver?.observe(content, {
      attributes: true,
      attributeFilter: ['class', 'dir', 'hidden', 'style'],
      characterData: true,
      childList: true,
      subtree: true,
    });
    let ancestor = viewport.parentElement;
    while (ancestor != null) {
      mutationObserver?.observe(ancestor, {
        attributes: true,
        attributeFilter: ['class', 'dir', 'hidden', 'style'],
        attributeOldValue: true,
      });
      ancestor = ancestor.parentElement;
    }

    // A font that loads after layout changes the content's size, and the
    // event reports it. Chromium updates style and layout when a script reads
    // `fonts.ready`, so the effect does not read it.
    const fonts = document.fonts;
    fonts?.addEventListener?.('loadingdone', scheduleLayoutMeasure);

    return () => {
      isActive = false;
      measureRef.current = null;
      unregisterScrollOwner(viewport);
      stopObservingViewport?.();
      stopObservingContent?.();
      mutationObserver?.disconnect();
      viewport.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', scheduleMeasure);
      window.visualViewport?.removeEventListener('resize', scheduleMeasure);
      content.removeEventListener('load', scheduleMeasure, true);
      viewport.removeEventListener('transitionend', scheduleMeasure);
      viewport.removeEventListener('animationend', scheduleMeasure);
      content.removeEventListener('transitionend', scheduleMeasure);
      content.removeEventListener('animationend', scheduleMeasure);
      fonts?.removeEventListener?.('loadingdone', scheduleLayoutMeasure);
      if (frame != null) {
        window.cancelAnimationFrame(frame);
      }
    };
  }, [axis, content, stickyContainment, viewport]);

  // The first measure runs before an overflowing axis can scroll (it is
  // `clip` until then). So when an axis gains overflow, or the axis mapping
  // changes, measure again in the same commit. Then the viewport is a tab
  // stop from the first frame it scrolls (AST-025). Do this only on a gain:
  // content that fits only when a scrollbar takes space would flip in one
  // commit. A loss waits for the next frame.
  const previousOverflowRef = useRef<LogicalOverflowGeometry>(INITIAL_OVERFLOW);
  const previousMappingRef = useRef<LogicalAxisMapping>(INITIAL_MAPPING);
  // Measures the layout again when overflow starts or the writing-mode mapping
  // changes. A new scrollbar gutter changes the geometry.
  useIsomorphicLayoutEffect(() => {
    const previous = previousOverflowRef.current;
    const hasGainedOverflow =
      (overflow.inline && !previous.inline) ||
      (overflow.block && !previous.block);
    // Only a change of physical axis moves the scrollbar gutter. A reversed
    // direction alone changes no geometry, and the pass that read it already
    // used it.
    const previousMapping = previousMappingRef.current;
    const hasRemapped =
      mapping.inline !== previousMapping.inline ||
      mapping.block !== previousMapping.block;
    previousOverflowRef.current = overflow;
    previousMappingRef.current = mapping;
    // A viewport that keeps its sticky containment scrolls before it is
    // measured, so gaining overflow changes none of its geometry.
    const isGainRemeasured =
      hasGainedOverflow && stickyContainment !== 'always';
    if (isGainRemeasured || hasRemapped) {
      measureRef.current?.();
    }
  }, [overflow, mapping, stickyContainment]);

  const state = useMemo<ScrollableAreaState>(
    () => ({
      inline: axisIsRequested(axis, 'inline')
        ? measured.inline
        : INACTIVE_AXIS_STATE,
      block: axisIsRequested(axis, 'block')
        ? measured.block
        : INACTIVE_AXIS_STATE,
    }),
    [axis, measured],
  );

  const hasEffectiveAxis =
    state.inline.isScrollable || state.block.isScrollable;
  useIsomorphicLayoutEffect(() => {
    if (
      keyboardAccess.owner !== 'contentOrViewport' ||
      !hasEffectiveAxis ||
      viewport == null ||
      content == null
    ) {
      return;
    }
    return attachScrollKeyboardDelegation(viewport, content);
  }, [content, hasEffectiveAxis, keyboardAccess.owner, viewport]);

  const getViewportProps = useCallback(
    <E extends HTMLElement>(
      props: ScrollableElementProps<E> = {},
    ): ScrollableElementProps<E> => {
      const hasEffectiveAxis =
        state.inline.isScrollable || state.block.isScrollable;
      const requestedX =
        (axisIsRequested(axis, 'inline') && mapping.inline === 'x') ||
        (axisIsRequested(axis, 'block') && mapping.block === 'x');
      const requestedY =
        (axisIsRequested(axis, 'inline') && mapping.inline === 'y') ||
        (axisIsRequested(axis, 'block') && mapping.block === 'y');
      const overflowingX =
        (overflow.inline && mapping.inline === 'x') ||
        (overflow.block && mapping.block === 'x');
      const overflowingY =
        (overflow.inline && mapping.inline === 'y') ||
        (overflow.block && mapping.block === 'y');
      const containsSticky =
        overflowingX || overflowingY || stickyContainment === 'always';
      const scrollsOnX =
        stickyContainment === 'always' ? requestedX : overflowingX;
      const scrollsOnY =
        stickyContainment === 'always' ? requestedY : overflowingY;
      const {xstyle, ...domProps} = props;
      const callerProps = {
        ...domProps,
        style: withoutOwnedOverflow(domProps.style),
      };
      const styledProps = mergeProps(
        callerProps,
        stylex.props(
          xstyle,
          styles.overflow(
            containsSticky ? (scrollsOnX ? 'auto' : 'hidden') : 'clip',
            containsSticky ? (scrollsOnY ? 'auto' : 'hidden') : 'clip',
          ),
          styles.scrollbars(
            scrollbars.x,
            scrollbars.y,
            scrollbars.insetX,
            scrollbars.insetY,
          ),
        ),
      ) as ScrollableElementProps<E>;
      // Focus state is stale while an axis scrolls, so until an axis change is
      // measured, the last measured scrolling keeps a focused viewport's
      // tabindex. Dropping it there blurs the viewport in Chromium.
      const mayHoldFocus =
        isViewportFocused ||
        measured.inline.isScrollable ||
        measured.block.isScrollable;
      const behaviorStyle: CSSProperties = {...styledProps.style};
      const containInline =
        overscroll === 'contain' && state.inline.isScrollable;
      const containBlock = overscroll === 'contain' && state.block.isScrollable;
      const inlinePhysical = mapping.inline;
      const blockPhysical = mapping.block;

      if (axisIsRequested(axis, 'inline')) {
        behaviorStyle[
          inlinePhysical === 'x' ? 'overscrollBehaviorX' : 'overscrollBehaviorY'
        ] = containInline ? 'contain' : 'auto';
      }
      if (axisIsRequested(axis, 'block')) {
        behaviorStyle[
          blockPhysical === 'x' ? 'overscrollBehaviorX' : 'overscrollBehaviorY'
        ] = containBlock ? 'contain' : 'auto';
      }

      const keyboardProps =
        keyboardAccess.owner !== 'content'
          ? {
              role: keyboardAccess.role ?? 'group',
              'aria-label': keyboardAccess.label,
              tabIndex: hasEffectiveAxis ? 0 : mayHoldFocus ? -1 : undefined,
            }
          : {};

      const result: ScrollableElementProps<E> = {
        ...styledProps,
        ...keyboardProps,
        ref: getComposedViewportRef(styledProps.ref),
        style: behaviorStyle,
        'data-scroll-axis': axis,
        'data-scrollable-inline': state.inline.isScrollable
          ? 'true'
          : undefined,
        'data-scrollable-block': state.block.isScrollable ? 'true' : undefined,
        'data-scroll-inline-start': state.inline.atStart ? 'true' : undefined,
        'data-scroll-inline-end': state.inline.atEnd ? 'true' : undefined,
        'data-scroll-block-start': state.block.atStart ? 'true' : undefined,
        'data-scroll-block-end': state.block.atEnd ? 'true' : undefined,
      };
      return result;
    },
    [
      axis,
      getComposedViewportRef,
      isViewportFocused,
      keyboardAccess,
      mapping,
      measured,
      overflow,
      overscroll,
      scrollbars,
      state,
      stickyContainment,
    ],
  );

  const getContentProps = useCallback(
    <E extends HTMLElement>(
      props: ScrollableElementProps<E> = {},
    ): ScrollableElementProps<E> => {
      const {xstyle, ...domProps} = props;
      const styledProps = mergeProps(
        domProps,
        stylex.props(xstyle),
      ) as ScrollableElementProps<E>;
      const result: ScrollableElementProps<E> = {
        ...styledProps,
        ref: getComposedContentRef(styledProps.ref),
        'data-scroll-content': '',
      };
      return result;
    },
    [getComposedContentRef],
  );

  return {getViewportProps, getContentProps, state};
}
