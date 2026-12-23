// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file categoryLabelFit.test.ts
 * @input Uses vitest and categoryLabelFit; expected widths are summed by hand
 *   from the per-class em table (12px: lowercase and digits 7.44, capitals
 *   9.36, narrow glyphs 4.8, m and w 11.4, a space 3, an ellipsis 13.2)
 * @output Tests of the category label plan: the form order on top and bottom
 *   axes, word-only wrapping, the minimum keep, rotation and steepening,
 *   thinning with the last label kept, explicit maxTicks, the room needed,
 *   the line limit, legacy truncation, empty labels and side axes
 * @position Colocated test for categoryLabelFit.ts
 */

import {describe, expect, it} from 'vitest';
import {
  DEFAULT_LABEL_METRICS,
  linesInRoom,
  planCategoryLabels,
  resolveMaxLabelLines,
  rotationFor,
  thinTicks,
  thinToSpacing,
  type AxisEdge,
  type CategoryLabelInput,
  type CategoryLabelOptions,
} from './categoryLabelFit';

function inputs(names: readonly string[], step: number): CategoryLabelInput[] {
  return names.map((name, i) => ({
    fullText: name,
    text: name,
    truncated: false,
    offset: step * (i + 0.5),
  }));
}

function plan(
  names: readonly string[],
  step: number,
  overrides: Partial<CategoryLabelOptions> = {},
) {
  const labels = overrides.labels ?? inputs(names, step);
  return planCategoryLabels({
    edge: 'bottom' as AxisEdge,
    labels,
    length: step * labels.length,
    insetStart: 48,
    insetEnd: 24,
    roomCap: 75,
    maxLines: 2,
    maxTicks: undefined,
    locale: 'en',
    metrics: DEFAULT_LABEL_METRICS,
    ...overrides,
  });
}

const PRODUCTS = [
  'Enterprise Analytics Suite',
  'Cloud Storage Plus',
  'Mobile Device Management',
  'Customer Support Portal',
  'Data Warehouse Pro',
  'Security Operations Center',
  'Marketing Automation',
  'Developer Tools Bundle',
];

const DAYS = Array.from({length: 20}, (_, i) => `Day ${i + 1}`);

describe('resolveMaxLabelLines (FR7)', () => {
  it.each([1, 40])('keeps the positive whole number %s', value => {
    expect(resolveMaxLabelLines(value)).toBe(value);
  });

  it.each([undefined, 0, -1, 2.5, Number.NaN, Number.POSITIVE_INFINITY])(
    'uses the default for %s',
    value => {
      expect(resolveMaxLabelLines(value)).toBe(2);
    },
  );
});

describe('linesInRoom (FR7)', () => {
  it.each([
    [0, 0],
    [23, 0],
    [24, 1],
    [44, 2],
    [75, 3],
  ])('a %spx room holds %s line(s)', (room, lines) => {
    expect(linesInRoom(room, DEFAULT_LABEL_METRICS)).toBe(lines);
  });
});

describe('thinTicks', () => {
  it('keeps every step and the last tick, and only the first under a cap of 1', () => {
    const ticks = Array.from({length: 14}, (_, i) => i);
    expect(thinTicks(ticks, 7)).toEqual([0, 2, 4, 6, 8, 10, 13]);
    expect(thinTicks(ticks, 1)).toEqual([0]);
    expect(thinTicks(ticks, 20)).toEqual(ticks);
  });
});

