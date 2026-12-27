// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, expect, it} from 'vitest';
import {
  assertMinimumSize,
  coversViewport,
  endPosition,
  fitMinimums,
  INITIAL_POSITION,
  itemDistance,
  itemSize,
  stepPosition,
  jumpToItem,
  logicalPosition,
  movePosition,
  positionAtFraction,
  readScrollWindow,
  resizePosition,
  scrollFraction,
  typicalSize,
} from './scrollWindow';

const geometry = {
  itemCount: 1_000_000_000,
  itemHeight: 32,
  viewportHeight: 320,
};

describe('InfinityList logical position', () => {
  it('retains fractional input at a distant index in both directions', () => {
    const initial = jumpToItem(geometry, 750_000_003);
    const forward = movePosition(geometry, initial, 32.25);
    expect(forward).toEqual({index: 750_000_004, offset: 0.25});
    expect(movePosition(geometry, forward, -32.5)).toEqual({
      index: 750_000_002,
      offset: 31.75,
    });
  });

  it('clamps only at the actual list ends, including a partial last viewport', () => {
    const partial = {...geometry, viewportHeight: 310};
    const start = jumpToItem(partial, 0);
    expect(movePosition(partial, start, -1e15)).toEqual(start);
    expect(movePosition(partial, start, 1e15)).toEqual({
      index: partial.itemCount - 10,
      offset: 10,
    });
    expect(readScrollWindow(partial, endPosition(partial)).end).toBe(
      partial.itemCount,
    );
    expect(movePosition(partial, start, Infinity)).toBe(start);
  });

  it('retains the mounted range until a visible item would leave it', () => {
    const initial = jumpToItem(geometry, 750_000_003);
    const range = readScrollWindow(geometry, initial);
    expect(range).toEqual({start: initial.index - 4, end: initial.index + 14});
    expect(
      coversViewport(geometry, movePosition(geometry, initial, 128), range),
    ).toBe(true);
    const next = movePosition(geometry, initial, 128.25);
    expect(coversViewport(geometry, next, range)).toBe(false);
    expect(
      coversViewport(geometry, next, readScrollWindow(geometry, next)),
    ).toBe(true);
  });

  it('maps scrollbar endpoints to the logical endpoints', () => {
    const end = endPosition(geometry);
    expect(positionAtFraction(geometry, -0.5)).toEqual({index: 0, offset: 0});
    expect(positionAtFraction(geometry, 1.5)).toEqual(end);
    expect(scrollFraction(geometry, end)).toBe(1);
    expect(
      scrollFraction(geometry, positionAtFraction(geometry, 0.25)),
    ).toBeCloseTo(0.25);
  });

  it('handles empty and fitting lists', () => {
    for (const itemCount of [0, 3]) {
      const model = {...geometry, itemCount};
      const position = movePosition(model, jumpToItem(model, 42), 120);
      expect(position).toEqual({index: 0, offset: 0});
      expect(readScrollWindow(model, position)).toEqual({
        start: 0,
        end: itemCount,
      });
    }
  });
});

const fixed = geometry;
const mixed = (index: number) => (index % 3 === 0 ? 60 : 20);

function variable(
  itemCount: number,
  getSize: (index: number) => number = mixed,
  minimum = 16,
  viewportHeight = 320,
) {
  return {
    itemCount,
    itemHeight: 40,
    viewportHeight,
    itemSizes: {getSize, minimum},
  };
}

function counted(getSize: (index: number) => number) {
  const counter = {calls: 0};
  return {
    counter,
    getSize: (index: number) => {
      counter.calls++;
      return getSize(index);
    },
  };
}

