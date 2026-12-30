// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file roundness.test.ts
 * @input Every outline and filled drawing of the Lucide and Heroicons
 *   fixtures, and small exact paths with arcs
 * @output Tests the roundness morph and its entry in the variant build
 * @position Internal to Lab; colocated test for roundness.ts and
 *   cornerFeatures.ts
 */

import fs from 'node:fs';
import path from 'node:path';

import {describe, expect, it} from 'vitest';

import {cornerCentre} from './cornerFeatures';
import {arcCenter, deltaForWeight, parse, weight} from './modulate';
import {
  PARAMS,
  applyRoundness,
  cornerRadii,
  prepareRoundness,
  resolveRoundnessParams,
  roundness as morph,
  strokesOf,
  type PreparedRoundness,
  type RoundnessParamName,
  type RoundnessParams,
} from './roundness';
import {flattenSegment, outlineLoops, strokeGraph} from './strokeGraph';
import {MORPHS, materialize} from './variantBuild';
import {crossings} from '../__tests__/geometry';
import {bounds, exactPathsOf, frameOverflow} from '../__tests__/harness';
import type {ExactPath, Loop, Point} from '../format/types';

const ROUND = {cornerScale: 1.75};
const CRISP = {cornerScale: 0.35};
const SHARP = {cornerScale: 0, endRound: 0};
const LEVELS = {round: ROUND, crisp: CRISP, sharp: SHARP};

const roundness = (paths: ExactPath[], params: RoundnessParams) =>
  morph(paths, strokesOf(paths, params), params);

interface Drawing {
  id: string;
  /** Parameters of the icon set: the stroke width it is drawn at. */
  set: Partial<Record<string, number>>;
  paths: ExactPath[];
  prepared: PreparedRoundness;
}

const DRAWINGS: Drawing[] = [
  {set: 'lucide', file: 'lucide-tests.bin', solidStrokeWidth: 2},
  {set: 'heroicons', file: 'heroicons-tests.bin', solidStrokeWidth: 1.5},
].flatMap(({set, file, solidStrokeWidth}) =>
  ['outline', 'filled'].flatMap(variant =>
    exactPathsOf(file, variant).map(({name, paths}) => ({
      id: `${set} ${variant} ${name}`,
      set: {solidStrokeWidth},
      paths,
      prepared: prepareRoundness(
        paths,
        strokesOf(paths, resolveRoundnessParams({solidStrokeWidth})),
      ),
    })),
  ),
);

/** The segments of every contour. */
function parsedContours(paths: readonly ExactPath[]) {
  return paths.flatMap(p => (p.d.match(/M[^M]*/g) ?? []).map(d => parse(d)));
}

function drawing(id: string): Drawing {
  const d = DRAWINGS.find(x => x.id === id);
  if (!d) {
    throw new Error('no drawing ' + id);
  }
  return d;
}

const styled = (d: Drawing, params: Partial<Record<string, number>>) =>
  applyRoundness(d.prepared, resolveRoundnessParams(params));

/** The contours of a path as polygons. */
function polygons(paths: readonly ExactPath[]): Loop[] {
  return paths.flatMap(p => {
    const out: Loop[] = [];
    parse(p.d).forEach(s => {
      if (s.kind === 'M') {
        out.push([s.end]);
      } else if (s.kind !== 'Z') {
        out[out.length - 1].push(...flattenSegment(s));
      }
    });
    return out;
  });
}

/**
 * Counts the connected areas of ink and of background on a grid of 10 cells
 * per unit. An area of a few cells is the needle tip of a larger one that
 * the grid cannot join. It shares no code with the morph.
 */
