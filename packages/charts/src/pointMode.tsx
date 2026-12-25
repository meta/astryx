// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file pointMode.tsx
 * @input A dot factory's series definition and dot geometry
 * @output `registerPointDot()`, which registers a dot and installs point mode
 *   for ChartTooltip: the pick session, card placement, the live-pick check
 *   and the highlight above WebGL overlay canvases
 * @position Package-internal; only the dot factories import it. ChartTooltip
 *   reads the installed point mode through marks/pointModeHook.ts.
 */

import type {ReactNode} from 'react';
import {createPortal, flushSync} from 'react-dom';
import * as stylex from '@stylexjs/stylex';
import {
  CARD_GAP,
  fitsOnRight,
  HOVER_DOT_RADIUS,
  HOVER_DOT_STROKE,
} from './cardPlacement';
import {
  pointModeHook,
  type LivePick,
  type PointCardView,
  type PointIndexInputs,
  type PointMode,
  type PointSession,
} from './marks/pointModeHook';
import {
  buildPointIndex,
  collectEligibleDots,
  isEligibleDot,
  isPointModeChart,
  overlayStackVersion,
  readDotGeometry,
  readOverlayCanvas,
  registerDotGeometry,
  type DotGeometry,
  type PointCandidate,
  type PointIndex,
} from './pointPick';
import type {SeriesDef} from './types';

const styles = stylex.create({
  // The point highlight above WebGL overlay canvases, which paint over the
  // chart's SVG. Positive z-index orders it within the chart only.
  ringOverlay: {
    position: 'absolute',
    overflow: 'visible',
    pointerEvents: 'none',
    zIndex: 1,
  },
  ringOverlayAt: (
    left: number,
    top: number,
    width: number,
    height: number,
  ) => ({
    left,
    top,
    width,
    height,
  }),
});

/** What the Layer last showed for a pick, and the inputs it used. */
interface PointPlacement {
  readonly series: SeriesDef;
  readonly dataIndex: number;
  readonly px: number;
  readonly py: number;
  readonly render: PointCardView['render'];
  readonly showHoverDots: boolean;
  readonly placement: PointCardView['placement'];
  readonly radius: number;
  /** The card's text when it was placed; a new text can change its size. */
  readonly content: string;
  /** The card's box when it was placed; 0 while it is hidden. */
  readonly width: number;
  readonly height: number;
  readonly hidden: boolean;
}

/**
 * The chart's own overlay canvases: one entry per WebGL-overlay series, the
 * canvas it paints into or null, then the mounted canvases in document order.
 * Ties between overlay series follow this order.
 */
function overlayStackOf(
  series: readonly SeriesDef[],
): readonly (Element | null)[] {
  const canvases = series
    .filter(s => readDotGeometry(s)?.surface === 'webgl-overlay')
    .map(s => readOverlayCanvas(s));
  const mounted = canvases.filter((c): c is Element => c != null);
  mounted.sort((a, b) =>
    a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
  );
  return [...canvases, ...mounted];
}

function sameOverlayStack(
  a: readonly (Element | null)[],
  b: readonly (Element | null)[],
): boolean {
  return a.length === b.length && a.every((canvas, i) => canvas === b[i]);
}

/**
 * The highlight ring at the picked dot. Inside the plot it takes no pointer
 * events; above an overlay, its SVG takes none.
 */
function ringCircle(live: LivePick, pointerEvents?: 'none'): ReactNode {
  const {def, point} = live;
  return (
    <circle
      key={def._uid}
      cx={point.px}
      cy={point.py}
      r={HOVER_DOT_RADIUS}
      fill="var(--color-background-surface)"
      stroke={
        def.color ?? def._resolvedColor ?? 'var(--color-border-emphasized)'
      }
      strokeWidth={HOVER_DOT_STROKE}
      pointerEvents={pointerEvents}
    />
  );
}

