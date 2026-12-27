// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/recycler/geometry.ts
 * @input Row heights (exact, measured or estimated), the scroll offset, the viewport, the scroll velocity
 * @output Pure arithmetic for the recycling engine: prefix offsets, the row at an offset, the visible rows, the live
 *   window (visible rows plus a draw distance that leans in the direction of travel) and the sticky row that owns the top
 * @position The model of the internal recycling engine (internal/recycler/Recycler); no React and no React Native, so
 *   the arithmetic is tested on its own and copied verbatim into benchmark screens.
 */

/** An inclusive run of rows; `last < first` when empty. */
export interface RowExtent {
  readonly first: number;
  readonly last: number;
}

export const EMPTY_EXTENT: RowExtent = {first: 0, last: -1};

/** Offsets of every row's top edge plus the total height at the end (`offsets[rows]`). */
export function prefixOffsets(
  count: number,
  heightOf: (row: number) => number,
): Float64Array {
  const out = new Float64Array(count + 1);
  for (let row = 0; row < count; row += 1) {
    out[row + 1] = out[row]! + Math.max(0, heightOf(row));
  }
  return out;
}

/** The row whose span holds `y` (clamped to the rows; 0 with no rows). Binary search over the offsets. */
export function rowAtOffset(offsets: Float64Array, y: number): number {
  const rows = offsets.length - 1;
  if (rows <= 0) {
    return 0;
  }
  let low = 0;
  let high = rows - 1;
  while (low < high) {
    const mid = Math.floor((low + high + 1) / 2);
    if (offsets[mid]! <= y) {
      low = mid;
    } else {
      high = mid - 1;
    }
  }
  return low;
}

/** Rows that meet [top, bottom) (at least one row when there are rows and the span is not empty). */
export function rowsBetween(
  offsets: Float64Array,
  top: number,
  bottom: number,
): RowExtent {
  const rows = offsets.length - 1;
  if (rows <= 0 || bottom <= top) {
    return EMPTY_EXTENT;
  }
  const first = rowAtOffset(offsets, Math.max(0, top));
  // `bottom` is exclusive: a row starting exactly at the bottom edge is not visible.
  const last = rowAtOffset(offsets, Math.max(0, bottom - 0.5));
  return {first, last: Math.max(first, last)};
}

/** How far ahead and behind the viewport rows are drawn, in points. */
export interface DrawDistance {
  readonly before: number;
  readonly after: number;
}

export interface DrawPolicy {
  /** Fixed draw distance each way, in viewports (List's `overscan`); unset: adaptive. */
  readonly fixedViewports?: number | undefined;
  /** Adaptive: draw distance each way at rest, in viewports (default 1: `REST_VIEWPORTS`). */
  readonly restViewports?: number | undefined;
  /** Adaptive: the least drawn each way at rest, in points (default 900: `REST_MIN_POINTS`). */
  readonly restMinPoints?: number | undefined;
  /** Adaptive: how far ahead of a moving scroll to draw, in seconds of travel (default 0.25 s: `LEAD_SECONDS`). */
  readonly leadSeconds?: number | undefined;
  /** Adaptive: the most drawn ahead, in viewports (default 2: `MAX_AHEAD_VIEWPORTS`). */
  readonly maxAheadViewports?: number | undefined;
  /**
   * The most the draw distance may grow from one render to the next, in viewports (unset: no limit). Spreads the rows
   * a scroll start or a direction change adds over several frames, so no single frame mounts or recycles a batch.
   */
  readonly maxGrowthViewports?: number | undefined;
}