function topology(paths: readonly ExactPath[]): string {
  const N = 260;
  const MIN_CELLS = 5;
  const grid = new Uint8Array(N * N);
  const loops = polygons(paths);
  for (let y = 0; y < N; y++) {
    const v = (y + 0.5) / 10 - 1;
    const xs: number[] = [];
    for (const l of loops) {
      for (let i = 0, j = l.length - 1; i < l.length; j = i++) {
        const a = l[j];
        const b = l[i];
        if (a[1] > v !== b[1] > v) {
          xs.push(a[0] + ((v - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
        }
      }
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const from = Math.max(0, Math.ceil((xs[k] + 1) * 10 - 0.5));
      const to = Math.min(N - 1, Math.floor((xs[k + 1] + 1) * 10 - 0.5));
      grid.fill(1, y * N + from, y * N + to + 1);
    }
  }
  const seen = new Uint8Array(N * N);
  const count = [0, 0];
  for (let start = 0; start < N * N; start++) {
    if (seen[start]) {
      continue;
    }
    const ink = grid[start];
    let cells = 0;
    seen[start] = 1;
    const stack = [start];
    while (stack.length) {
      const c = stack.pop() ?? 0;
      cells++;
      const cx = c % N;
      const cy = (c - cx) / N;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          // Ink joins at corners, background does not.
          if (!ink && dx && dy) {
            continue;
          }
          const x = cx + dx;
          const y = cy + dy;
          const n = y * N + x;
          if (
            x >= 0 &&
            y >= 0 &&
            x < N &&
            y < N &&
            !seen[n] &&
            grid[n] === ink
          ) {
            seen[n] = 1;
            stack.push(n);
          }
        }
      }
    }
    if (cells >= MIN_CELLS) {
      count[ink]++;
    }
  }
  return `${count[1]} parts, ${count[0] - 1} holes`;
}

const size = (paths: readonly ExactPath[]): Point => {
  const b = bounds(polygons(paths));
  return [b.x1 - b.x0, b.y1 - b.y0];
};

const distanceToLoop = ([x, y]: Point, loop: Loop): number =>
  Math.min(
    ...loop.map((b, i) => {
      const a = loop[(i || loop.length) - 1];
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      const t = ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1);
      const k = Math.max(0, Math.min(1, t));
      return Math.hypot(a[0] + k * dx - x, a[1] + k * dy - y);
    }),
  );

/** The farthest that an outline moves in one step of 0.01 between two settings of cornerScale. */
function largestStep(
  d: Drawing,
  atWeight: number,
  [from, to]: readonly [number, number],
): number {
  const outline = (percent: number): Loop[] =>
    polygons(
      weight(styled(d, {cornerScale: percent / 100}), deltaForWeight(atWeight)),
    );
  let largest = 0;
  let before = outline(from);
  for (let percent = from - 1; percent >= to; percent--) {
    const after = outline(percent);
    after.forEach((loop, i) => {
      largest = Math.max(
        largest,
        ...loop.map(p => distanceToLoop(p, before[i])),
        ...before[i].map(p => distanceToLoop(p, loop)),
      );
    });
    before = after;
  }
  return largest;
}

const hasPoint = (paths: readonly ExactPath[], p: Point): boolean =>
  polygons(paths).some(l =>
    l.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.06),
  );

const arcRadii = (paths: readonly ExactPath[]): number[] => [
  ...new Set(
    paths.flatMap(p =>
      parse(p.d).flatMap(s => (s.kind === 'A' ? [s.arc.rx] : [])),
    ),
  ),
];

/**
 * This drawing crosses itself: its tassel hangs on the cap by a pinch without
 * width, so the number of parts is not defined.
 */
const PINCHED = 'heroicons filled academic-cap';

/** A rounded square stroke: centreline radius 2, stroke width 2. */
const FRAME: ExactPath[] = [
  {
    rule: 'evenodd',
    d: 'M5 2h14a3 3 0 0 1 3 3v14a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V5a3 3 0 0 1 3-3zM5 4a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1z',
  },
];
/** The same frame with a line inside. */
const FRAME_AND_LINE: ExactPath[] = [
  ...FRAME,
  {rule: 'nonzero', d: 'M8 11h8a1 1 0 0 1 0 2H8a1 1 0 0 1 0-2z'},
];

describe('roundness: every fixture drawing', () => {
  it('covers both sets and styles', () => {
    expect(DRAWINGS.length).toBe(81 + 67 + 25 + 25);
  });

  it('only the pinched drawing crosses itself as drawn', () => {
    const crossed = DRAWINGS.filter(d => crossings(polygons(d.paths)) > 0);
    expect(crossed.map(d => d.id)).toEqual([PINCHED]);
  });

  it('the default parameters return the drawing unchanged', () => {
    for (const d of DRAWINGS) {
      expect(styled(d, {}), d.id).toEqual(d.paths);
    }
  });

  it.each(Object.entries(LEVELS))(
    '%s keeps every part and hole',
    (_, params) => {
      for (const d of DRAWINGS) {
        const out = styled(d, params);
        if (d.id !== PINCHED) {
          expect(topology(out), d.id).toBe(topology(d.paths));
        }
        expect(
          crossings(polygons(out)),
          d.id + ' self-crossings',
        ).toBeLessThanOrEqual(crossings(polygons(d.paths)));
      }
    },
  );

  it.each(Object.entries(LEVELS))(
    '%s stays inside the frame, with and without the box fit',
    (_, params) => {
      for (const d of DRAWINGS) {
        for (const keepBox of [0, 1]) {
          const over = frameOverflow(polygons(styled(d, {...params, keepBox})));
          const drawn = frameOverflow(polygons(d.paths));
          expect(over, d.id).toBeLessThanOrEqual(drawn + 0.02);
        }
      }
    },
  );

  it.each(Object.entries(LEVELS))(
    '%s keeps the drawn box, and scales only a drawing that grew',
    (_, params) => {
      for (const d of DRAWINGS) {
        const drawn = size(d.paths);
        const free = styled(d, {...params, keepBox: 0});
        const fitted = styled(d, params);
        const grew = size(free).some((v, i) => v > drawn[i] + 0.03);
        size(fitted).forEach((v, i) => {
          expect(v, d.id).toBeLessThanOrEqual(drawn[i] + 0.03);
        });
        if (!grew && size(free).every((v, i) => v < drawn[i] + 0.01)) {
          expect(fitted, d.id).toEqual(free);
        }
      }
    },
  );
});

