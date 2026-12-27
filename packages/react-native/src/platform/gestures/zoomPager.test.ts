// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The zoomable pager's rules (platform/gestures/zoomPager), which both native views port and the drawn pager uses. Pinch
 * cannot be scripted on the iOS simulator, so the pinch maths is checked here: the content point under the fingers stays
 * under them through the pinch (zoom about the focal point, and follow the fingers as they move), the scale stays within
 * its slack, a settle clamps the scale and the pan, a double tap keeps the tapped point in place, and the paging,
 * pan-past-the-edge and dismiss releases follow the Gallery's thresholds (including RTL).
 */
import {
  dismissDragX,
  dismissDragY,
  dismissProgressOf,
  dismissAxisOf,
  dismissRelease,
  doubleTapZoom,
  pagerDrag,
  pagerRelease,
  pagerStripAt,
  panPageTurn,
  pinchAnchor,
  pinchZoom,
  verticalRelease,
  zoomBounds,
  zoomPagerMode,
  zoomPan,
  zoomRubber,
  zoomSettle,
  zoomGlideStart,
  zoomGlideStep,
  ZOOM_DECELERATION_RATES,
  type ZoomGlideAxis,
  type ZoomPagerMetrics,
  type ZoomState,
} from './zoomPager';

const metrics: ZoomPagerMetrics = {
  zoomMax: 4,
  doubleTapZoom: 2.5,
  pinchSlack: 0.6,
  rubber: 0.35,
  pageShare: 0.18,
  pageFling: 0.45,
  dismissDistance: 96,
  dismissFling: 0.6,
  panPageShare: 0.22,
  dragMinScale: 0.55,
  slop: 8,
  doubleTapMs: 260,
  pageMs: 300,
  zoomMs: 250,
};
const viewport = {width: 400, height: 800};
const content = {width: 400, height: 300};

/** Where content point `anchor` (at 1×, from the page centre) is drawn in the viewport under `zoom`. */
const drawnAt = (anchor: {x: number; y: number}, zoom: ZoomState) => ({
  x: viewport.width / 2 + zoom.x + anchor.x * zoom.s,
  y: viewport.height / 2 + zoom.y + anchor.y * zoom.s,
});

describe('pinch', () => {
  it('keeps the content point under the fingers there as they spread and move, from any starting zoom', () => {
    for (const start of [
      {s: 1, x: 0, y: 0},
      {s: 2, x: -120, y: 40},
      {s: 3.2, x: 300, y: -200},
    ]) {
      const mid0 = {x: 140, y: 500};
      const anchor = pinchAnchor(mid0, viewport, start);
      // The anchor is where the fingers started.
      expect(drawnAt(anchor, start).x).toBeCloseTo(mid0.x, 6);
      expect(drawnAt(anchor, start).y).toBeCloseTo(mid0.y, 6);
      for (const [spread, mid] of [
        [150, {x: 140, y: 500}],
        [260, {x: 180, y: 470}],
        [90, {x: 100, y: 520}],
      ] as const) {
        const zoom = pinchZoom(
          {s0: start.s, spread0: 120, spread, anchor, mid, viewport},
          metrics,
        );
        const unclamped = (start.s * spread) / 120;
        if (
          unclamped > 1 - metrics.pinchSlack / 2 &&
          unclamped < metrics.zoomMax + metrics.pinchSlack * 2
        ) {
          expect(zoom.s).toBeCloseTo(unclamped, 6);
        }
        expect(drawnAt(anchor, zoom).x).toBeCloseTo(mid.x, 6);
        expect(drawnAt(anchor, zoom).y).toBeCloseTo(mid.y, 6);
      }
    }
  });

  it('stays within the slack: half of it under 1×, twice it over the maximum', () => {
    const anchor = {x: 0, y: 0};
    const mid = {x: 200, y: 400};
    expect(
      pinchZoom(
        {s0: 1, spread0: 200, spread: 10, anchor, mid, viewport},
        metrics,
      ).s,
    ).toBeCloseTo(0.7);
    expect(
      pinchZoom(
        {s0: 4, spread0: 100, spread: 1000, anchor, mid, viewport},
        metrics,
      ).s,
    ).toBeCloseTo(5.2);
    expect(
      pinchZoom({s0: 1, spread0: 0, spread: 2, anchor, mid, viewport}, metrics)
        .s,
    ).toBe(2);
  });
});