describe('thinToSpacing', () => {
  // The independent oracle: try every cap from the label count down, as
  // thinTicks defines the kept labels, and take the first whose kept labels
  // sit at least `spacing` apart.
  function oracle(labels: readonly CategoryLabelInput[], spacing: number) {
    const all = labels.map((_, i) => i);
    for (let cap = all.length - 1; cap >= 1; cap--) {
      const kept = thinTicks(all, cap);
      let gap = Number.POSITIVE_INFINITY;
      for (let k = 1; k < kept.length; k++) {
        gap = Math.min(
          gap,
          labels[kept[k]].offset - labels[kept[k - 1]].offset,
        );
      }
      if (gap >= spacing) {
        return kept;
      }
    }
    return all.slice(0, 1);
  }

  it('keeps the same labels as trying every cap, for uniform and uneven bands', () => {
    for (let count = 1; count <= 160; count++) {
      for (const step of [0.4, 1, 3.7, 9, 13.9, 14, 20]) {
        const uniform: CategoryLabelInput[] = Array.from(
          {length: count},
          (_, index) => ({
            fullText: 'x',
            text: 'x',
            truncated: false,
            offset: step * (index + 0.5),
          }),
        );
        expect(thinToSpacing(uniform, 14)).toEqual(oracle(uniform, 14));
        const uneven = uniform.map((label, i) => ({
          ...label,
          offset: label.offset + ((i * 7) % 5) * step * 0.3,
        }));
        expect(thinToSpacing(uneven, 14)).toEqual(oracle(uneven, 14));
      }
    }
  });

  it('reads a near-linear number of offsets for thousands of categories', () => {
    let reads = 0;
    const count = 20000;
    const labels = Array.from({length: count}, (_, i) => ({
      fullText: 'x',
      text: 'x',
      truncated: false,
      get offset() {
        reads++;
        return 0.0143 * (i + 0.5);
      },
    }));
    const kept = thinToSpacing(labels, 14);
    // A stride of about 980 keeps about 21 labels, with the last one.
    expect(kept[0]).toBe(0);
    expect(kept.at(-1)).toBe(count - 1);
    expect(kept.length).toBeLessThanOrEqual(22);
    // Trying every cap would read about count squared offsets.
    expect(reads).toBeLessThan(20 * count);
  });
});