describe('roundness: corners', () => {
  it('one centreline radius drives both edges: r plus and minus half the stroke', () => {
    // r = 2 * 1.5 = 3.
    expect(
      arcRadii(roundness(FRAME, resolveRoundnessParams({cornerScale: 1.5}))),
    ).toEqual([4, 2]);
    // r = 0.5 and the outer edge adds a quarter of half the stroke. The
    // inner edge has no radius left.
    expect(
      arcRadii(roundness(FRAME, resolveRoundnessParams({cornerScale: 0.25}))),
    ).toEqual([0.75]);
  });

  it('corners do not depend on the line ends', () => {
    for (const cornerScale of [0, 0.5, 1.5]) {
      const [a, b] = [0, 1].map(endRound =>
        roundness(FRAME, resolveRoundnessParams({cornerScale, endRound})),
      );
      expect(a).toEqual(b);
    }
  });

  it.each(['calendar', 'lock', 'pause'])(
    'at a heavier weight the straight edges of %s stay where they are while its corners get sharp',
    name => {
      const d = drawing('lucide outline ' + name);
      const boxes = (cornerScale: number) =>
        polygons(weight(styled(d, {cornerScale}), deltaForWeight(530)))
          .map(loop => bounds([loop]))
          .map(b => [b.x0, b.y0, b.x1, b.y1]);
      const drawn = boxes(1);
      for (let step = 99; step >= 0; step--) {
        boxes(step / 100).forEach((box, i) => {
          box.forEach((edge, side) => {
            expect(
              Math.abs(edge - drawn[i][side]),
              `cornerScale ${step / 100}, contour ${i}, side ${side}`,
            ).toBeLessThan(0.05);
          });
        });
      }
    },
  );

  it.each(['play', 'calendar', 'anchor', 'star'])(
    'the corners of %s do not jump at another weight when they become points',
    name => {
      const d = drawing('lucide outline ' + name);
      for (const w of [300, 700]) {
        for (const range of [
          [56, 44],
          [4, 0],
        ] as const) {
          expect(largestStep(d, w, range), `${w} ${range}`).toBeLessThan(0.08);
        }
      }
    },
  );

  it.each([
    'lucide outline message-circle',
    'lucide outline car',
    'lucide outline bell-plus',
    'lucide filled eye',
  ])(
    'a weight change adds no jump where a drawn curve of %s meets a redrawn corner',
    id => {
      const d = drawing(id);
      for (let percent = 100; percent > 90; percent--) {
        const range = [percent, percent - 1] as const;
        const drawn = largestStep(d, 500, range);
        for (const w of [300, 700]) {
          expect(
            largestStep(d, w, range) - drawn,
            `${w} at ${percent}`,
          ).toBeLessThan(0.1);
        }
      }
    },
  );

  it.each([
    ['starts to become an arc', [100, 98]],
    ['is an arc', [91, 89]],
    ['starts, at a corner that a gap cuts', [76, 73]],
    ['is an arc, at a corner that a gap cuts', [66, 64]],
    ['starts to become a softer arc', [102, 100]],
    ['is a softer arc', [111, 109]],
  ] as const)('no drawing jumps where a drawn curve %s', (_, range) => {
    for (const d of DRAWINGS) {
      expect(largestStep(d, 500, range), d.id).toBeLessThan(0.09);
    }
  });

  it.each(['camera', 'lock-open'])(
    'a corner of %s that the ink ahead stops does not get softer again',
    name => {
      const {drawing: features} = drawing('heroicons outline ' + name).prepared;
      const radiiAt = (percent: number) => [
        ...cornerRadii(
          features,
          resolveRoundnessParams({cornerScale: percent / 100}),
        ).values(),
      ];
      let before = radiiAt(100);
      for (let percent = 99; percent >= 0; percent--) {
        const now = radiiAt(percent);
        now.forEach((r, i) => {
          expect(r - before[i], `corner ${i} at ${percent}`).toBeLessThan(0.01);
        });
        before = now;
      }
    },
  );

  it('redrawn corners are true arcs outside the blend, and cornerBlend 0 turns it off', () => {
    const d = drawing('lucide outline calendar');
    const curves = (params: Partial<Record<string, number>>) =>
      parsedContours(styled(d, params))
        .flat()
        .filter(s => s.kind === 'C').length;
    expect(curves({cornerScale: 0.95})).toBeGreaterThan(0);
    for (const cornerScale of [0.9, 0.5, 1.1, 1.5]) {
      expect(curves({cornerScale}), String(cornerScale)).toBe(0);
    }
    expect(curves({cornerScale: 0.95, cornerBlend: 0})).toBe(0);
  });

  it('the stroke width at a corner changes evenly inside the blend', () => {
    const frame = exactPathsOf('lucide-tests.bin', 'outline').find(
      x => x.name === 'square',
    )!.paths;
    const prepared = prepareRoundness(frame, strokesOf(frame));
    const widthAt = (cornerScale: number): number => {
      const [outer, inner] = polygons(
        applyRoundness(prepared, resolveRoundnessParams({cornerScale})),
      ).map(loop => Math.min(...loop.map(([x, y]) => x + y)));
      return (inner - outer) / Math.SQRT2;
    };
    const [from, to] = [widthAt(1), widthAt(0.9)];
    for (let i = 1; i < 10; i++) {
      const even = from + ((to - from) * i) / 10;
      expect(Math.abs(widthAt(1 - i / 100) - even)).toBeLessThan(0.03);
    }
  });

  it('uses the stroke width of the drawing: 1.5 for Heroicons', () => {
    const d = drawing('heroicons outline folder-plus');
    expect(d.prepared.drawing.strokeWidth).toBeCloseTo(1.5, 1);
    for (const c of d.prepared.drawing.corners) {
      if (c.width !== null) {
        expect(c.width).toBeCloseTo(1.5, 0);
      }
    }
  });

  it('a right-angled corner becomes fully sharp', () => {
    expect(roundness(FRAME, resolveRoundnessParams(SHARP))[0].d).toBe(
      'M22 2L22 22L2 22L2 2ZM4 20L20 20L20 4L4 4Z',
    );
  });

  it('a narrow point grows at most tipLimit past the drawn tip', () => {
    const star = drawing('lucide outline star');
    const top = (paths: ExactPath[]) => bounds(polygons(paths)).y0;
    const open = {...SHARP, keepBox: 0, frameMin: -24};
    const grown = (tipLimit: number) =>
      top(star.paths) - top(styled(star, {...open, tipLimit}));
    expect(grown(0)).toBeCloseTo(0, 1);
    expect(grown(1)).toBeGreaterThan(0.8);
    expect(grown(1)).toBeLessThanOrEqual(1.02);
    expect(grown(24)).toBeGreaterThan(1.2);
  });

  it('a drawing that grows shrinks to its box and keeps its stroke width', () => {
    for (const name of ['house', 'heart', 'star', 'bell', 'x']) {
      const d = drawing('lucide outline ' + name);
      const fitted = styled(d, SHARP);
      const free = styled(d, {...SHARP, keepBox: 0});
      expect(Math.max(...size(free)), name).toBeGreaterThan(
        Math.max(...size(fitted)) + 0.1,
      );
      expect(
        strokeGraph(outlineLoops(fitted)).width,
        name + ' stroke width',
      ).toBeCloseTo(2, 1);
    }
  });

  it('a cut-out line in a solid keeps its width when the drawing shrinks', () => {
    // A solid triangle with a horizontal slot 2 units high.
    const solid: ExactPath[] = [
      {
        rule: 'evenodd',
        d: 'M10.6 3.8a1.6 1.6 0 0 1 2.8 0l8 14.8a1.6 1.6 0 0 1-1.4 2.4H4a1.6 1.6 0 0 1-1.4-2.4zM9 13v2h6v-2z',
      },
    ];
    const out = roundness(
      solid,
      resolveRoundnessParams({...SHARP, tipLimit: 3, solidStrokeWidth: 2}),
    );
    const [outer, slot] = polygons(out);
    const h = (l: Loop) => bounds([l]).y1 - bounds([l]).y0;
    expect(h(outer)).toBeLessThanOrEqual(h(polygons(solid)[0]) + 0.03);
    expect(bounds([slot]).x1 - bounds([slot]).x0).toBeLessThan(6);
    expect(h(slot)).toBeCloseTo(2, 1);
  });

  it('joins a corner that a cut line splits: the flap and the body of filled mail', () => {
    const mail = drawing('lucide filled mail');
    const {x0, y0, x1, y1} = bounds(polygons(mail.paths));
    const drawnCorners: Point[] = [
      [x0, y0],
      [x1, y0],
      [x1, y1],
      [x0, y1],
    ];
    const cut = mail.prepared.drawing.loops.flatMap(
      l => l.features?.filter(f => f.cut) ?? [],
    );
    expect(cut.length).toBe(2);
    const sharp = styled(mail, SHARP);
    for (const p of drawnCorners) {
      expect(hasPoint(mail.paths, p)).toBe(false);
      expect(hasPoint(sharp, p), 'corner ' + p.join()).toBe(true);
    }
  });
});