describe('settle, double tap and pan', () => {
  it('a settle clamps the scale to [1, max] (1× re-centres) and the offset to the bounds, scaled with it', () => {
    expect(
      zoomSettle({s: 0.7, x: 30, y: 10}, content, viewport, metrics),
    ).toEqual({s: 1, x: 0, y: 0});
    const over = zoomSettle(
      {s: 5, x: 1000, y: -1000},
      content,
      viewport,
      metrics,
    );
    const b = zoomBounds(content, viewport, 4);
    expect(over).toEqual({s: 4, x: b.x, y: -b.y});
    expect(b).toEqual({x: 600, y: 200});
    const inside = zoomSettle({s: 2, x: 100, y: 0}, content, viewport, metrics);
    expect(inside).toEqual({s: 2, x: 100, y: 0});
  });

  it('a double tap zooms in keeping the tapped point where it was (clamped), and zooms back out when zoomed', () => {
    const point = {x: 250, y: 420};
    const zoom = doubleTapZoom(
      {s: 1, x: 0, y: 0},
      point,
      content,
      viewport,
      metrics,
    );
    expect(zoom.s).toBe(2.5);
    const anchor = pinchAnchor(point, viewport, {s: 1, x: 0, y: 0});
    expect(drawnAt(anchor, zoom).x).toBeCloseTo(point.x, 6);
    // Vertically the zoomed page (750 dp) still fits the viewport (800 dp): it stays centred.
    expect(zoom.y).toBeCloseTo(0, 9);
    const tall = {width: 400, height: 600};
    const zoomTall = doubleTapZoom(
      {s: 1, x: 0, y: 0},
      point,
      tall,
      viewport,
      metrics,
    );
    expect(drawnAt(anchor, zoomTall).y).toBeCloseTo(point.y, 6);
    // Near an edge the page does not leave a gap: the offset is clamped.
    const edge = doubleTapZoom(
      {s: 1, x: 0, y: 0},
      {x: 0, y: 0},
      content,
      viewport,
      metrics,
    );
    expect(edge.x).toBe(zoomBounds(content, viewport, 2.5).x);
    expect(edge.y).toBeCloseTo(0, 9);
    expect(doubleTapZoom(zoom, point, content, viewport, metrics)).toEqual({
      s: 1,
      x: 0,
      y: 0,
    });
  });

  it('a zoomed pan follows the finger inside the bounds and is rubber-banded past them', () => {
    const zoom = {s: 2, x: 0, y: 0};
    expect(
      zoomPan({x: 0, y: 0}, {x: 150, y: 0}, zoom, content, viewport, metrics),
    ).toEqual({s: 2, x: 150, y: 0});
    expect(
      zoomPan({x: 0, y: 0}, {x: 600, y: 100}, zoom, content, viewport, metrics),
    ).toEqual({s: 2, x: 200 + 400 * 0.35, y: 100 * 0.35});
    expect(zoomRubber(-10, 0, 5, 0.5)).toBe(-5);
  });
});