describe('Variable item sizes', () => {
  it('rejects a minimum that is not a finite number above 0', () => {
    for (const value of [0, -4, Number.NaN, Infinity]) {
      expect(() => assertMinimumSize('minimumRowHeight', value)).toThrow(
        `Table Infinity minimumRowHeight must be a finite number above 0, got ${value}.`,
      );
    }
    expect(() => assertMinimumSize('minimumColumnWidth', 0.5)).not.toThrow();
  });

  it('counts a size below the minimum, or not finite, as the minimum', () => {
    const geometry = variable(
      10,
      index => [Number.NaN, Infinity, -Infinity, 0, -3, 4, 40.5][index] ?? 30,
    );
    expect(
      Array.from({length: 8}, (_, index) => itemSize(geometry, index)),
    ).toEqual([16, 16, 16, 16, 16, 16, 40.5, 30]);
    expect(itemSize(geometry, 6)).toBe(40.5);
    expect(itemDistance(geometry, 5, 8)).toBe(86.5);
    expect(itemDistance(geometry, 8, 5)).toBe(-86.5);
  });

  it('samples the typical size evenly across the axis', () => {
    const calls: number[] = [];
    const size = typicalSize(
      Number.MAX_SAFE_INTEGER,
      index => {
        calls.push(index);
        return index === 0 ? Number.NaN : 48;
      },
      16,
    );
    expect(calls).toHaveLength(32);
    expect(calls[31]).toBe(Number.MAX_SAFE_INTEGER - 1);
    expect(calls.every(Number.isSafeInteger)).toBe(true);
    expect(size).toBe((16 + 31 * 48) / 32);
    expect(typicalSize(0, () => 48, 16)).toBe(16);
    expect(typicalSize(1, () => 48, 16)).toBe(48);
  });

  it('moves by pixels across mixed sizes and returns to the same position', () => {
    const geometry = variable(1_000_000_000);
    const start = jumpToItem(geometry, 600_000_000);
    expect(start).toEqual({index: 600_000_000, offset: 0});
    expect(movePosition(geometry, start, 60)).toEqual({
      index: 600_000_001,
      offset: 0,
    });
    expect(movePosition(geometry, start, 85)).toEqual({
      index: 600_000_002,
      offset: 5,
    });
    let position = start;
    for (let step = 0; step < 50; step++) {
      position = movePosition(geometry, position, 7);
    }
    expect(position).toEqual({index: 600_000_009, offset: 50});
    for (let step = 0; step < 50; step++) {
      position = movePosition(geometry, position, -7);
    }
    expect(position).toEqual(start);
    expect(movePosition(geometry, start, -20)).toEqual({
      index: 599_999_999,
      offset: 0,
    });
  });

  it('aligns the end of the last item with the end of the viewport', () => {
    const geometry = variable(100);
    const end = endPosition(geometry);
    expect(end).toEqual({index: 90, offset: 40});
    expect(
      itemDistance(geometry, end.index, geometry.itemCount) - end.offset,
    ).toBe(geometry.viewportHeight);
    expect(movePosition(geometry, jumpToItem(geometry, 0), 1e15)).toEqual(end);
    expect(jumpToItem(geometry, 99)).toEqual(end);
    expect(readScrollWindow(geometry, end).end).toBe(100);
    expect(endPosition(variable(3))).toEqual(INITIAL_POSITION);
  });

  it('scrolls through an item taller than the viewport', () => {
    const geometry = variable(5, index => (index === 1 ? 1000 : 20));
    let position = movePosition(geometry, INITIAL_POSITION, 20);
    expect(position).toEqual({index: 1, offset: 0});
    position = movePosition(geometry, position, 600);
    expect(position).toEqual({index: 1, offset: 600});
    expect(readScrollWindow(geometry, position)).toEqual({start: 0, end: 5});
    expect(movePosition(geometry, position, 1e6)).toEqual({
      index: 1,
      offset: 740,
    });
  });

  it('maps the scrollbar to the logical position, not to pixels', () => {
    // Small items first, then large ones: half of the pixels lie in the last tenth.
    const geometry = variable(1_000, index => (index < 900 ? 20 : 180));
    const half = positionAtFraction(geometry, 0.5);
    expect(half.index).toBe(499);
    expect(scrollFraction(geometry, half)).toBeCloseTo(0.5, 9);
    expect(scrollFraction(geometry, endPosition(geometry))).toBe(1);
    expect(positionAtFraction(geometry, 2)).toEqual(endPosition(geometry));
    expect(positionAtFraction(geometry, -1)).toEqual(INITIAL_POSITION);
    expect(logicalPosition(geometry, {index: 950, offset: 45})).toBe(950.25);
  });

  it('steps to the next or previous item at the offset clamped to its size', () => {
    const geometry = variable(1_000);
    // Sizes run 60, 20, 20, 60, 20, ...
    expect(stepPosition(geometry, {index: 3, offset: 12}, 1)).toEqual({
      index: 4,
      offset: 12,
    });
    expect(stepPosition(geometry, {index: 3, offset: 12}, -1)).toEqual({
      index: 2,
      offset: 12,
    });
    // From 50 px into a 60 px item, one step lands on the next item, not three.
    expect(stepPosition(geometry, {index: 0, offset: 50}, 1)).toEqual({
      index: 1,
      offset: 19,
    });
    expect(stepPosition(geometry, {index: 1, offset: 19}, -1)).toEqual({
      index: 0,
      offset: 19,
    });
    expect(stepPosition(geometry, {index: 0, offset: 50}, -1)).toEqual(
      INITIAL_POSITION,
    );
    // An offset that fits the next item stays, fractions included.
    expect(stepPosition(geometry, {index: 0, offset: 19.5}, 1)).toEqual({
      index: 1,
      offset: 19.5,
    });
    expect(stepPosition(geometry, endPosition(geometry), 1)).toEqual(
      endPosition(geometry),
    );
    expect(stepPosition(fixed, {index: 3, offset: 12}, -1)).toEqual({
      index: 2,
      offset: 12,
    });
  });

  it('steps forwards from the last item without reading a size past the axis', () => {
    const inside = (count: number, size: number) => (index: number) => {
      if (index < 0 || index >= count) {
        throw new RangeError(`no item ${index}`);
      }
      return size;
    };
    for (const geometry of [
      variable(1, inside(1, 400)),
      variable(3, inside(3, 400)),
    ]) {
      const end = endPosition(geometry);
      expect(stepPosition(geometry, end, 1)).toEqual(end);
    }
  });

  it('mounts the viewport plus four items each side from the actual sizes', () => {
    const geometry = variable(1_000_000_000);
    const position = {index: 750_000_000, offset: 50};
    // The rest of item 0 and items 1 to 10 cover 330 px of the 320 px viewport.
    const range = readScrollWindow(geometry, position);
    expect(range).toEqual({start: 749_999_996, end: 750_000_015});
    expect(coversViewport(geometry, position, range)).toBe(true);
    expect(
      coversViewport(geometry, movePosition(geometry, position, 120), range),
    ).toBe(true);
    expect(
      coversViewport(geometry, movePosition(geometry, position, 200), range),
    ).toBe(false);
    expect(readScrollWindow(variable(0), INITIAL_POSITION)).toEqual({
      start: 0,
      end: 0,
    });
  });

  it('bounds every walk by the viewport, whatever the count', () => {
    for (const itemCount of [100, 1_000_000_000]) {
      const {counter, getSize} = counted(mixed);
      const geometry = variable(itemCount, getSize);
      const bound = 2 * (2 * Math.ceil(320 / 16) + 2) + 64;
      const check = (run: () => unknown) => {
        counter.calls = 0;
        run();
        expect(counter.calls).toBeLessThanOrEqual(bound);
        return counter.calls;
      };
      const middle = jumpToItem(geometry, Math.floor(itemCount / 2));
      expect(check(() => endPosition(geometry))).toBeGreaterThan(0);
      check(() => movePosition(geometry, middle, 1e12));
      check(() => movePosition(geometry, middle, -1e12));
      check(() => movePosition(geometry, middle, 9_999));
      check(() => readScrollWindow(geometry, middle));
      check(() => coversViewport(geometry, middle, {start: 0, end: 1}));
      check(() => positionAtFraction(geometry, 0.37));
      check(() => scrollFraction(geometry, middle));
    }
  });

  it('reads at most 3 viewports of minimum-size items plus a typical item per call', () => {
    for (const itemCount of [10_000, 1_000_000_000]) {
      const {counter, getSize} = counted(() => 16);
      // A typical size far above the actual sizes makes the longest walk.
      const geometry = {...variable(itemCount, getSize), itemHeight: 2_000};
      const bound = 3 * Math.ceil(320 / 16) + Math.ceil(2_000 / 16) + 3;
      for (const delta of [711, 1_999, 99_999, 1e9, -1_999, -1e9]) {
        counter.calls = 0;
        movePosition(geometry, jumpToItem(geometry, itemCount / 2), delta);
        expect(counter.calls).toBeGreaterThan(0);
        expect(counter.calls).toBeLessThanOrEqual(bound);
      }
    }
  });

  it('estimates a move beyond two viewports from the typical size', () => {
    const geometry = variable(1_000_000_000, () => 20);
    expect(movePosition(geometry, INITIAL_POSITION, 1_000_000)).toEqual({
      index: 25_021,
      offset: 0,
    });
    expect(
      movePosition(geometry, {index: 25_021, offset: 0}, -1_000_000),
    ).toEqual({index: 0, offset: 0});
  });

  it('keeps every mounted range within the window budget', () => {
    const geometry = variable(1_000_000, index => 16 + ((index * 7919) % 50));
    const budget = Math.ceil(320 / 16) + 9;
    let position = INITIAL_POSITION;
    for (let step = 0; step < 200; step++) {
      position = movePosition(geometry, position, 97 + step * 13);
      const range = readScrollWindow(geometry, position);
      expect(range.end - range.start).toBeLessThanOrEqual(budget);
      expect(coversViewport(geometry, position, range)).toBe(true);
      expect(
        itemDistance(geometry, position.index, range.end) - position.offset,
      ).toBeGreaterThanOrEqual(320);
    }
  });

  it('keeps the first item and its offset when sizes change, clamped when it shrinks', () => {
    const before = variable(1_000);
    const after = variable(1_000, index => (index === 500 ? 12 : 44));
    expect(resizePosition(before, after, {index: 500, offset: 10})).toEqual({
      index: 500,
      offset: 10,
    });
    expect(resizePosition(before, after, {index: 501, offset: 15})).toEqual({
      index: 501,
      offset: 15,
    });
    const shrunk = variable(1_000, () => 18);
    expect(resizePosition(before, shrunk, {index: 300, offset: 50})).toEqual({
      index: 301,
      offset: 0,
    });
    expect(resizePosition(before, after, endPosition(before))).toEqual(
      endPosition(after),
    );
    expect(
      resizePosition(before, variable(10), {index: 600, offset: 0}),
    ).toEqual(endPosition(variable(10)));
    // The items after the first one shrink until the axis ends before it.
    const small = variable(1_000, () => 16);
    expect(endPosition(small)).toEqual({index: 980, offset: 0});
    expect(resizePosition(before, small, {index: 985, offset: 10})).toEqual(
      endPosition(small),
    );
  });

  it('reads no size of the previous axis past a smaller count', () => {
    const before = variable(1_000, index => {
      if (index >= 512) {
        throw new RangeError(`no item ${index}`);
      }
      return 32;
    });
    const after = variable(512, () => 32);
    expect(resizePosition(before, after, {index: 501, offset: 4})).toEqual({
      index: 501,
      offset: 4,
    });
    expect(resizePosition(before, after, {index: 990, offset: 0})).toEqual(
      endPosition(after),
    );
  });

  it('keeps the start of an axis that fitted when its items grow', () => {
    const fitted = variable(4, () => 20);
    expect(endPosition(fitted)).toEqual(INITIAL_POSITION);
    expect(
      resizePosition(
        fitted,
        variable(4, () => 200),
        INITIAL_POSITION,
      ),
    ).toEqual(INITIAL_POSITION);
  });

  it('raises the minimum of a size function, in whole pixels, until the worst case fits', () => {
    const rows = {count: 1e9, viewport: 2_160, minimum: 16, isVariable: true};
    const columns = {
      count: 1e6,
      viewport: 3_840,
      minimum: 24,
      isVariable: true,
    };
    const [row, column] = fitMinimums(rows, columns);
    expect(Number.isInteger(row) && Number.isInteger(column)).toBe(true);
    const slots = (count: number, viewport: number, minimum: number) =>
      Math.min(count, Math.ceil(viewport / minimum) + 9);
    expect(
      (slots(1e9, 2_160, row) + 1) * slots(1e6, 3_840, column),
    ).toBeLessThanOrEqual(16_384);
    expect(row).toBeGreaterThanOrEqual(16);
    expect(column).toBeGreaterThanOrEqual(24);
    expect(
      fitMinimums({...rows, viewport: 320}, {...columns, viewport: 552}),
    ).toEqual([16, 24]);
    expect(
      fitMinimums({...rows, isVariable: false}, {...columns, minimum: 24}),
    ).toEqual([16, expect.any(Number)]);
    expect(
      fitMinimums({...rows, isVariable: false}, {...columns, minimum: 24})[1],
    ).toBeGreaterThan(24);
    expect(fitMinimums(rows, columns, 1)[0]).toBeGreaterThanOrEqual(row);
  });

  it('throws when no minimum can rise far enough to fit the budget', () => {
    // Fixed 40 px rows in the largest viewport leave too few columns, however wide.
    expect(() =>
      fitMinimums(
        {count: 1e9, viewport: 65_536, minimum: 40, isVariable: false},
        {count: 1e6, viewport: 3_840, minimum: 24, isVariable: true},
      ),
    ).toThrow('Table Infinity viewport exceeds the mounted cell budget.');
    expect(() =>
      fitMinimums(
        {count: 1e9, viewport: 2_160, minimum: 16, isVariable: false},
        {count: 1e6, viewport: 3_840, minimum: 24, isVariable: false},
      ),
    ).toThrow('Table Infinity viewport exceeds the mounted cell budget.');
  });

  it('refuses a minimum of 0 instead of raising it forever', () => {
    expect(() =>
      fitMinimums(
        {count: 1e9, viewport: 2_160, minimum: 0, isVariable: true},
        {count: 1e6, viewport: 3_840, minimum: 24, isVariable: true},
      ),
    ).toThrow(
      'Table Infinity minimumRowHeight must be a finite number above 0',
    );
  });
});