describe('roundness: corners that run under another stroke', () => {
  const COVERED = ['calendar', 'calendar-days', 'folder'].map(name =>
    drawing('heroicons outline ' + name),
  );
  const coveredOf = (d: Drawing) =>
    d.prepared.drawing.loops.flatMap(
      l => l.features?.flatMap(f => (f.cover && f.corner) || []) ?? [],
    );

  it('finds both ends of the line and pairs them with the corners below it', () => {
    for (const d of COVERED) {
      const corners = coveredOf(d);
      expect(corners.length, d.id).toBe(2);
      for (const c of corners) {
        expect(c.mate?.mate, d.id).toBe(c);
        expect(Math.abs((c.width ?? 0) - 1.55), d.id).toBeLessThan(0.1);
      }
    }
  });

  it('makes the holes on both sides of the line rectangles at sharp', () => {
    const [calendar] = COVERED;
    const [, below, above] = parsedContours(styled(calendar, SHARP));
    for (const hole of [below, above]) {
      expect(hole.filter(s => s.kind !== 'M' && s.kind !== 'Z').length).toBe(3);
      expect(hole.every(s => s.kind !== 'A' && s.kind !== 'Q')).toBe(true);
    }
    const [low, high] = [below, above].map(hole =>
      bounds([hole.map(s => s.end)]),
    );
    expect(low.y0 - high.y1).toBeCloseTo(1.6, 1);
  });

  it.each([0.5, 1.25, 1.75])('keeps the width of the line at %s', scale => {
    for (const d of COVERED) {
      const radii = cornerRadii(
        d.prepared.drawing,
        resolveRoundnessParams({...d.set, cornerScale: scale}),
      );
      for (const c of coveredOf(d)) {
        const inner = c.mate ? (radii.get(c.mate) ?? 0) : 0;
        const outer = radii.get(c) ?? 0;
        expect(outer, d.id).not.toBeCloseTo(c.radius, 1);
        if (inner > 0) {
          expect(outer - inner, d.id).toBeCloseTo(1.6, 0);
        }
        // The visible arc has the radius of the whole corner.
        const arcs = parsedContours(
          styled(d, {cornerScale: scale, keepBox: 0}),
        ).flat();
        expect(
          arcs.some(s => s.kind === 'A' && Math.abs(s.arc.rx - outer) < 0.01),
          d.id,
        ).toBe(true);
      }
    }
  });
});