describe('paging', () => {
  it('rests the strip a page per item (mirrored under RTL) and rubber-bands past the first and last page', () => {
    expect(pagerStripAt(2, 400, 1)).toBe(-800);
    expect(pagerStripAt(2, 400, -1)).toBe(800);
    expect(
      pagerDrag({index: 0, count: 5, dx: 100, width: 400, dir: 1}, metrics),
    ).toBeCloseTo(35);
    expect(
      pagerDrag({index: 2, count: 5, dx: 100, width: 400, dir: 1}, metrics),
    ).toBe(-700);
    expect(
      pagerDrag({index: 4, count: 5, dx: -100, width: 400, dir: 1}, metrics),
    ).toBeCloseTo(-1600 - 35);
    // RTL: the first page's end is to the left.
    expect(
      pagerDrag({index: 0, count: 5, dx: -100, width: 400, dir: -1}, metrics),
    ).toBeCloseTo(-35);
  });

  it('turns past the share of the width or on a fling, one page at most, clamped; RTL turns the other way', () => {
    const at = {index: 2, count: 5, width: 400};
    expect(pagerRelease({...at, dx: -80, vx: 0, dir: 1}, metrics)).toBe(3);
    expect(pagerRelease({...at, dx: -60, vx: 0, dir: 1}, metrics)).toBe(2);
    expect(pagerRelease({...at, dx: -20, vx: -0.6, dir: 1}, metrics)).toBe(3);
    expect(pagerRelease({...at, dx: 80, vx: 0, dir: 1}, metrics)).toBe(1);
    expect(pagerRelease({...at, dx: -80, vx: 0, dir: -1}, metrics)).toBe(1);
    expect(
      pagerRelease(
        {index: 4, count: 5, width: 400, dx: -200, vx: -2, dir: 1},
        metrics,
      ),
    ).toBe(4);
  });

  it('a zoomed pan released well past an edge turns the page toward it; short of the share it does not', () => {
    const zoom = (x: number) => ({s: 2, x, y: 0});
    const b = zoomBounds(content, viewport, 2).x;
    const share = viewport.width * metrics.panPageShare * metrics.rubber;
    const input = {content, viewport, index: 2, count: 5, dir: 1 as const};
    expect(panPageTurn({...input, zoom: zoom(b + share + 1)}, metrics)).toBe(1);
    expect(panPageTurn({...input, zoom: zoom(-b - share - 1)}, metrics)).toBe(
      3,
    );
    expect(
      panPageTurn({...input, zoom: zoom(b + share - 1)}, metrics),
    ).toBeNull();
    expect(
      panPageTurn({...input, index: 0, zoom: zoom(b + share + 1)}, metrics),
    ).toBeNull();
    expect(
      panPageTurn({...input, dir: -1, zoom: zoom(b + share + 1)}, metrics),
    ).toBe(3);
  });
});

describe('dismiss and the first move', () => {
  it('releases down past the line or on a fling as dismiss, up past half (or a fling) as swipe-up', () => {
    expect(verticalRelease({dy: 100, vy: 0}, metrics)).toBe('dismiss');
    expect(verticalRelease({dy: 40, vy: 0.7}, metrics)).toBe('dismiss');
    expect(verticalRelease({dy: 40, vy: 0.2}, metrics)).toBe('none');
    expect(verticalRelease({dy: -50, vy: 0}, metrics)).toBe('up');
    expect(verticalRelease({dy: -20, vy: -0.7}, metrics)).toBe('up');
    expect(verticalRelease({dy: -20, vy: 0}, metrics)).toBe('none');
    expect(dismissDragY(-40, metrics)).toBeCloseTo(-14);
    expect(dismissDragY(40, metrics)).toBe(40);
    expect(dismissProgressOf(400, 800)).toBe(0.5);
    expect(dismissProgressOf(-10, 800)).toBe(0);
  });

  it('decides pan when zoomed, else page for a horizontal move and dismiss or up for a vertical one', () => {
    expect(zoomPagerMode({dx: 30, dy: 2, zoomed: true})).toBe('pan');
    expect(zoomPagerMode({dx: 30, dy: 2, zoomed: false})).toBe('page');
    expect(zoomPagerMode({dx: 3, dy: 20, zoomed: false})).toBe('dismiss');
    expect(zoomPagerMode({dx: 3, dy: -20, zoomed: false})).toBe('up');
  });
});

