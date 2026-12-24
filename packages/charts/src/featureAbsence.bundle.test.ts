// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file featureAbsence.bundle.test.ts
 * @input Chart with bar or line marks, with and without axes, grid and
 *   tooltip, imported from the defining modules and from the package entry,
 *   bundled and minified by esbuild for production
 * @output Fails when a plain chart page bundles a module of point mode or
 *   mark links that it does not use, or when the probe stops finding those
 *   modules on a page that uses them
 * @position Bundle evidence that point mode and mark links ship only to the
 *   pages that use them. It checks which modules a page holds, never byte
 *   sizes.
 */

import {afterAll, describe, expect, it} from 'vitest';
import {createBundler} from './__tests__/bundle';

const bundler = createBundler('feature-absence');
afterAll(() => {
  bundler.dispose();
});

/** The package modules with code in a production page built from these imports. */
function modulesOf(lines: readonly string[]): readonly string[] {
  return bundler.bundle(lines.join('\n'), __dirname, 'production').modules;
}

/**
 * Optional features and the modules that only their pages may hold. A page
 * gets a module by importing the feature's mark or helper.
 */
const FEATURE_MODULES: Readonly<Record<string, readonly string[]>> = {
  'point mode (dot marks)': ['pointMode.tsx', 'pointPick.ts'],
  'mark links (follow)': ['marks/follow.ts', 'marks/seriesLink.ts'],
};

const PLAIN_PAGES: Readonly<Record<string, readonly string[]>> = {
  'Chart and bar with axes, grid and tooltip': [
    "import {Chart} from './Chart';",
    "import {ChartAxis} from './ChartAxis';",
    "import {ChartGrid} from './ChartGrid';",
    "import {ChartTooltip} from './ChartTooltip';",
    "import {bar} from './marks/bar';",
    "console.log(Chart, ChartAxis, ChartGrid, ChartTooltip, bar('y'));",
  ],
  'Chart and line': [
    "import {Chart} from './Chart';",
    "import {line} from './marks/line';",
    "console.log(Chart, line('y'));",
  ],
  // The package entry re-exports every feature. A page that imports from it
  // must still ship only what it uses.
  'Chart and bar with axes, grid and tooltip from the package entry': [
    "import {Chart, ChartAxis, ChartGrid, ChartTooltip, bar} from './index';",
    "console.log(Chart, ChartAxis, ChartGrid, ChartTooltip, bar('y'));",
  ],
  'Chart and line from the package entry': [
    "import {Chart, line} from './index';",
    "console.log(Chart, line('y'));",
  ],
};

describe('point mode and mark links in a plain chart bundle', () => {
  it.each(Object.entries(PLAIN_PAGES))(
    'leaves point mode and mark links out of a page with %s',
    (_, lines) => {
      const modules = modulesOf(lines);
      expect(modules).toContain('Chart.tsx');
      const shipped = Object.entries(FEATURE_MODULES).flatMap(
        ([feature, files]) =>
          files
            .filter(file => modules.includes(file))
            .map(file => `${feature}: ${file}`),
      );
      expect(shipped).toEqual([]);
    },
  );

  // The probe finds each feature module on a page that uses the feature, so
  // an empty result above is not a probe that finds nothing.
  it.each([
    [
      'point mode (dot marks)',
      'the defining module',
      ["import {dot} from './marks/dot';", "console.log(dot('y'));"],
    ],
    [
      'point mode (dot marks)',
      'the package entry',
      ["import {dot} from './index';", "console.log(dot('y'));"],
    ],
    [
      'mark links (follow)',
      'the defining modules',
      [
        "import {follow} from './marks/follow';",
        "import {line} from './marks/line';",
        "console.log(follow(line('y')));",
      ],
    ],
  ])(
    'finds the %s modules on a page that imports it from %s',
    (feature, _, lines) => {
      const modules = modulesOf(["import {Chart} from './Chart';", ...lines]);
      for (const file of FEATURE_MODULES[feature]) {
        expect(modules).toContain(file);
      }
    },
  );
});