function createSession(): PointSession {
  let pick: PointCandidate | null = null;
  let indexEntry: {
    inputs: PointIndexInputs;
    overlayVersion: number;
    overlayStack: readonly (Element | null)[];
    index: PointIndex;
  } | null = null;
  let placed: PointPlacement | null = null;
  // The pick the pointer handler is committing and placing, so the Effect
  // that re-places the card leaves that commit to the handler.
  let handlerPick: {series: SeriesDef; dataIndex: number} | null = null;
  // A page scroll, a window resize or a re-layout moves the picked dot on
  // screen; the next move re-places the card once.
  let stale = true;

  // A rebuild means the dots may have moved, so placement goes stale.
  // Overlay canvases attach after the chart commits, and their stacking
  // decides ties. The page-wide stack version says that some canvas changed;
  // the index rebuilds only when this chart's own canvases changed.
  const ensureIndex = (inputs: PointIndexInputs): PointIndex => {
    let entry = indexEntry;
    const overlayVersion = overlayStackVersion();
    if (
      entry &&
      entry.inputs === inputs &&
      entry.overlayVersion !== overlayVersion &&
      sameOverlayStack(entry.overlayStack, overlayStackOf(inputs.series))
    ) {
      entry = {...entry, overlayVersion};
      indexEntry = entry;
    }
    if (
      !entry ||
      entry.inputs !== inputs ||
      entry.overlayVersion !== overlayVersion
    ) {
      entry = {
        inputs,
        overlayVersion,
        overlayStack: overlayStackOf(inputs.series),
        index: buildPointIndex(
          collectEligibleDots(inputs.series, inputs.resolved, inputs),
        ),
      };
      indexEntry = entry;
      stale = true;
    }
    return entry.index;
  };

  return {
    watchViewport() {
      const markStale = () => {
        stale = true;
      };
      window.addEventListener('scroll', markStale, {
        capture: true,
        passive: true,
      });
      window.addEventListener('resize', markStale, {passive: true});
      return () => {
        window.removeEventListener('scroll', markStale, {capture: true});
        window.removeEventListener('resize', markStale);
      };
    },

    prebuild(inputs) {
      const build = () => {
        ensureIndex(inputs);
      };
      if (typeof window.requestIdleCallback === 'function') {
        const handle = window.requestIdleCallback(build);
        return () => window.cancelIdleCallback(handle);
      }
      const handle = window.setTimeout(build, 0);
      return () => window.clearTimeout(handle);
    },

    hovers(input) {
      // The tip and eraser bits (1 and 32) decide whether a pen touches the
      // surface. With no button pressed, a pressure above 0 also means
      // contact. With a barrel button pressed, hardware without pressure
      // support reports 0.5, so pressure does not count.
      const penContact =
        input != null &&
        ((input.buttons & 33) !== 0 ||
          (input.buttons === 0 && input.pressure > 0));
      return (
        input != null &&
        (input.pointerType === 'mouse' ||
          (input.pointerType === 'pen' && !penContact))
      );
    },

    releaseIndex() {
      indexEntry = null;
    },

    // The highlight's place above a WebGL overlay is set even when a custom
    // render leaves the card empty. A pick change commits before the browser
    // paints.
    place(view, target, sync) {
      const card = view.cardRef.current;
      const svg = view.svgRef.current;
      if (!card || !svg) {
        return;
      }
      const {margin, placement, showHoverDots} = view;
      // Open or close the Layer before the layout reads below, so no read
      // comes before the Layer changes.
      const hidden = card.firstChild == null;
      const layerHost = card.parentElement;
      if (hidden) {
        view.hideLayer();
      } else if (layerHost) {
        view.showLayer();
      }
      const svgRect = svg.getBoundingClientRect();
      const parent = svg.parentElement;
      let ring: {left: number; top: number} | null = null;
      if (parent && view.chartSeries.some(s => readOverlayCanvas(s) != null)) {
        const parentRect = parent.getBoundingClientRect();
        ring = {
          left: svgRect.left + margin.left - parentRect.left,
          top: svgRect.top + margin.top - parentRect.top,
        };
      }
      let position: {x: number; y: number} | null = null;
      let size = {width: 0, height: 0};
      if (!hidden && layerHost) {
        const centerX = svgRect.left + margin.left + target.px;
        const centerY = svgRect.top + margin.top + target.py;
        const clearance = showHoverDots
          ? Math.max(HOVER_DOT_RADIUS + HOVER_DOT_STROKE / 2, target.radius)
          : target.radius;
        const cardWidth = layerHost.offsetWidth;
        const cardHeight = layerHost.offsetHeight;
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;
        const rightX = centerX + clearance + CARD_GAP;
        const leftX = centerX - clearance - CARD_GAP - cardWidth;
        let x: number;
        let y = centerY - cardHeight / 2;
        switch (placement) {
          case 'left':
            x = leftX;
            break;
          case 'right':
            x = rightX;
            break;
          case 'top':
            x = centerX - cardWidth / 2;
            y = centerY - clearance - CARD_GAP - cardHeight;
            break;
          case 'auto':
          default:
            // Charts do not mirror. The card starts on the right on both page
            // directions, whatever the y axes' sides or the x domain's order.
            // It flips left when it would pass the margin the clamp keeps.
            x = fitsOnRight(rightX, cardWidth, viewportWidth, CARD_GAP)
              ? rightX
              : leftX;
        }
        x = Math.max(
          CARD_GAP,
          Math.min(x, viewportWidth - cardWidth - CARD_GAP),
        );
        y = Math.max(
          CARD_GAP,
          Math.min(y, viewportHeight - cardHeight - CARD_GAP),
        );
        position = {x, y};
        size = {width: cardWidth, height: cardHeight};
      }
      placed = {
        series: target.series,
        dataIndex: target.dataIndex,
        px: target.px,
        py: target.py,
        radius: target.radius,
        render: view.render,
        showHoverDots,
        placement,
        content: card.textContent ?? '',
        ...size,
        hidden,
      };
      stale = false;
      const commit = () => {
        if (position) {
          const {x, y} = position;
          view.setCardPosition(current =>
            current.x === x && current.y === y ? current : {x, y},
          );
        }
        view.setRingOverlay(current =>
          current?.left === ring?.left && current?.top === ring?.top
            ? current
            : ring,
        );
      };
      if (sync) {
        flushSync(commit);
      } else {
        commit();
      }
    },

    // A new pick commits before the browser paints, so the previous card never
    // shows for a frame beside the new point.
    move(e, inputs, shownSeries, hideLayer, setPick, place) {
      let candidate: PointCandidate | null = null;
      if (e.nearest != null) {
        candidate = ensureIndex(inputs).nearest(e.x, e.y);
      }
      if (candidate && !shownSeries.has(candidate.series)) {
        candidate = null;
      }
      const previous = pick;
      pick = candidate;
      if (candidate == null) {
        if (previous != null) {
          placed = null;
          hideLayer();
          setPick(null);
        }
        return;
      }
      if (
        previous != null &&
        candidate.series === previous.series &&
        candidate.dataIndex === previous.dataIndex
      ) {
        if (stale) {
          place(candidate, false);
        }
        return;
      }
      const next = {series: candidate.series, dataIndex: candidate.dataIndex};
      handlerPick = next;
      flushSync(() => {
        setPick(next);
      });
      place(candidate, true);
      handlerPick = null;
    },

    dropPick() {
      if (!pick) {
        return false;
      }
      pick = null;
      placed = null;
      return true;
    },

    observeCard(host, place) {
      if (typeof ResizeObserver === 'undefined') {
        return () => {};
      }
      const observer = new ResizeObserver(() => {
        const current = placed;
        if (current == null || current.hidden || stale) {
          return;
        }
        if (
          host.offsetWidth === current.width &&
          host.offsetHeight === current.height
        ) {
          return;
        }
        place.current(
          {
            series: current.series,
            dataIndex: current.dataIndex,
            px: current.px,
            py: current.py,
            radius: current.radius,
          },
          false,
        );
      });
      observer.observe(host, {box: 'border-box'});
      return () => observer.disconnect();
    },

    syncCard(live, card, hideLayer, place) {
      const current = placed;
      if (live == null) {
        if (current != null) {
          placed = null;
          hideLayer();
        }
        return;
      }
      const {def, point, radius} = live;
      if (
        handlerPick != null &&
        handlerPick.series === def &&
        handlerPick.dataIndex === point.dataIndex
      ) {
        return;
      }
      if (
        current != null &&
        current.series === def &&
        current.dataIndex === point.dataIndex &&
        current.render === card.render &&
        current.showHoverDots === card.showHoverDots &&
        current.placement === card.placement &&
        current.hidden === card.hidden &&
        current.content === (card.cardRef.current?.textContent ?? '')
      ) {
        if (current.px !== point.px || current.py !== point.py) {
          stale = true;
        }
        return;
      }
      place(
        {
          series: def,
          dataIndex: point.dataIndex,
          px: point.px,
          py: point.py,
          radius,
        },
        false,
      );
    },
  };
}