describe("dismiss toward the trailing side ('downOrRight')", () => {
  const right = {directions: 'downOrRight' as const};
  it('a horizontal move toward the trailing side dismisses at 1x; toward the leading side it still pages; zoomed pans; RTL mirrors', () => {
    expect(
      zoomPagerMode({dx: 30, dy: 2, zoomed: false, ...right, dir: 1}),
    ).toBe('dismiss');
    expect(
      zoomPagerMode({dx: -30, dy: 2, zoomed: false, ...right, dir: 1}),
    ).toBe('page');
    expect(zoomPagerMode({dx: 30, dy: 2, zoomed: true, ...right, dir: 1})).toBe(
      'pan',
    );
    expect(
      zoomPagerMode({dx: -30, dy: 2, zoomed: false, ...right, dir: -1}),
    ).toBe('dismiss');
    expect(
      zoomPagerMode({dx: 30, dy: 2, zoomed: false, ...right, dir: -1}),
    ).toBe('page');
    // Default (and older callers): down only.
    expect(zoomPagerMode({dx: 30, dy: 2, zoomed: false, dir: 1})).toBe('page');
    // With several pages, only the first page dismisses that way: from a later page the move goes back a page.
    expect(
      zoomPagerMode({dx: 30, dy: 2, zoomed: false, ...right, dir: 1, index: 0}),
    ).toBe('dismiss');
    expect(
      zoomPagerMode({dx: 30, dy: 2, zoomed: false, ...right, dir: 1, index: 2}),
    ).toBe('page');
    expect(
      zoomPagerMode({
        dx: -30,
        dy: 2,
        zoomed: false,
        ...right,
        dir: -1,
        index: 1,
      }),
    ).toBe('page');
    expect(
      zoomPagerMode({dx: 3, dy: 20, zoomed: false, ...right, dir: 1}),
    ).toBe('dismiss');
  });
  it('the drag follows the finger toward the trailing side and is rubber-banded toward the leading one', () => {
    expect(dismissDragX(50, {...right, dir: 1}, metrics)).toBe(50);
    expect(dismissDragX(-40, {...right, dir: 1}, metrics)).toBeCloseTo(-14);
    expect(dismissDragX(-40, {...right, dir: -1}, metrics)).toBe(-40);
    expect(dismissDragX(-40, {dir: 1}, metrics)).toBe(-40); // down only: free
  });
  it('progress is the larger of down and trailing travel over a viewport height', () => {
    expect(dismissProgressOf(100, 800, {dragX: 400, dir: 1, ...right})).toBe(
      0.5,
    );
    expect(dismissProgressOf(400, 800, {dragX: 100, dir: 1, ...right})).toBe(
      0.5,
    );
    expect(dismissProgressOf(0, 800, {dragX: -400, dir: 1, ...right})).toBe(0);
    expect(dismissProgressOf(0, 800, {dragX: -400, dir: -1, ...right})).toBe(
      0.5,
    );
    expect(dismissProgressOf(100, 800, {dragX: 400, dir: 1})).toBe(0.125); // down only
  });
  it('releases past the line or on a fling, down or toward the trailing side; else springs back', () => {
    const m = {
      ...metrics,
      dismissDistance: 96,
      dismissFling: 0.6,
      dismissDistanceRight: 60,
    };
    expect(
      dismissRelease({dx: 70, dy: 0, vx: 0, vy: 0, dir: 1, ...right}, m),
    ).toBe('dismiss');
    expect(
      dismissRelease({dx: 50, dy: 0, vx: 0, vy: 0, dir: 1, ...right}, m),
    ).toBe('none');
    expect(
      dismissRelease({dx: 20, dy: 0, vx: 0.7, vy: 0, dir: 1, ...right}, m),
    ).toBe('dismiss');
    expect(
      dismissRelease({dx: -70, dy: 0, vx: -0.7, vy: 0, dir: 1, ...right}, m),
    ).toBe('none');
    expect(
      dismissRelease({dx: -70, dy: 0, vx: 0, vy: 0, dir: -1, ...right}, m),
    ).toBe('dismiss');
    expect(
      dismissRelease({dx: 0, dy: 100, vx: 0, vy: 0, dir: 1, ...right}, m),
    ).toBe('dismiss');
    expect(dismissRelease({dx: 70, dy: 0, vx: 0, vy: 0, dir: 1}, m)).toBe(
      'none',
    ); // down only
    expect(
      dismissRelease(
        {dx: 70, dy: 0, vx: 0, vy: 0, dir: 1, ...right},
        {...m, dismissDistanceRight: 0},
      ),
    ).toBe('none'); // falls back to 96
  });
  it('doubleTapZoom centers: the tapped point moves to the centre, clamped at the edges (UIScrollView zoom(to:))', () => {
    const vp = {width: 400, height: 800};
    const page = {width: 400, height: 300};
    const m = {...metrics, doubleTapZoom: 2};
    // -0 and 0 are one position.
    const plain = (z: {s: number; x: number; y: number}) => ({
      s: z.s + 0,
      x: z.x + 0,
      y: z.y + 0,
    });
    // A tap 50 right of centre: kept under the finger, x = 50·(1−2) = −50; centred, x = −50·2 = −100 (bounds ±200).
    expect(
      plain(doubleTapZoom({s: 1, x: 0, y: 0}, {x: 250, y: 400}, page, vp, m)),
    ).toEqual({s: 2, x: -50, y: 0});
    expect(
      plain(
        doubleTapZoom({s: 1, x: 0, y: 0}, {x: 250, y: 400}, page, vp, m, {
          centers: true,
        }),
      ),
    ).toEqual({s: 2, x: -100, y: 0});
    // Near the edge the centring stops at the page's edge, as a scroll view's content offset does.
    expect(
      plain(
        doubleTapZoom({s: 1, x: 0, y: 0}, {x: 390, y: 400}, page, vp, m, {
          centers: true,
        }),
      ),
    ).toEqual({s: 2, x: -200, y: 0});
    // Zoomed: back to fit either way.
    expect(
      doubleTapZoom({s: 2, x: -100, y: 0}, {x: 250, y: 400}, page, vp, m, {
        centers: true,
      }),
    ).toEqual({s: 1, x: 0, y: 0});
  });

  it('dismissFlingRight: a viewer with the down fling out of reach keeps the trailing-side flick', () => {
    const m = {
      ...metrics,
      dismissDistance: 1e9,
      dismissFling: 1e9,
      dismissDistanceRight: 60,
      dismissFlingRight: 0.6,
    };
    expect(
      dismissRelease({dx: 20, dy: 0, vx: 0.7, vy: 0, dir: 1, ...right}, m),
    ).toBe('dismiss');
    expect(
      dismissRelease({dx: 0, dy: 20, vx: 0, vy: 0.9, dir: 1, ...right}, m),
    ).toBe('none'); // a down flick stays shut
    expect(
      dismissRelease(
        {dx: 20, dy: 0, vx: 0.7, vy: 0, dir: 1, ...right},
        {...m, dismissFlingRight: 0},
      ),
    ).toBe('none'); // falls back to dismissFling
  });

  it("dismissRelease: the axis is the start's; a downward start never closes as a right swipe, a trailing close needs trailing to dominate", () => {
    const m = {
      dismissDistance: 96,
      dismissFling: 0.5,
      dismissDistanceRight: 64,
    };
    expect(dismissAxisOf({dx: 2, dy: 12})).toBe('down');
    expect(dismissAxisOf({dx: 12, dy: 2})).toBe('trailing');
    // Started down, drifted right past the right line (and flung right): no close; down past its own line still closes.
    expect(
      dismissRelease(
        {dx: 120, dy: 40, vx: 0.9, vy: 0.1, dir: 1, axis: 'down', ...right},
        m,
      ),
    ).toBe('none');
    expect(
      dismissRelease(
        {dx: 120, dy: 110, vx: 0, vy: 0, dir: 1, axis: 'down', ...right},
        m,
      ),
    ).toBe('dismiss');
    // Started toward the trailing side: down travel alone never closes it, and trailing must dominate at release.
    expect(
      dismissRelease(
        {dx: 10, dy: 140, vx: 0, vy: 0.9, dir: 1, axis: 'trailing', ...right},
        m,
      ),
    ).toBe('none');
    expect(
      dismissRelease(
        {dx: 70, dy: 90, vx: 0, vy: 0, dir: 1, axis: 'trailing', ...right},
        m,
      ),
    ).toBe('none');
    expect(
      dismissRelease(
        {dx: 70, dy: 30, vx: 0, vy: 0, dir: 1, axis: 'trailing', ...right},
        m,
      ),
    ).toBe('dismiss');
    expect(
      dismissRelease(
        {dx: 20, dy: 0, vx: 0.7, vy: 0.9, dir: 1, axis: 'trailing', ...right},
        m,
      ),
    ).toBe('none');
    expect(
      dismissRelease(
        {dx: 20, dy: 0, vx: 0.7, vy: 0.2, dir: 1, axis: 'trailing', ...right},
        m,
      ),
    ).toBe('dismiss');
    expect(
      dismissRelease(
        {dx: -70, dy: 10, vx: 0, vy: 0, dir: -1, axis: 'trailing', ...right},
        m,
      ),
    ).toBe('dismiss');
  });
});

