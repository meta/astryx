// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file timeBars.test.ts
 * @input The time-bar budget, group placement, row pick and hover tint in
 *   timeBars.ts, and d3's band scale as the ordinary category axis
 * @output Tests that time bars on evenly spaced instants match ordinary
 *   category bars, and literal geometry for the other cases
 * @position Colocated test for timeBars.ts
 */

import {describe, expect, it} from 'vitest';
import {scaleBand, type ScaleBand} from 'd3-scale';
import {computeLayout} from './layout';
import {bar} from './marks/bar';
import {
  barInGroup,
  barInstants,
  pickTimeBarRow,
  timeBarBudget,
  timeBarTint,
  type TimeBarGroup,
} from './timeBars';

const DAY = 86_400_000;
const t0 = Date.UTC(2024, 0, 1);

/** The pixel center of `instant` on a range inset by `inset` at each end. */
function centerOf(
  instant: number,
  domain: [number, number],
  width: number,
  inset: number,
) {
  return (
    inset +
    ((instant - domain[0]) / (domain[1] - domain[0])) * (width - 2 * inset)
  );
}

describe('barInstants', () => {
  it('counts rows with an own bar key and a valid x inside the domain, once each', () => {
    const inherited = Object.create({sales: 5}) as Record<string, unknown>;
    inherited.day = new Date(t0 + 6 * DAY);
    const rows: Record<string, unknown>[] = [
      {day: new Date(t0 + 2 * DAY), sales: 3},
      {day: new Date(t0), sales: 4},
      {day: new Date(t0), sales: 5}, // a duplicate instant
      {day: new Date(t0 + 3 * DAY), sales: null}, // a missing y reserves its time
      {day: new Date(t0 + 4 * DAY), sales: undefined},
      {day: new Date(t0 + 5 * DAY), sales: Number.NaN},
      {day: new Date(t0 + DAY), trend: 2}, // line-only
      {day: new Date(Number.NaN), sales: 1},
      {day: new Date(t0 + 30 * DAY), sales: 1}, // outside the domain
      {day: '2024-01-04', sales: 1}, // a date string has no position
      inherited,
    ];
    expect(barInstants(rows, 'day', ['sales'], [t0, t0 + 10 * DAY])).toEqual([
      t0,
      t0 + 2 * DAY,
      t0 + 3 * DAY,
      t0 + 4 * DAY,
      t0 + 5 * DAY,
    ]);
  });

  it('reads a descending domain as the same inclusive window', () => {
    const rows = [
      {day: t0, sales: 1},
      {day: t0 + DAY, sales: 1},
    ];
    expect(barInstants(rows, 'day', ['sales'], [t0 + DAY, t0])).toEqual([
      t0,
      t0 + DAY,
    ]);
  });
});

describe('spacing shared with category bars', () => {
  it('gives evenly spaced time bars the category band width and group split', () => {
    // The category path computes this through Chart's layout and the bar
    // mark; a path with its own spacing value would differ here.
    const a = bar('a', {group: 'g'});
    const b = bar('b', {group: 'g'});
    const rows = Array.from({length: 6}, (_, i) => ({x: `c${i}`, a: 1, b: 2}));
    const layout = computeLayout({
      data: rows,
      xKey: 'x',
      series: [a, b],
      width: 600,
      height: 100,
    });
    const band = layout.xScale as ScaleBand<string>;
    const instants = rows.map((_, i) => t0 + i * DAY);
    const {groupWidth} = timeBarBudget({
      instants,
      domain: [instants[0], instants[5]],
      width: 600,
      overhang: 0,
    });
    expect(groupWidth).toBeCloseTo(band.bandwidth(), 9);
    const [pa, pb] = [a, b].map(s => layout.resolved.get(s._uid ?? '')![0].px);
    const first = barInGroup(groupWidth, 0, 2);
    const second = barInGroup(groupWidth, 1, 2);
    expect(pb - pa).toBeCloseTo(second.offset - first.offset, 9);
  });

  it('places every bar of a three-bar group as the category bar mark does', () => {
    const series = ['a', 'b', 'c'].map(key => bar(key, {group: 'g'}));
    const rows = Array.from({length: 6}, (_, i) => ({
      x: `c${i}`,
      a: 1,
      b: 2,
      c: 3,
    }));
    const layout = computeLayout({
      data: rows,
      xKey: 'x',
      series,
      width: 600,
      height: 100,
    });
    const band = layout.xScale as ScaleBand<string>;
    const centers = series.map(s => layout.resolved.get(s._uid ?? '')![0].px);
    const groupCenter = band('c0')! + band.bandwidth() / 2;
    series.forEach((_, index) => {
      const {offset} = barInGroup(band.bandwidth(), index, 3);
      expect(centers[index] - groupCenter).toBeCloseTo(offset, 9);
    });
  });
});