describe('top and bottom axes (FR4)', () => {
  it('draws short labels on one line with one line of room', () => {
    const result = plan(['Jan', 'Feb', 'Mar'], 176);
    expect(result.angle).toBe(0);
    expect(result.labels.map(label => label.lines)).toEqual([
      ['Jan'],
      ['Feb'],
      ['Mar'],
    ]);
    expect(result.labels.every(label => !label.shortened)).toBe(true);
    // The gap is 8px and the estimated painted line box is 16px.
    expect(result.room).toBe(24);
  });

  it('wraps at the space when one line is too wide', () => {
    // Slot 80 - 8 = 72; "North America" = 33.84 + 3 + 52.68 = 89.52.
    const result = plan(['North America', 'South America'], 80);
    expect(result.angle).toBe(0);
    expect(result.labels.map(label => label.lines)).toEqual([
      ['North', 'America'],
      ['South', 'America'],
    ]);
    expect(result.labels.every(label => !label.shortened)).toBe(true);
    expect(result.room).toBe(24 + 20);
  });

  it('shortens a word wider than its line instead of breaking it at a hyphen', () => {
    // "Year-over-year" = 92.88 > 72. Kept "Year-ove" = 56.16 <= 72 - 13.2.
    const result = plan(['Year-over-year', 'Jan'], 80);
    expect(result.angle).toBe(0);
    expect(result.labels[0].lines).toEqual(['Year-ove\u2026']);
    expect(result.labels[0].shortened).toBe(true);
  });

  it('shortens on the last line when the text needs more lines than the limit', () => {
    const result = plan(['North America West', 'Jan'], 80, {maxLines: 1});
    expect(result.labels[0].lines).toHaveLength(1);
    expect(result.labels[0].lines[0].endsWith('\u2026')).toBe(true);
    expect(result.room).toBe(24);
  });

  it('turns the labels 45 degrees when a shortened label would keep fewer than the minimum', () => {
    // Slot 30 - 8 = 22 holds no capital and an ellipsis (9.36 + 13.2).
    const result = plan(PRODUCTS, 30);
    expect(result.angle).toBe(45);
    expect(result.labels).toHaveLength(PRODUCTS.length);
    expect(result.labels.every(label => label.lines.length === 1)).toBe(true);
  });

  it('keeps flat shortened labels while each keeps the minimum', () => {
    // Slot 72: "Enterprise Analytics Suite" wraps to "Enterprise" (66.72)
    // and "Analytics Suite", which shortens on the second line.
    const result = plan(PRODUCTS.slice(0, 2), 80);
    expect(result.angle).toBe(0);
    expect(result.labels[0].lines[0]).toBe('Enterprise');
    expect(result.labels[0].shortened).toBe(true);
  });

  it('steepens the turn until neighbouring labels keep a line between them', () => {
    // 20 * sin(45deg) < 16, so the angle is asin(16 / 20).
    const result = plan(PRODUCTS, 20);
    expect(result.angle).toBeCloseTo(53.13, 1);
    expect(result.labels).toHaveLength(PRODUCTS.length);
    expect(rotationFor(20, 16)).toBeCloseTo(53.13, 1);
    expect(rotationFor(30, 16)).toBe(45);
    expect(rotationFor(15, 16)).toBe(90);
  });

  it('thins only when vertical labels have less than a line between them, and keeps the last', () => {
    const result = plan(DAYS, 10);
    expect(result.angle).toBe(90);
    const kept = result.labels.map(label => label.index);
    expect(kept[0]).toBe(0);
    expect(kept.at(-1)).toBe(19);
    for (let k = 1; k < kept.length; k++) {
      expect((kept[k] - kept[k - 1]) * 10).toBeGreaterThanOrEqual(16);
    }
    expect(kept.length).toBeLessThan(DAYS.length);
  });

  it('keeps a single label as the first one', () => {
    const result = plan(['Alpha', 'Beta'], 10);
    expect(result.labels.map(label => label.index)).toEqual([0]);
  });

  it('keeps each rotated label inside the room cap and the svg', () => {
    const result = plan(PRODUCTS, 30);
    const sin = Math.sin(Math.PI / 4);
    const cos = Math.cos(Math.PI / 4);
    // (75 - 8 - 8 cos 45 - 4) / sin 45 = 81.10.
    for (const label of result.labels) {
      expect(label.width).toBeLessThanOrEqual(81.11);
      const offset = 30 * (label.index + 0.5);
      // The label reaches left from its tick: it stays 2px inside the svg.
      expect(offset + 48 - label.width * cos - 8 * sin).toBeGreaterThanOrEqual(
        1.99,
      );
    }
    expect(result.room).toBeLessThanOrEqual(75.01);
  });

  it('shortens the first rotated label so it stays inside the svg on a narrow inset', () => {
    const result = plan(PRODUCTS, 30, {insetStart: 4});
    const cos = Math.cos(Math.PI / 4);
    const sin = Math.sin(Math.PI / 4);
    const first = result.labels[0];
    // Tick at 15 + inset 4: the reach left of the tick is 17px.
    expect(15 + 4 - first.width * cos - 8 * sin).toBeGreaterThanOrEqual(1.99);
    expect(first.width).toBeLessThan(result.labels[3].width);
  });

  it('draws no glyph when a rotated budget holds no character and the ellipsis', () => {
    const result = plan(PRODUCTS, 30, {roomCap: 20});
    expect(result.angle).toBe(45);
    for (const label of result.labels) {
      expect(label.lines).toEqual([]);
      expect(label.shortened).toBe(true);
    }
  });

  it('leaves no space before an ellipsis', () => {
    for (const step of [16, 30, 80]) {
      for (const label of plan(PRODUCTS, step).labels) {
        for (const line of label.lines) {
          expect(line).not.toMatch(/\s\u2026$/u);
        }
      }
    }
  });

  it.each([20])(
    'draws no glyph and takes no room when the room cap %spx holds no line (FR8, FR9)',
    roomCap => {
      const result = plan(['Jan', 'Feb'], 176, {roomCap});
      for (const label of result.labels) {
        expect(label.lines).toEqual([]);
        expect(label.shortened).toBe(true);
      }
      expect(result.room).toBe(0);
    },
  );

  it('draws one flat line when the room cap holds exactly one (FR8, FR9)', () => {
    const result = plan(['Jan', 'Feb'], 176, {roomCap: 24});
    expect(result.angle).toBe(0);
    expect(result.labels.map(label => label.lines)).toEqual([['Jan'], ['Feb']]);
    expect(result.room).toBeLessThanOrEqual(24);
  });

  it('keeps every planned room within its cap (FR9)', () => {
    for (const roomCap of [0, 12, 24, 30, 40, 75, 200]) {
      for (const step of [8, 16, 30, 80, 200]) {
        for (const edge of ['bottom', 'left'] as const) {
          const result = plan(PRODUCTS, step, {roomCap, edge});
          expect(result.room).toBeLessThanOrEqual(roomCap + 1e-9);
        }
      }
    }
  });

  it('plans a top axis like a bottom axis', () => {
    expect(plan(PRODUCTS, 30, {edge: 'top'})).toEqual(plan(PRODUCTS, 30));
  });
});