describe('roundness: softer corners', () => {
  it('a corner does not use up a side that ends at a point', () => {
    for (const name of ['lock', 'video', 'film']) {
      const d = drawing('lucide outline ' + name);
      for (const w of [300, 700]) {
        expect(largestStep(d, w, [175, 135]), `${name} ${w}`).toBeLessThan(
          0.08,
        );
      }
    }
  });

  const SOFT = [1.1, 1.25, 1.5, 1.75, 2.5, 3];

  it.each(SOFT)('%s keeps the arcs of a group around one centre', scale => {
    let pairs = 0;
    for (const d of DRAWINGS) {
      const radii = cornerRadii(
        d.prepared.drawing,
        resolveRoundnessParams({cornerScale: scale}),
      );
      for (const [first, ...others] of d.prepared.drawing.groups) {
        for (const c of others) {
          const [a, b] = [first, c].map(x => radii.get(x) ?? 0);
          if (!(a > 0 && b > 0)) {
            continue;
          }
          pairs++;
          // Stored loops are rounded, so two arcs can start slightly apart.
          const apart = (ra: number, rb: number): Point => {
            const [p, q] = [
              cornerCentre(first, ra).centre,
              cornerCentre(c, rb).centre,
            ];
            return [p[0] - q[0], p[1] - q[1]];
          };
          const now = apart(a, b);
          const drawn = apart(first.offsetRadius, c.offsetRadius);
          expect(
            Math.hypot(now[0] - drawn[0], now[1] - drawn[1]),
            d.id,
          ).toBeLessThan(0.05);
        }
      }
    }
    expect(pairs).toBeGreaterThan(200);
  });

  it.each(['calendar', 'lock', 'credit-card', 'smartphone'])(
    '%s: every inner arc of the output has the centre of an outer one',
    name => {
      const d = drawing('lucide outline ' + name);
      for (const cornerScale of SOFT) {
        let at: Point = [0, 0];
        const arcs = parse(styled(d, {cornerScale})[0].d).flatMap(s => {
          const from = at;
          at = s.kind === 'Z' ? at : s.end;
          const centre = s.kind === 'A' ? arcCenter(from, s) : null;
          return s.kind === 'A' && centre
            ? [{inner: s.arc.sweep === 0, cx: centre[0], cy: centre[1]}]
            : [];
        });
        const inner = arcs.filter(a => a.inner);
        expect(inner.length).toBeGreaterThan(0);
        for (const a of inner) {
          expect(
            arcs.some(
              b => !b.inner && Math.hypot(a.cx - b.cx, a.cy - b.cy) < 0.05,
            ),
            `${name} at ${cornerScale}`,
          ).toBe(true);
        }
      }
    },
  );

  it('one edge without room limits the whole group', () => {
    // The outer edge is 10 wide and has room for a radius of 5. The inner
    // edge is 6 wide, so it stops at 3 and holds the outer one at 4.
    const small: ExactPath[] = [
      {
        rule: 'evenodd',
        d: 'M10 7h4a3 3 0 0 1 3 3v4a3 3 0 0 1-3 3h-4a3 3 0 0 1-3-3v-4a3 3 0 0 1 3-3zM11 9a2 2 0 0 0-2 2v2a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2v-2a2 2 0 0 0-2-2z',
      },
    ];
    expect(
      arcRadii(roundness(small, resolveRoundnessParams({cornerScale: 3}))),
    ).toEqual([4, 3]);
  });

  it('a sharp inner edge starts to round when its virtual radius passes zero', () => {
    // Outer radius 1.5, stroke 2: the inner edge starts at -0.5.
    const frame: ExactPath[] = [
      {
        rule: 'evenodd',
        d: 'M3.5 2h17a1.5 1.5 0 0 1 1.5 1.5v17a1.5 1.5 0 0 1-1.5 1.5h-17A1.5 1.5 0 0 1 2 20.5v-17A1.5 1.5 0 0 1 3.5 2zM4 4v16h16V4z',
      },
    ];
    const at = (cornerScale: number) =>
      arcRadii(roundness(frame, resolveRoundnessParams({cornerScale})));
    expect(at(1.5)).toEqual([1.75]);
    expect(at(3)).toEqual([2.5, 0.5]);
  });

  it('a sharp junction leaves the whole side to its neighbour', () => {
    // The bar of calendar meets the frame above the bottom corners.
    const d = drawing('lucide outline calendar');
    const radii = cornerRadii(
      d.prepared.drawing,
      resolveRoundnessParams(ROUND),
    );
    const outer = d.prepared.drawing.corners.filter(
      c => c.turn > 0 && c.mate && c.radius > 2,
    );
    expect(outer.length).toBe(4);
    for (const c of outer) {
      expect(radii.get(c)).toBeCloseTo(4.5, 1);
    }
  });
});