/**
 * The adaptive window: a viewport each way at rest, at least the travel of a fast fling until its first window tick lands.
 *
 * A window tick (a scroll event asks for rows the window lacks; JS renders them; the native side mounts them) lands on
 * screen some frames after its event, and the scroll keeps moving meanwhile. At rest no tick is pending, so the rows
 * drawn each way must cover the travel of a fling that starts from rest until its first tick lands. That first tick
 * draws the rows from the rest distance out to the lead, whose cap is in viewports, so its time, and the travel it must
 * cover, grow with the viewport: hence a viewport each way (`restViewports`). On a short list the floor rules
 * (`restMinPoints`): the travel at the velocity clamp (8,000 pt/s) over the slowest first tick measured on the platform.
 * The defaults are iOS's (a first tick lands within ~0.11 s: 900 pt; 0.25 s / 2 viewports ahead keeps up while moving);
 * a platform whose ticks land later passes its own floor and lead (List on Android: 1,200 pt, 0.35 s / 3 viewports).
 * Measured to row 1,200 and back (7,000 pt/s flings 1.1 s apart; 20,000 pt/s flings from rest 0.35 s apart; iOS 26.2
 * simulator, a page's 386 pt list and a full-screen 874 pt one): the previous fixed 0.3 viewport / 360 pt at rest left
 * empty bands of up to 333 pt on fast flings from rest (up to 219 pt over 11 frames full-screen).
 */

/** The least drawn each way at rest (see `DrawPolicy.restMinPoints`). */
export const REST_MIN_POINTS = 900;

/** Draw distance each way at rest, in viewports (see `DrawPolicy.restViewports`). */
export const REST_VIEWPORTS = 1;

/** Seconds of travel drawn ahead of a moving scroll (see `DrawPolicy.leadSeconds`). */
export const LEAD_SECONDS = 0.25;

/** The most drawn ahead of a moving scroll, in viewports (see `DrawPolicy.maxAheadViewports`). */
export const MAX_AHEAD_VIEWPORTS = 2;

/** `next` with each side grown by at most `cap` points over `previous` (shrinking is immediate). */
export function limitGrowth(
  previous: DrawDistance | null,
  next: DrawDistance,
  cap: number | undefined,
): DrawDistance {
  if (
    previous === null ||
    cap === undefined ||
    !Number.isFinite(cap) ||
    cap <= 0
  ) {
    return next;
  }
  return {
    before: Math.min(next.before, previous.before + cap),
    after: Math.min(next.after, previous.after + cap),
  };
}

/**
 * The draw distance for a scroll moving at `velocity` points per second (positive = down/forward). Fixed: the same
 * each way. Adaptive (default): a viewport each way at rest (at least `restMinPoints`), and while moving `leadSeconds`
 * of travel ahead (at most `maxAheadViewports`, never less than the rest distance) and half the rest distance behind, so the
 * rows the scroll is about to show are drawn before the native scroll reaches them.
 */
export function drawDistance(
  viewport: number,
  velocity: number,
  policy: DrawPolicy = {},
): DrawDistance {
  if (
    policy.fixedViewports !== undefined &&
    Number.isFinite(policy.fixedViewports)
  ) {
    const each = viewport * Math.max(0, policy.fixedViewports);
    return {before: each, after: each};
  }
  const rest = Math.max(
    viewport * Math.max(0, policy.restViewports ?? REST_VIEWPORTS),
    Math.max(0, policy.restMinPoints ?? REST_MIN_POINTS),
  );
  const speed = Math.abs(velocity);
  if (!Number.isFinite(speed) || speed < 1) {
    return {before: rest, after: rest};
  }
  const ahead = Math.max(
    rest,
    Math.min(
      viewport * (policy.maxAheadViewports ?? MAX_AHEAD_VIEWPORTS),
      speed * (policy.leadSeconds ?? LEAD_SECONDS),
    ),
  );
  const behind = rest / 2;
  return velocity > 0
    ? {before: behind, after: ahead}
    : {before: ahead, after: behind};
}

/**
 * The draw distance while a screen reader runs: never under the rest distance on either side, whatever the velocity.
 * A screen reader moves through rows that are on screen and scrolls a page (at most one viewport: TalkBack's
 * ACTION_SCROLL_FORWARD / BACKWARD, VoiceOver's three-finger swipe) when it reaches the edge, so the row it has focused
 * is in the viewport before that scroll and at most a viewport behind it after. A viewport (at least the floor) kept on
 * both sides therefore keeps the focused row live in its slot through the scroll: its view is never handed to another
 * row (RecyclerView keeps its accessibility-focused item for the same reason), and the screen reader moves on from it
 * to the next row instead of starting over at the top of the screen. While moving the lead still grows ahead.
 */
