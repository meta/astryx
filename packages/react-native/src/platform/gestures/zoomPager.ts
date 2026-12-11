// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Native interaction primitives, stage 3: the zoomable pager (study docs/research/native-vs-js-tradeoff,
 * section 6). The platform's `ZoomPagerView` (`@astryxdesign/react-native/controls`, read through
 * `AstryxPlatform.capability('controls')` in native.ts) runs a full-screen media pager's gestures on the UI thread: horizontal paging between items (interruptible, velocity snap, a rubber band past the ends,
 * RTL), pinch to zoom about the fingers, double-tap to zoom to a point or back out, a clamped pan with a rubber band while
 * zoomed (panning well past an edge pages), drag-to-dismiss (down, not zoomed) and swipe-up, taps after the double-tap
 * window, Reduce Motion. It draws nothing: its children are the component's strip and pages, and it drives the
 * component's Animated values — the strip offset, the current page's zoom (scale, x, y) and the dismiss drag (x, y,
 * progress) — through Animated's native driver, so no frame crosses to JavaScript; only the milestones do (index, zoom,
 * dismiss, tap, swipe-up). Without the view the component keeps its drawn responder gesture.
 *
 * The rules both platforms implement are this file's pure functions (zoom bounds, the pinch about a focal point, the
 * double-tap zoom, the settle, the page release, the pan-past-the-edge turn, the dismiss release): the native views port
 * them and the drawn pager (the Gallery app's ZoomPager) uses them, so the two paths cannot drift. Coordinates are dp in
 * the pager's viewport, with the zoom's x and y the current page's offset from the centre. Exploration code, not a
 * stable API.
 *
 *   const ZoomPagerHost = useNativeZoomPager();   // null: draw it (Jest, the web, an app without the controls package)
 */
import React from 'react';
import type {
  ZoomPoint,
  ZoomState,
  ZoomSize,
  ZoomDismissDirections,
  ZoomPagerMetrics,
  NativeZoomPagerProps,
} from '../../../platform/src/index';
import {usePlatformEnabled} from '../capabilities/context';
import {useComponentRevision} from '../capabilities/useComponentRevision';
import {isNativeGestureAvailable, nativeZoomPagerView} from './native';
import {meetsRevision} from '../../../platform/src/revisionEpoch';

/** The native view's name in `AstryxPlatformInfo.components`. */
const NATIVE_ZOOM_PAGER_COMPONENT = 'AstryxZoomPager';

/**
 * @deprecated Whether the native zoom pager here is registered (the platform on, the controls capability linked, its
 * view in this binary): no consumer is left, and it is a registration probe, not a feature probe — the view forwards
 * `dismissDirections: 'downOrRight'` wherever it is registered, and a binary from before that feature ignores the prop
 * (a drag toward the trailing side pages, or rubber-bands with one page); ask `useComponentRevision('AstryxZoomPager')`
 * for a feature-level answer. Removed in 0.8.0.
 */
export function useZoomPagerDismissRight(): boolean {
  const isPlatformEnabled = usePlatformEnabled();
  return isPlatformEnabled && isNativeGestureAvailable('ZoomPager');
}

/** The zoom pager revision that has `panRequiresTwoFingers`, `doubleTapCenters` and `metrics.dismissFlingRight`. */
export const ZOOM_PAGER_TWO_FINGER_REVISION = 2;

/**
 * Whether this binary's native zoom pager is at least `revision`: `useComponentRevision` over the view's name, asked
 * only where the view is registered (false until known; synchronous on a binary whose constants carry the revisions).
 */
function useZoomPagerRevision(revision: number): boolean {
  const isPlatformEnabled = usePlatformEnabled();
  const known = useComponentRevision(NATIVE_ZOOM_PAGER_COMPONENT, {
    isEnabled: isPlatformEnabled && isNativeGestureAvailable('ZoomPager'),
  });
  return meetsRevision(known, revision);
}

/**
 * Whether the native zoom pager in this binary takes `doubleTapCenters` (revision ZOOM_PAGER_TWO_FINGER_REVISION or later,
 * from AstryxPlatformInfo); an older binary ignores it (the tapped point stays put). False until known — at once on a
 * binary whose constants carry the revisions, after one `AstryxPlatformInfo.get()` on an older one.
 */
export function useZoomPagerDoubleTapCenters(): boolean {
  return useZoomPagerRevision(ZOOM_PAGER_TWO_FINGER_REVISION);
}

/**
 * Whether the native zoom pager in this binary takes `panRequiresTwoFingers`: its behaviour revision, as
 * `AstryxPlatformInfo` reports it (`components.AstryxZoomPager`), is at least ZOOM_PAGER_TWO_FINGER_REVISION. A binary from
 * before the feature ignores the prop (one finger pans a zoomed page, and the right-swipe close works at 1× only). False
 * until the platform info answers, with the platform off, without the controls package, or without the info module.
 */
export function useZoomPagerTwoFingerPan(): boolean {
  return useZoomPagerRevision(ZOOM_PAGER_TWO_FINGER_REVISION);
}

/** The zoom pager revision whose zoomed pan glides on when released (`decelerationRate`). */
export const ZOOM_PAGER_GLIDE_REVISION = 3;

/**
 * Whether the native zoom pager in this binary glides a zoomed pan on after its release (revision
 * ZOOM_PAGER_GLIDE_REVISION or later): an older binary stops at lift-off, so an app that works around that (its own scroll
 * view zoom) can keep doing so there. False until known.
 */
export function useZoomPagerGlide(): boolean {
  return useZoomPagerRevision(ZOOM_PAGER_GLIDE_REVISION);
}

/** The platform's native zoom pager in this subtree, or null (platform off, no controls package, or its view is not registered here). */
export function useNativeZoomPager(): React.ComponentType<NativeZoomPagerProps> | null {
  const isPlatformEnabled = usePlatformEnabled();
  return React.useMemo(
    () => (isPlatformEnabled ? nativeZoomPagerView() : null),
    [isPlatformEnabled],
  );
}

// ---- The rules (ported by the native views; used by the drawn pager) ---------------------------------------------

export function zoomClamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** The content follows `rubber` of the travel past [min, max]. */
export function zoomRubber(
  value: number,
  min: number,
  max: number,
  rubber: number,
): number {
  if (value < min) return min + (value - min) * rubber;
  if (value > max) return max + (value - max) * rubber;
  return value;
}

/** How far a page at scale `s` may be panned from the centre on each axis (0 while it fits). */
export function zoomBounds(
  content: ZoomSize,
  viewport: ZoomSize,
  s: number,
): ZoomPoint {
  return {
    x: Math.max(0, (content.width * s - viewport.width) / 2),
    y: Math.max(0, (content.height * s - viewport.height) / 2),
  };
}

/** A pinch's anchor: the content point (at 1×, from the page centre) under the fingers' midpoint when it starts. */
export function pinchAnchor(
  mid: ZoomPoint,
  viewport: ZoomSize,
  zoom: ZoomState,
): ZoomPoint {
  return {
    x: (mid.x - viewport.width / 2 - zoom.x) / zoom.s,
    y: (mid.y - viewport.height / 2 - zoom.y) / zoom.s,
  };
}

/**
 * A pinch step: the scale is the start scale × the spread ratio (within the slack past 1× and the maximum), and the page
 * moves so the anchor stays under the fingers' midpoint (it zooms about the fingers, and follows them as they move).
 */
export function pinchZoom(
  input: {
    s0: number;
    spread0: number;
    spread: number;
    anchor: ZoomPoint;
    mid: ZoomPoint;
    viewport: ZoomSize;
  },
  metrics: Pick<ZoomPagerMetrics, 'zoomMax' | 'pinchSlack'>,
): ZoomState {
  const {s0, spread0, spread, anchor, mid, viewport} = input;
  const s = zoomClamp(
    (s0 * spread) / Math.max(1, spread0),
    1 - metrics.pinchSlack / 2,
    metrics.zoomMax + metrics.pinchSlack * 2,
  );
  return {
    s,
    x: mid.x - viewport.width / 2 - anchor.x * s,
    y: mid.y - viewport.height / 2 - anchor.y * s,
  };
}

/** Where a zoom settles: the scale within [1, max] (1× re-centres), the offset scaled with it and clamped to the bounds. */
export function zoomSettle(
  zoom: ZoomState,
  content: ZoomSize,
  viewport: ZoomSize,
  metrics: Pick<ZoomPagerMetrics, 'zoomMax'>,
): ZoomState {
  const s = zoomClamp(zoom.s, 1, metrics.zoomMax);
  if (s <= 1.001) return {s: 1, x: 0, y: 0};
  const k = s / zoom.s;
  const b = zoomBounds(content, viewport, s);
  return {
    s,
    x: zoomClamp(zoom.x * k, -b.x, b.x),
    y: zoomClamp(zoom.y * k, -b.y, b.y),
  };
}

/** A double tap at `point`: zoomed, back to 1×; else doubleTapZoom with the tapped point kept in place (clamped). */
export function doubleTapZoom(
  zoom: ZoomState,
  point: ZoomPoint,
  content: ZoomSize,
  viewport: ZoomSize,
  metrics: Pick<ZoomPagerMetrics, 'doubleTapZoom'>,
  options: {readonly centers?: boolean} = {},
): ZoomState {
  if (zoom.s > 1.01) return {s: 1, x: 0, y: 0};
  const s = metrics.doubleTapZoom;
  const b = zoomBounds(content, viewport, s);
  const px = point.x - viewport.width / 2;
  const py = point.y - viewport.height / 2;
  // centers: the tapped point to the centre (zoom(to:) a box centred on it); else it stays under the finger.
  const k = options.centers === true ? -s : 1 - s;
  return {s, x: zoomClamp(px * k, -b.x, b.x), y: zoomClamp(py * k, -b.y, b.y)};
}

/**
 * UIScrollView's deceleration rates: the share of a glide's velocity kept per millisecond (`normal` 0.998, `fast` 0.99,
 * as `UIScrollView.DecelerationRate`). The pager's `decelerationRate` picks one; `fast` is the default (Photos').
 */
export const ZOOM_DECELERATION_RATES = {normal: 0.998, fast: 0.99} as const;

/** The edge spring of a glide past the bounds: critically damped, ω per ms (k = 300/s², the pager's drag spring). */
export const ZOOM_GLIDE_SPRING = 0.0173;

/** A glide stops below this speed (dp/ms) inside the bounds, and past them within half a dp of the edge. */
export const ZOOM_GLIDE_STOP = 0.01;

/** One axis of a zoomed pan's release glide: the offset (dp) and its velocity (dp/ms). */
export interface ZoomGlideAxis {
  readonly x: number;
  readonly v: number;
  /** The glide on this axis has come to rest. */
  readonly done: boolean;
}

/**
 * The start of a zoomed pan's release glide on one axis (UIScrollView's): the release velocity, except on an axis whose
 * content fits (bounds 0: nothing to scroll, so no glide, only the spring back from a rubber-banded drag). Released past an
 * edge, the content was moving at `rubber` of the finger's speed (the pan's rubber band), so the spring starts at that.
 */
export function zoomGlideStart(
  x: number,
  v: number,
  bound: number,
  rubber = 1,
): ZoomGlideAxis {
  const outside = x < -bound || x > bound;
  const velocity =
    bound < 0.5 ? 0 : Math.max(-8, Math.min(8, outside ? v * rubber : v));
  return {x, v: velocity, done: false};
}

/**
 * One step (`dtMs`) of a zoomed pan's release glide on one axis, UIScrollView's: inside [-bound, bound] the velocity decays
 * by `rate` per ms (the offset moves by v·(rateᵗ − 1)/ln rate); past an edge a critically damped spring brings it back to
 * the edge (a fling that reaches an edge glides past it and springs back; a release already past it springs back with its
 * velocity). Integrated in steps of at most 4 ms, so every frame rate lands on the same path.
 */
export function zoomGlideStep(
  axis: ZoomGlideAxis,
  bound: number,
  rate: number,
  dtMs: number,
): ZoomGlideAxis {
  if (axis.done) return axis;
  let {x, v} = axis;
  const lo = -bound;
  const hi = bound;
  const steps = Math.max(1, Math.ceil(dtMs / 4));
  const h = dtMs / steps;
  const ln = Math.log(rate);
  for (let i = 0; i < steps; i += 1) {
    if (x >= lo && x <= hi) {
      const kept = Math.pow(rate, h);
      x += (v * (kept - 1)) / ln;
      v *= kept;
    } else {
      const edge = x < lo ? lo : hi;
      const before = x - edge;
      v +=
        (-ZOOM_GLIDE_SPRING * ZOOM_GLIDE_SPRING * before -
          2 * ZOOM_GLIDE_SPRING * v) *
        h;
      x += v * h;
      // Back at the edge from outside: the spring has done its work (never carried on into the content).
      if ((x - edge) * before <= 0) {
        x = edge;
        v = 0;
      }
    }
  }
  const inside = x >= lo && x <= hi;
  if (inside && Math.abs(v) < ZOOM_GLIDE_STOP) return {x, v: 0, done: true};
  if (!inside) {
    const edge = x < lo ? lo : hi;
    if (Math.abs(x - edge) < 0.5 && Math.abs(v) < ZOOM_GLIDE_STOP)
      return {x: edge, v: 0, done: true};
  }
  return {x, v, done: false};
}

/** A zoomed pan step from where it started: rubber-banded past the bounds. */
export function zoomPan(
  start: ZoomPoint,
  delta: ZoomPoint,
  zoom: ZoomState,
  content: ZoomSize,
  viewport: ZoomSize,
  metrics: Pick<ZoomPagerMetrics, 'rubber'>,
): ZoomState {
  const b = zoomBounds(content, viewport, zoom.s);
  return {
    s: zoom.s,
    x: zoomRubber(start.x + delta.x, -b.x, b.x, metrics.rubber),
    y: zoomRubber(start.y + delta.y, -b.y, b.y, metrics.rubber),
  };
}

/** The strip's x at rest on `index` (`dir` −1 under RTL: the next page is on the left). */
export function pagerStripAt(
  index: number,
  width: number,
  dir: 1 | -1,
): number {
  return -index * width * dir;
}

/** The strip's x while paging: following the finger, rubber-banded past the first and last page. */
export function pagerDrag(
  input: {index: number; count: number; dx: number; width: number; dir: 1 | -1},
  metrics: Pick<ZoomPagerMetrics, 'rubber'>,
): number {
  const {index, count, dx, width, dir} = input;
  const atEnd =
    (index === 0 && dx * dir > 0) || (index === count - 1 && dx * dir < 0);
  return pagerStripAt(index, width, dir) + (atEnd ? dx * metrics.rubber : dx);
}

/** The page a paging release settles on: one forward or back past the share of the width or on a fling (vx dp/ms), clamped. */
export function pagerRelease(
  input: {
    index: number;
    count: number;
    dx: number;
    vx: number;
    width: number;
    dir: 1 | -1;
  },
  metrics: Pick<ZoomPagerMetrics, 'pageShare' | 'pageFling'>,
): number {
  const {index, count, dx, vx, width, dir} = input;
  const forward =
    dx * dir < -width * metrics.pageShare || vx * dir < -metrics.pageFling;
  const back =
    dx * dir > width * metrics.pageShare || vx * dir > metrics.pageFling;
  return zoomClamp(
    forward ? index + 1 : back ? index - 1 : index,
    0,
    Math.max(0, count - 1),
  );
}

/** A zoomed pan released past its edge by the share of the width (in rubber-banded travel) turns the page; else null. */
export function panPageTurn(
  input: {
    zoom: ZoomState;
    content: ZoomSize;
    viewport: ZoomSize;
    index: number;
    count: number;
    dir: 1 | -1;
  },
  metrics: Pick<ZoomPagerMetrics, 'panPageShare' | 'rubber'>,
): number | null {
  const {zoom, content, viewport, index, count, dir} = input;
  const b = zoomBounds(content, viewport, zoom.s);
  const over = zoom.x - zoomClamp(zoom.x, -b.x, b.x);
  if (Math.abs(over) <= viewport.width * metrics.panPageShare * metrics.rubber)
    return null;
  const target = over * dir > 0 ? index - 1 : index + 1;
  return target >= 0 && target < count ? target : null;
}

/** What a vertical release at 1× does: dismiss (down past the line or a fling), swipe-up (up past half, or a fling), or nothing. */
export function verticalRelease(
  input: {dy: number; vy: number},
  metrics: Pick<ZoomPagerMetrics, 'dismissDistance' | 'dismissFling'>,
): 'dismiss' | 'up' | 'none' {
  const {dy, vy} = input;
  if (dy > 0)
    return dy > metrics.dismissDistance || vy > metrics.dismissFling
      ? 'dismiss'
      : 'none';
  return -dy > metrics.dismissDistance / 2 || vy < -metrics.dismissFling
    ? 'up'
    : 'none';
}

/** The dismiss drag's vertical position: down follows the finger, up is rubber-banded. */
export function dismissDragY(
  dy: number,
  metrics: Pick<ZoomPagerMetrics, 'rubber'>,
): number {
  return dy > 0 ? dy : dy * metrics.rubber;
}

/**
 * The dismiss drag's horizontal position: it follows the finger; with `downOrRight` the leading side (left; right under
 * RTL, `dir` -1) is rubber-banded.
 */
export function dismissDragX(
  dx: number,
  input: {directions?: ZoomDismissDirections; dir: 1 | -1},
  metrics: Pick<ZoomPagerMetrics, 'rubber'>,
): number {
  return input.directions !== 'downOrRight' || dx * input.dir > 0
    ? dx
    : dx * metrics.rubber;
}

/**
 * The dismiss drag's progress, 0 in place to 1 at a viewport's height of travel: down, or with `downOrRight` the larger
 * of down and toward the trailing side.
 */
export function dismissProgressOf(
  dragY: number,
  viewportHeight: number,
  toward?: {dragX: number; dir: 1 | -1; directions?: ZoomDismissDirections},
): number {
  const travel =
    toward && toward.directions === 'downOrRight'
      ? Math.max(dragY, toward.dragX * toward.dir)
      : dragY;
  return viewportHeight > 0 ? zoomClamp(travel / viewportHeight, 0, 1) : 0;
}

/**
 * The axis a dismiss drag runs on, decided by its first move past the slop (when zoomPagerMode chose 'dismiss'): a start
 * toward the trailing side closes only that way, a downward start only downward — so a drag that starts down and drifts
 * sideways can never close the picture as a right swipe.
 */
export type ZoomDismissAxis = 'down' | 'trailing';

export function dismissAxisOf(input: {
  dx: number;
  dy: number;
}): ZoomDismissAxis {
  return Math.abs(input.dx) > Math.abs(input.dy) ? 'trailing' : 'down';
}

/**
 * A released dismiss drag, on its axis (`axis`, from dismissAxisOf at its start; without one, the release's dominant
 * direction): down — dismiss past the line or flung down; toward the trailing side (with `downOrRight` only) — past
 * dismissDistanceRight (else dismissDistance) or flung that way, the trailing travel (or speed) still dominant at release;
 * otherwise it springs back.
 */
export function dismissRelease(
  input: {
    dx: number;
    dy: number;
    vx: number;
    vy: number;
    dir: 1 | -1;
    directions?: ZoomDismissDirections;
    axis?: ZoomDismissAxis;
  },
  metrics: Pick<
    ZoomPagerMetrics,
    | 'dismissDistance'
    | 'dismissFling'
    | 'dismissDistanceRight'
    | 'dismissFlingRight'
  >,
): 'dismiss' | 'none' {
  const {dx, dy, vx, vy, dir} = input;
  const axis = input.axis ?? dismissAxisOf(input);
  if (axis === 'down')
    return dy > metrics.dismissDistance || vy > metrics.dismissFling
      ? 'dismiss'
      : 'none';
  if (input.directions !== 'downOrRight') return 'none';
  const line =
    metrics.dismissDistanceRight && metrics.dismissDistanceRight > 0
      ? metrics.dismissDistanceRight
      : metrics.dismissDistance;
  const fling =
    metrics.dismissFlingRight && metrics.dismissFlingRight > 0
      ? metrics.dismissFlingRight
      : metrics.dismissFling;
  const along = dx * dir,
    speed = vx * dir;
  return (along > line && along > Math.abs(dy)) ||
    (speed > fling && speed > Math.abs(vy))
    ? 'dismiss'
    : 'none';
}

/**
 * The first gesture a one-finger move past the slop starts: pan when zoomed, else page (horizontal) or dismiss/up
 * (vertical); with `downOrRight` a horizontal move toward the trailing side (`dir`: 1, or -1 under RTL) dismisses too
 * where no page lies that way (on the first page, `index` 0): a move that way from a later page still goes back a page.
 */
export function zoomPagerMode(input: {
  dx: number;
  dy: number;
  zoomed: boolean;
  directions?: ZoomDismissDirections;
  dir?: 1 | -1;
  index?: number;
}): 'pan' | 'page' | 'dismiss' | 'up' {
  if (input.zoomed) return 'pan';
  if (Math.abs(input.dx) > Math.abs(input.dy))
    return input.directions === 'downOrRight' &&
      input.dx * (input.dir ?? 1) > 0 &&
      (input.index ?? 0) <= 0
      ? 'dismiss'
      : 'page';
  return input.dy > 0 ? 'dismiss' : 'up';
}

// The platform layer's declarations: the names stay exported here for one build.
export type {
  ZoomPoint,
  ZoomState,
  ZoomSize,
  ZoomDismissDirections,
  ZoomPagerMetrics,
  NativeZoomPagerHandle,
  NativeZoomPagerProps,
} from '../../../platform/src/index';