describe('roundness: sharp corners keep the drawing whole', () => {
  // A point that turns 120 degrees: drawn radius 1, drawn tip at x = 17.4.
  const POINT = 'M8 5.996L16.9 11.134A1 1 0 0 1 16.9 12.866L8 18.004Z';

  it('stops at the sharpest setting that keeps every part', () => {
    // The point would grow into the bar.
    const paths: ExactPath[] = [
      {rule: 'evenodd', d: POINT + 'M18 4H20V20H18Z'},
    ];
    const data = strokesOf(paths);
    expect(data.sharpLimit).toBeGreaterThan(0);
    expect(data.sharpLimit).toBeLessThan(1);
    const sharp = resolveRoundnessParams(SHARP);
    const drawn = topology(paths);
    expect(topology(morph(paths, {...data, sharpLimit: 0}, sharp))).not.toBe(
      drawn,
    );
    expect(topology(morph(paths, data, sharp))).toBe(drawn);
    // A softer setting than the limit is not changed.
    const soft = resolveRoundnessParams(ROUND);
    expect(morph(paths, data, soft)).toEqual(
      morph(paths, {...data, sharpLimit: 0}, soft),
    );
  });

  it('a hole does not grow into the side ahead of it', () => {
    const paths: ExactPath[] = [
      {rule: 'evenodd', d: 'M2 3H19.4V21H2Z' + POINT},
    ];
    const params = resolveRoundnessParams({...SHARP, strokeWidth: 2});
    const out = morph(paths, strokesOf(paths, params), params);
    const right = (p: ExactPath[]) => bounds([polygons(p)[1]]).x1;
    expect(right(paths)).toBeCloseTo(17.4, 2);
    expect(right(out)).toBeLessThan(17.55);
  });

  it('only the pinched fixture needs the limit', () => {
    expect(
      DRAWINGS.filter(d => d.prepared.sharpLimit > 0).map(d => d.id),
    ).toEqual([PINCHED]);
  });
});