describe('resolved label tokens', () => {
  const metrics = {fontSize: 15, lineHeight: 24, gap: 12};

  it.each(['top', 'bottom'] as const)(
    'reserves the themed gap, glyphs and second baseline on the %s',
    edge => {
      const result = plan(['North America', 'South America'], 100, {
        edge,
        metrics,
      });
      expect(result.labels[0].lines).toEqual(['North', 'America']);
      expect(result.room).toBe(12 + 20 + 24);
    },
  );

  it('fits side labels to the room left by the themed gap', () => {
    const result = plan(['North', 'Jan'], 80, {
      edge: 'left',
      metrics,
      roomCap: 57,
    });
    expect(result.labels[0].lines).toEqual(['North']);
    expect(result.room).toBeCloseTo(12 + 42.3 + 2);
  });
});

describe('explicit maxTicks (FR10)', () => {
  it('keeps every label maxTicks keeps and turns them vertical without thinning', () => {
    const result = plan(DAYS, 10, {maxTicks: 20});
    expect(result.labels).toHaveLength(20);
    expect(result.angle).toBe(90);
  });

  it.each([
    [0, 20],
    [Number.NaN, 20],
    [1, 1],
    [-1, 0],
  ])('keeps the legacy handling of maxTicks %s', (maxTicks, count) => {
    expect(plan(DAYS, 40, {maxTicks}).labels).toHaveLength(count);
  });

  it('thins nothing beyond maxTicks when labels fit flat', () => {
    const result = plan(DAYS, 60, {maxTicks: 7});
    expect(result.labels.map(label => label.index)).toEqual([
      0, 3, 6, 9, 12, 15, 19,
    ]);
    expect(result.angle).toBe(0);
  });
});

describe('legacy truncate and empty labels (FR2)', () => {
  it('counts the minimum keep from the characters truncate kept', () => {
    const labels: CategoryLabelInput[] = [
      {fullText: 'Enterprise', text: 'Ent\u2026', truncated: true, offset: 40},
      {fullText: 'Jan', text: 'Jan', truncated: false, offset: 120},
    ];
    const result = plan([], 80, {labels});
    expect(result.angle).toBe(0);
    expect(result.labels[0].lines).toEqual(['Ent\u2026']);
    expect(result.labels[0].shortened).toBe(true);
    expect(result.labels[1].shortened).toBe(false);
  });

  it('adds no second ellipsis when the fit shortens truncated text', () => {
    const labels = inputs(PRODUCTS, 30).map(label => ({
      ...label,
      text: label.text.slice(0, 12) + '\u2026',
      truncated: true,
    }));
    const result = plan([], 30, {labels});
    for (const label of result.labels) {
      expect(label.lines.join('')).not.toMatch(/\u2026.*\u2026/u);
    }
  });

  it('draws nothing for an empty label', () => {
    const result = plan(['', 'Feb', ''], 100);
    expect(result.labels[0].lines).toEqual([]);
    expect(result.labels[0].shortened).toBe(false);
    expect(result.labels[1].lines).toEqual(['Feb']);
  });
});

describe('left and right axes (FR5)', () => {
  it('wraps within the band and the room, then shortens, without turning', () => {
    // The line width is 58 - 8 - 2 = 48px. The label needs a 36px band
    // for the 16px estimated glyph box and the 20px baseline stride.
    const result = plan(['North America', 'Jan'], 40, {
      edge: 'left',
      roomCap: 58,
    });
    expect(result.angle).toBe(0);
    expect(result.labels[0].lines).toEqual(['North', 'Amer\u2026']);
    expect(result.room).toBeCloseTo(8 + 46.2 + 2, 5);
  });

  it('thins when a band holds less than one line', () => {
    const result = plan(DAYS, 10, {edge: 'right', roomCap: 120});
    expect(result.angle).toBe(0);
    const kept = result.labels.map(label => label.index);
    expect(kept.at(-1)).toBe(19);
    expect(kept.length).toBeLessThan(DAYS.length);
  });

  it('draws no glyph for a single label whose band holds no line (FR5, FR8)', () => {
    const result = plan(['Jan'], 4, {
      edge: 'left',
      insetStart: 0,
      insetEnd: 0,
      roomCap: 60,
    });
    expect(result.labels[0].lines).toEqual([]);
    expect(result.room).toBe(0);
  });

  it('draws no glyph when the side room is narrower than the label offset (FR5, FR8)', () => {
    const result = plan(['Jan', 'Feb'], 30, {edge: 'left', roomCap: 8});
    for (const label of result.labels) {
      expect(label.lines).toEqual([]);
    }
    expect(result.room).toBe(0);
  });

  it('keeps every label one line apart when each band holds a line', () => {
    const result = plan(DAYS, 16, {edge: 'left', roomCap: 120});
    expect(result.labels).toHaveLength(DAYS.length);
  });
});