export function screenReaderDistance(
  distance: DrawDistance,
  viewport: number,
  policy: DrawPolicy = {},
): DrawDistance {
  const rest = drawDistance(viewport, 0, policy);
  return {
    before: Math.max(distance.before, rest.before),
    after: Math.max(distance.after, rest.after),
  };
}

/** The live rows: those that meet the viewport grown by the draw distance. */
export function liveExtent(
  offsets: Float64Array,
  scrollY: number,
  viewport: number,
  distance: DrawDistance,
): RowExtent {
  return rowsBetween(
    offsets,
    scrollY - distance.before,
    scrollY + viewport + distance.after,
  );
}

/** Seconds of travel behind a moving scroll that rows already drawn stay drawn (see `keepDistance`). */
export const KEEP_BEHIND_SECONDS = 0.1;

/**
 * How far behind a moving scroll rows that are already drawn stay drawn, in points: `seconds` of travel at the current
 * speed (at most the lead distance), 0 at rest. A fling that reverses then finds the rows it comes back to still
 * drawn: a reversal reaches them before a window tick can draw them (a tick lands a few frames after its scroll event;
 * 0.1 s at 7,000 pt/s is 700 pt), while a slow scroll keeps about what it kept before (240 pt at 2,400 pt/s).
 */
export function keepDistance(
  distance: DrawDistance,
  velocity: number,
  seconds: number = KEEP_BEHIND_SECONDS,
): number {
  const speed = Math.abs(velocity);
  if (!Number.isFinite(speed) || speed < 1) {
    return 0;
  }
  return Math.min(
    Math.max(distance.before, distance.after),
    speed * Math.max(0, seconds),
  );
}

/**
 * `window` grown by the rows of `previous` (the rows drawn last render) that are within `keep` points of the viewport.
 * Only rows already drawn are kept (none is added), and only when `previous` meets or touches `window`, so a scroll
 * keeps the rows it passed instead of recycling them the moment they fall behind the lean of the draw distance.
 */
export function keepDrawn(
  offsets: Float64Array,
  scrollY: number,
  viewport: number,
  window: RowExtent,
  previous: RowExtent,
  keep: number,
): RowExtent {
  if (
    keep <= 0 ||
    window.last < window.first ||
    previous.last < previous.first
  ) {
    return window;
  }
  if (previous.last < window.first - 1 || previous.first > window.last + 1) {
    return window;
  }
  const zone = rowsBetween(offsets, scrollY - keep, scrollY + viewport + keep);
  if (zone.last < zone.first) {
    return window;
  }
  return {
    first: Math.min(window.first, Math.max(previous.first, zone.first)),
    last: Math.max(window.last, Math.min(previous.last, zone.last)),
  };
}

/** True when `row` is in `extent`. */
export function inExtent(extent: RowExtent, row: number): boolean {
  return row >= extent.first && row <= extent.last;
}

/**
 * The sticky row that owns the top edge at `scrollY`: the last sticky index whose top is at or above the edge (the
 * section the first visible row belongs to); -1 when none. `stickyRows` is sorted ascending.
 */
export function stickyAt(
  stickyRows: readonly number[],
  offsets: Float64Array,
  scrollY: number,
): number {
  let owner = -1;
  for (const row of stickyRows) {
    if (row >= offsets.length - 1) {
      break;
    }
    if (offsets[row]! <= scrollY) {
      owner = row;
    } else {
      break;
    }
  }
  return owner;
}

/**
 * A sticky row's pin: the scroll offsets over which it follows the top edge (`from` → `to`) and how far it travels.
 * It sits in place until the edge reaches its top, then moves down with the edge until the next sticky row pushes it
 * out (the next row's top minus its own height). Driven by the native scroll value on the UI thread; JS only sets the
 * range when the rows' offsets change.
 */
export function stickyRange(
  stickyRows: readonly number[],
  offsets: Float64Array,
  row: number,
): {from: number; to: number} {
  const top = offsets[row] ?? 0;
  const height = (offsets[row + 1] ?? top) - top;
  const at = stickyRows.indexOf(row);
  const next = at >= 0 && at + 1 < stickyRows.length ? stickyRows[at + 1]! : -1;
  const to =
    next >= 0 && next < offsets.length - 1
      ? Math.max(top, offsets[next]! - height)
      : top + 1e7;
  return {from: top, to};
}