describe('roundness: a set drawn at 1.5', () => {
  it('Heroicons: finds the line ends at their own width', () => {
    for (const name of ['minus', 'plus', 'check']) {
      const d = drawing('heroicons outline ' + name);
      const ends = d.prepared.drawing.loops.flatMap(
        l => l.features?.filter(f => f.end) ?? [],
      );
      expect(ends.length, name).toBe(name === 'plus' ? 4 : 2);
      for (const f of ends) {
        expect(Math.abs(f.end - 1.5), name).toBeLessThan(0.15);
      }
      expect(arcRadii(styled(d, SHARP)), name).toEqual([]);
    }
  });

  it('Heroicons: a filled drawing without strokes uses the given width', () => {
    const {paths} = drawing('heroicons filled folder');
    const widthOf = (params: Partial<Record<string, number>>) => {
      const P = resolveRoundnessParams(params);
      return prepareRoundness(paths, strokesOf(paths, P), P).drawing
        .strokeWidth;
    };
    expect(widthOf({solidStrokeWidth: 1.5})).toBe(1.5);
    expect(widthOf({}), 'no width is assumed').toBe(0);
  });
});

describe('roundness: stored stroke data', () => {
  it('survives JSON and gives the same result', () => {
    for (const d of DRAWINGS.slice(0, 20)) {
      const data = strokesOf(d.paths, resolveRoundnessParams(d.set));
      const stored = JSON.parse(JSON.stringify(data));
      expect(
        morph(d.paths, stored, resolveRoundnessParams(SHARP)),
        d.id,
      ).toEqual(styled(d, SHARP));
    }
  });

  it('refuses the data of another drawing', () => {
    expect(() => morph(FRAME_AND_LINE, strokesOf(FRAME))).toThrow(/contours/);
  });
});

describe('roundness: curves', () => {
  it.each([
    'lucide outline circle',
    'lucide outline badge',
    'lucide outline cloud',
    'lucide outline toggle-left',
    'lucide outline target',
    'lucide outline infinity',
    'lucide outline settings',
    'lucide filled badge',
    'lucide filled target',
    'lucide filled disc',
  ])('%s keeps its circles, pill ends and scallops', id => {
    const d = drawing(id);
    for (const params of Object.values(LEVELS)) {
      expect(styled(d, params)).toEqual(d.paths);
    }
  });

  it('keeps the dome of lock when its body becomes sharp', () => {
    const d = drawing('lucide outline lock');
    const top = (paths: ExactPath[]) =>
      polygons(paths)
        .flat()
        .filter(p => p[1] < 6);
    const sharp = top(styled(d, SHARP));
    for (const p of top(d.paths)) {
      expect(sharp.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.01)).toBe(
        true,
      );
    }
  });
});

describe('roundness: line ends', () => {
  it('are separate from corners', () => {
    const ends = roundness(
      FRAME_AND_LINE,
      resolveRoundnessParams({endRound: 0}),
    );
    expect(ends[0]).toEqual(FRAME_AND_LINE[0]);
    expect(size([ends[1]])).toEqual([10, 2]);
    expect(arcRadii([ends[1]])).toEqual([]);
    const corners = roundness(
      FRAME_AND_LINE,
      resolveRoundnessParams({cornerScale: 0}),
    );
    expect(corners[0]).not.toEqual(FRAME_AND_LINE[0]);
    expect(corners[1]).toEqual(FRAME_AND_LINE[1]);
  });

  it('calendar: the two posts end square', () => {
    const d = drawing('lucide outline calendar');
    const {y0} = bounds(polygons(d.paths));
    const sharp = styled(d, SHARP);
    for (const x of [7, 9, 15, 17]) {
      expect(hasPoint(d.paths, [x, y0]), `drawn at ${x}`).toBe(false);
      expect(hasPoint(sharp, [x, y0]), `sharp at ${x}`).toBe(true);
    }
  });

  it('bell: both ends of the clapper become square, at a right angle to it', () => {
    const d = drawing('lucide outline bell');
    const ends = d.prepared.drawing.loops.flatMap(
      l => l.features?.filter(f => f.end) ?? [],
    );
    expect(ends.length).toBe(2);
    const clapper = polygons(styled(d, {...SHARP, keepBox: 0}))[2];
    for (const f of ends) {
      const half = f.end / 2;
      const nx = (f.p1[0] - f.p0[0]) / f.end;
      const ny = (f.p1[1] - f.p0[1]) / f.end;
      for (const p of [f.p0, f.p1]) {
        const tip: Point = [p[0] + ny * half, p[1] - nx * half];
        expect(
          clapper.some(q => Math.hypot(q[0] - tip[0], q[1] - tip[1]) < 0.02),
        ).toBe(true);
      }
    }
  });

  it('a dot becomes a square only when line ends are fully square', () => {
    const d = drawing('lucide outline info');
    const dotOf = (paths: ExactPath[]) =>
      polygons(paths).filter(l => {
        const b = bounds([l]);
        return b.x1 - b.x0 < 2.1 && b.y1 - b.y0 < 2.1;
      })[0];
    expect(dotOf(styled(d, SHARP)).length).toBe(4);
    expect(dotOf(styled(d, {...SHARP, endRound: 0.1})).length).toBeGreaterThan(
      8,
    );
  });
});