describe("the zoomed pan's release glide (UIScrollView)", () => {
  const run = (
    start: ZoomGlideAxis,
    bound: number,
    rate: number,
    frameMs = 16,
  ) => {
    let axis = start;
    let t = 0;
    let peak = start.x;
    while (!axis.done && t < 10000) {
      axis = zoomGlideStep(axis, bound, rate, frameMs);
      t += frameMs;
      peak = Math.abs(axis.x) > Math.abs(peak) ? axis.x : peak;
    }
    return {axis, t, peak};
  };

  it('a fling inside the bounds glides on and stops where UIScrollView projects it (x0 − v0/ln rate)', () => {
    const {fast, normal} = ZOOM_DECELERATION_RATES;
    const f = run(zoomGlideStart(0, 1.5, 2000), 2000, fast);
    expect(f.axis.done).toBe(true);
    // Projection 1.5 / −ln 0.99 ≈ 149 dp, less the tail below the stop speed (≈ 1 dp).
    expect(f.axis.x).toBeGreaterThan(145);
    expect(f.axis.x).toBeLessThan(150);
    const n = run(zoomGlideStart(0, 1.5, 2000), 2000, normal);
    // 'normal' carries five times as far (1.5 / −ln 0.998 ≈ 749 dp).
    expect(n.axis.x).toBeGreaterThan(740);
    expect(n.axis.x).toBeLessThan(750);
  });

  it('the path does not depend on the frame rate', () => {
    const at60 = run(
      zoomGlideStart(10, -2, 300),
      300,
      ZOOM_DECELERATION_RATES.fast,
      16.67,
    );
    const at120 = run(
      zoomGlideStart(10, -2, 300),
      300,
      ZOOM_DECELERATION_RATES.fast,
      8.33,
    );
    expect(Math.abs(at60.axis.x - at120.axis.x)).toBeLessThan(1);
  });

  it('a fling that reaches an edge glides past it, springs back and rests on the edge', () => {
    const r = run(
      zoomGlideStart(80, 3, 100),
      100,
      ZOOM_DECELERATION_RATES.fast,
    );
    expect(r.peak).toBeGreaterThan(100);
    expect(r.peak).toBeLessThan(200);
    expect(r.axis).toEqual({x: 100, v: 0, done: true});
  });

  it('a release already past an edge springs back to it, with or without velocity', () => {
    expect(
      run(zoomGlideStart(-140, 0, 100), 100, ZOOM_DECELERATION_RATES.fast).axis,
    ).toEqual({x: -100, v: 0, done: true});
    const outward = run(
      zoomGlideStart(-140, -1, 100),
      100,
      ZOOM_DECELERATION_RATES.fast,
    );
    expect(outward.peak).toBeLessThan(-140);
    expect(outward.axis.x).toBe(-100);
    // Past the edge the spring starts at the rubber-banded speed (the content's, not the finger's): a smaller overshoot.
    const banded = run(
      zoomGlideStart(-140, -1, 100, 0.35),
      100,
      ZOOM_DECELERATION_RATES.fast,
    );
    expect(banded.peak).toBeGreaterThan(outward.peak);
    expect(banded.peak).toBeLessThan(-140);
    expect(banded.axis.x).toBe(-100);
    expect(zoomGlideStart(50, 1, 100, 0.35).v).toBe(1);
  });

  it('an axis whose content fits does not glide (no bounce at fit), only springs back to the centre', () => {
    expect(zoomGlideStart(12, 2, 0).v).toBe(0);
    const r = run(zoomGlideStart(12, 2, 0), 0, ZOOM_DECELERATION_RATES.fast);
    expect(r.peak).toBe(12);
    expect(r.axis).toEqual({x: 0, v: 0, done: true});
  });

  it('a slow release inside the bounds rests at once', () => {
    expect(
      zoomGlideStep(
        zoomGlideStart(5, 0.005, 100),
        100,
        ZOOM_DECELERATION_RATES.fast,
        16,
      ),
    ).toMatchObject({done: true, v: 0});
  });
});
