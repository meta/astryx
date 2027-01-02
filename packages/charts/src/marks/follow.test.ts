// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file marks/follow.test.ts
 * @input The source of Chart, the utility marks and follow()
 * @output Fails when Chart or a utility mark reaches the link code at run
 *   time, so a page that never calls follow() would bundle it, or when line()
 *   or bar() reaches any link module
 * @position Source import-graph test; needs no build
 */

import {describe, expect, it} from 'vitest';
import {runtimeImports} from '../__tests__/importGraph';

const LINK_CODE = ['marks/follow.ts', 'marks/seriesLink.ts'];

describe('the link code loads only with follow()', () => {
  it('reaches the link code from follow()', () => {
    const reached = runtimeImports('marks/follow.ts');
    expect(reached).toContain('marks/seriesLink.ts');
    expect(reached).toContain('marks/linkHook.ts');
  });

  it.each(['marks/line.tsx', 'marks/bar.tsx'])(
    'reaches no link module from %s',
    entry => {
      const reached = runtimeImports(entry);
      expect(reached.size).toBeGreaterThan(1);
      expect(
        [...LINK_CODE, 'marks/linkHook.ts', 'sharedSlot.ts'].filter(file =>
          reached.has(file),
        ),
      ).toEqual([]);
    },
  );

  it.each(['Chart.tsx', 'marks/band.tsx', 'marks/errorBar.tsx'])(
    'does not reach the link code from %s',
    entry => {
      const reached = runtimeImports(entry);
      expect(reached.size).toBeGreaterThan(1);
      expect(LINK_CODE.filter(file => reached.has(file))).toEqual([]);
    },
  );
});