describe('roundness: the variant build', () => {
  const icon = {variants: {outline: {exact: FRAME}}};

  it('is a morph: glyph parameters win over set parameters', () => {
    const morphs: Array<[string, Record<string, number>]> = [
      ['roundness', {cornerScale: 1.5}],
    ];
    const sharp = materialize(
      {variants: {...icon.variants, sharp: {morphs}}},
      {style: 'sharp'},
      {params: {cornerScale: 0, strokePer100: 0.25}},
    );
    expect(sharp.source).toBe('generated');
    expect(arcRadii(sharp.paths)).toEqual([4, 2]);
    expect(
      arcRadii(MORPHS.roundness(FRAME, {}, {cornerScale: 1.5})),
      'the set value applies',
    ).toEqual([4, 2]);
  });

  it('reads the stroke data stored with the drawn source, on that source only', () => {
    // Data with a wrong number of contours show whether the morph reads them.
    const wrong = {width: 2, contours: [], sharpLimit: 0};
    const build = (morphs: Array<[string, Record<string, number>]>) =>
      materialize(
        {
          variants: {
            outline: {exact: FRAME, strokes: wrong},
            soft: {morphs},
          },
        },
        {style: 'soft'},
      );
    expect(() => build([['roundness', ROUND]])).toThrow(/contours/);
    expect(() =>
      build([
        ['weight', {delta: 0.1}],
        ['roundness', ROUND],
      ]),
    ).not.toThrow();
  });

  it('declares every parameter; unknown names are refused; values are clamped', () => {
    const p = resolveRoundnessParams();
    for (const k of Object.keys(PARAMS) as RoundnessParamName[]) {
      const spec = PARAMS[k];
      expect(p[k], k).toBe(spec.default);
      expect(spec.default, k).toBeGreaterThanOrEqual(spec.min);
      expect(spec.default, k).toBeLessThanOrEqual(spec.max);
      expect(spec.doc.length, k).toBeGreaterThan(0);
    }
    expect(() => MORPHS.roundness(FRAME, {nope: 1})).toThrow(/unknown/);
    expect(resolveRoundnessParams({endRound: 9}).endRound).toBe(1);
  });

  it('stays out of the modules that IconNext loads', () => {
    const src = path.join(__dirname, '..', '..');
    const seen = new Set<string>();
    const visit = (file: string): void => {
      if (seen.has(file)) {
        return;
      }
      seen.add(file);
      const text = fs.readFileSync(file, 'utf8');
      for (const [, from] of text.matchAll(/from '(\.[^']+)'/g)) {
        const base = path.join(path.dirname(file), from);
        const next = [base + '.ts', base + '.tsx', base + '/index.ts'].find(f =>
          fs.existsSync(f),
        );
        if (next) {
          visit(next);
        }
      }
    };
    visit(path.join(src, 'IconNext', 'index.ts'));
    const loaded = [...seen].map(f => path.basename(f, '.ts'));
    expect(loaded).toContain('decoder');
    for (const name of [
      'strokeGraph',
      'cornerFeatures',
      'topology',
      'roundness',
    ]) {
      expect(loaded).not.toContain(name);
    }
  });

  it('keeps the rule and the role of each path', () => {
    const paths: ExactPath[] = [{...FRAME[0], role: 'secondary'}];
    const [out] = roundness(paths, resolveRoundnessParams(SHARP));
    expect([out.rule, out.role]).toEqual(['evenodd', 'secondary']);
  });
});