describe('timeBarBudget', () => {
  it.each([
    [12, 317],
    [2, 1000],
  ])(
    'matches ordinary category bars for %i evenly spaced instants at %i px',
    (count, width) => {
      const instants = Array.from({length: count}, (_, i) => t0 + i * DAY);
      const domain: [number, number] = [instants[0], instants[count - 1]];
      const {inset, groupWidth} = timeBarBudget({
        instants,
        domain,
        width,
        overhang: 0,
      });
      const band = scaleBand<string>()
        .domain(instants.map(String))
        .range([0, width])
        .padding(0.2);
      expect(groupWidth).toBeCloseTo(band.bandwidth(), 9);
      for (const instant of instants) {
        expect(centerOf(instant, domain, width, inset)).toBeCloseTo(
          (band(String(instant)) ?? NaN) + band.bandwidth() / 2,
          9,
        );
      }
    },
  );

  it('sizes the slot from the smallest gap, so a missing day stays empty', () => {
    // Gaps of 1 and 2 days over a 3-day span at 620 px: one slot is
    // 620 / (3 + 1.2) = 147.62 px, the group 80% of it.
    const {inset, groupWidth} = timeBarBudget({
      instants: [t0, t0 + DAY, t0 + 3 * DAY],
      domain: [t0, t0 + 3 * DAY],
      width: 620,
      overhang: 0,
    });
    expect(groupWidth).toBeCloseTo((0.8 * 620) / 4.2, 9);
    expect(inset).toBeCloseTo((0.6 * 620) / 4.2, 9);
  });

  it('reserves the larger overhang instead of adding it', () => {
    // The 1-day slot reserve, 0.6 * 600 / 2.2 = 163.6 px, would beat a
    // smaller overhang;
    // here a 200 px overhang wins and the slot shrinks to fit.
    const {inset, groupWidth} = timeBarBudget({
      instants: [t0, t0 + DAY],
      domain: [t0, t0 + DAY],
      width: 600,
      overhang: 200,
    });
    expect(inset).toBe(200);
    expect(groupWidth).toBeCloseTo(0.8 * 200, 9);
  });

  it('gives one instant the width of one ordinary category', () => {
    const band = scaleBand<string>().domain(['a']).range([0, 480]).padding(0.2);
    const {inset, groupWidth} = timeBarBudget({
      instants: [t0],
      domain: [t0 - DAY / 2, t0 + DAY / 2],
      width: 480,
      overhang: 0,
    });
    expect(groupWidth).toBeCloseTo(band.bandwidth(), 9);
    expect(inset).toBeCloseTo(band.bandwidth() / 2, 9);
  });

  it('draws no bar when the overhang collapses the range of a domain with a span', () => {
    expect(
      timeBarBudget({
        instants: [t0],
        domain: [t0, t0 + DAY],
        width: 32,
        overhang: 18,
      }),
    ).toEqual({inset: 16, groupWidth: 0});
  });

  it("keeps one instant's bar on an equal domain", () => {
    const band = scaleBand<string>().domain(['a']).range([0, 32]).padding(0.2);
    const {inset, groupWidth} = timeBarBudget({
      instants: [t0],
      domain: [t0, t0],
      width: 32,
      overhang: 18,
    });
    expect(inset).toBe(16);
    expect(groupWidth).toBeCloseTo(band.bandwidth(), 9);
  });

  it('reserves only the overhang without a bar instant', () => {
    expect(
      timeBarBudget({
        instants: [],
        domain: [t0, t0 + DAY],
        width: 300,
        overhang: 6,
      }),
    ).toEqual({inset: 6, groupWidth: 0});
  });

  it('draws no bars in a zero-width plot or a collapsed range', () => {
    expect(
      timeBarBudget({
        instants: [t0, t0 + DAY],
        domain: [t0, t0 + DAY],
        width: 0,
        overhang: 0,
      }),
    ).toEqual({inset: 0, groupWidth: 0});
    expect(
      timeBarBudget({
        instants: [t0, t0 + DAY],
        domain: [t0, t0 + DAY],
        width: 100,
        overhang: 80,
      }),
    ).toEqual({inset: 50, groupWidth: 0});
  });

  it('sets no maximum width on sparse bars', () => {
    const {groupWidth} = timeBarBudget({
      instants: [t0, t0 + 365 * DAY],
      domain: [t0, t0 + 365 * DAY],
      width: 2000,
      overhang: 0,
    });
    expect(groupWidth).toBeCloseTo((0.8 * 2000) / 2.2, 9);
  });
});

