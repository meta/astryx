// Copyright (c) Meta Platforms, Inc. and affiliates.
/** The resting inset the drawn search row and sticky headers are placed by (nextRestTop). */
import {nextRestTop} from './stickyScroll';
import type {RestTop} from './stickyScroll';

const run = (steps: Array<[number, number, boolean]>): number => {
  let rest: RestTop | null = null;
  for (const [top, width, large] of steps) {
    rest = nextRestTop(rest, top, width, large);
  }
  return rest!.top;
};

describe('nextRestTop', () => {
  it('keeps the largest report in one mode (a collapsing large title reports less as it collapses)', () => {
    expect(
      run([
        [164, 390, true],
        [120, 390, true],
        [116, 390, true],
      ]),
    ).toBe(164);
  });

  it('takes the first report after a title-mode change as it is, even smaller (the change arrives before the report)', () => {
    // A composed header turns the default large title into a small bar: JavaScript sees the change while the inset is
    // still the large bar's 164, then the host reports 0 (content below the small bar).
    expect(
      run([
        [164, 390, true],
        [164, 390, false],
        [0, 390, false],
      ]),
    ).toBe(0);
    // After that, larger reports raise it again; smaller ones do not lower it.
    expect(
      run([
        [164, 390, true],
        [164, 390, false],
        [0, 390, false],
        [40, 390, false],
        [10, 390, false],
      ]),
    ).toBe(40);
  });

  it('a width change resets to the inset at the change, then keeps the largest (a later smaller report is a collapse)', () => {
    // An Android rotation: the medium bar keeps its height, then the user scrolls and it collapses.
    expect(
      run([
        [164, 390, true],
        [164, 844, true],
        [120, 844, true],
      ]),
    ).toBe(164);
    expect(
      run([
        [164, 390, true],
        [100, 844, true],
        [140, 844, true],
      ]),
    ).toBe(140);
  });

  it('when the report came before the change, the value at the change stands', () => {
    expect(
      run([
        [164, 390, true],
        [0, 390, true],
        [0, 390, false],
        [0, 390, false],
      ]),
    ).toBe(0);
  });
});