const pointMode: PointMode = {
  isPointModeChart,
  session: createSession,
  livePick(pick, chartSeries, resolved, shownSeries, ctx) {
    const def = chartSeries.includes(pick.series) ? pick.series : undefined;
    const geometry = def ? readDotGeometry(def) : undefined;
    const point = def?._uid
      ? resolved.get(def._uid)?.find(p => p.dataIndex === pick.dataIndex)
      : undefined;
    if (
      !def ||
      !geometry ||
      !point ||
      !shownSeries.has(def) ||
      !isEligibleDot(def, point, geometry.radius, ctx)
    ) {
      return null;
    }
    return {def, point, radius: geometry.radius};
  },
  ring(live) {
    return ringCircle(live, 'none');
  },
  overlayRing(live, ring, width, height, portalTarget) {
    return createPortal(
      <svg
        aria-hidden
        {...stylex.props(
          styles.ringOverlay,
          styles.ringOverlayAt(ring.left, ring.top, width, height),
        )}>
        {ringCircle(live)}
      </svg>,
      portalTarget,
    );
  },
};

/**
 * Records the dot geometry of the exact series definition a dot factory
 * returns, and installs point mode for every ChartTooltip in this realm.
 */
export function registerPointDot(def: SeriesDef, geometry: DotGeometry): void {
  pointModeHook.mode ??= pointMode;
  registerDotGeometry(def, geometry);
}