describe('barInGroup', () => {
  it('gives a lone series the whole group', () => {
    expect(barInGroup(40, 0, 1)).toEqual({width: 40, offset: 0});
  });

  it('splits a group with 5% gutters, centered on the instant', () => {
    // 100 px, three slots: gutters of 5 px, bars of 30 px.
    expect(barInGroup(100, 0, 3)).toEqual({width: 30, offset: -35});
    expect(barInGroup(100, 1, 3)).toEqual({width: 30, offset: 0});
    expect(barInGroup(100, 2, 3)).toEqual({width: 30, offset: 35});
  });
});

describe('pickTimeBarRow', () => {
  const groups: TimeBarGroup[] = [
    {center: 100, instant: t0, rows: [{index: 0, hasBar: true}]},
    {
      center: 200,
      instant: t0 + DAY,
      rows: [
        {index: 1, hasBar: false},
        {index: 4, hasBar: true},
      ],
    },
    {center: 300, instant: t0 + 2 * DAY, rows: [{index: 2, hasBar: false}]},
  ];

  it('takes the nearest group by center', () => {
    expect(pickTimeBarRow(groups, 120)?.index).toBe(0);
    expect(pickTimeBarRow(groups, 290)?.index).toBe(2);
  });

  it('prefers the first row with a bar at the instant', () => {
    expect(pickTimeBarRow(groups, 205)?.index).toBe(4);
  });

  it('breaks a tie between groups by their first row', () => {
    const tied: TimeBarGroup[] = [
      {center: 300, instant: t0 + DAY, rows: [{index: 3, hasBar: true}]},
      {center: 100, instant: t0, rows: [{index: 1, hasBar: true}]},
    ];
    expect(pickTimeBarRow(tied, 200)?.index).toBe(1);
  });

  it('picks nothing without a group', () => {
    expect(pickTimeBarRow([], 10)).toBeNull();
  });
});

describe('timeBarTint', () => {
  it('reaches 8 px past the group without neighbours', () => {
    expect(timeBarTint(100, 40, [100], 400)).toEqual({x: 72, width: 56});
  });

  it('stops at the midpoints to the neighbouring group centers', () => {
    // Midpoints 80 and 125 cut the 72 to 128 reach.
    expect(timeBarTint(100, 40, [60, 100, 150], 400)).toEqual({
      x: 80,
      width: 45,
    });
  });

  it('stops at the plot sides', () => {
    expect(timeBarTint(10, 40, [10], 400)).toEqual({x: 0, width: 38});
    expect(timeBarTint(395, 40, [395], 400)).toEqual({x: 367, width: 33});
  });
});
