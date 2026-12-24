// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file pointMode.test.ts
 * @input The source of Chart, ChartTooltip, the chrome and every mark
 * @output Fails when Chart, the chrome or a mark that is not a dot mark
 *   reaches point mode or the point pick at run time, so a page without a
 *   dot mark would bundle them, or when a dot mark stops bringing them
 * @position Source import-graph test; needs no build
 */

import {describe, expect, it} from 'vitest';
import {runtimeImports} from './__tests__/importGraph';

const POINT_CODE = ['pointMode.tsx', 'pointPick.ts'];

describe('point mode loads only with a dot mark', () => {
  it.each(['marks/dot.tsx', 'marks/dotGL.tsx', 'marks/dotGLInteractive.tsx'])(
    'reaches point mode from %s',
    entry => {
      const reached = runtimeImports(entry);
      expect(reached).toContain('pointMode.tsx');
      expect(reached).toContain('pointPick.ts');
      expect(reached).toContain('marks/pointModeHook.ts');
    },
  );

  it.each([
    'Chart.tsx',
    'ChartTooltip.tsx',
    'ChartAxis.tsx',
    'ChartGrid.tsx',
    'ChartLegend.tsx',
    'marks/area.tsx',
    'marks/band.tsx',
    'marks/bar.tsx',
    'marks/candlestick.tsx',
    'marks/errorBar.tsx',
    'marks/heatmapGL.tsx',
    'marks/line.tsx',
    'marks/referenceLine.tsx',
    'marks/streamGL.tsx',
    'marks/trendLine.tsx',
  ])('does not reach point mode from %s', entry => {
    const reached = runtimeImports(entry);
    expect(reached.size).toBeGreaterThan(1);
    expect(POINT_CODE.filter(file => reached.has(file))).toEqual([]);
  });

  it('gives ChartTooltip only the slot', () => {
    expect(runtimeImports('ChartTooltip.tsx')).toContain(
      'marks/pointModeHook.ts',
    );
  });
});
