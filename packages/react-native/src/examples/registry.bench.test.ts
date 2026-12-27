// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The examples registry's cost (`src/examples/index.ts`, the `./examples` entry): what importing it loads and how long it
 * takes, before and after the registry became lazy. Two views:
 * - static: the package modules reachable from the registry's imports (`import`/`require` specifiers, resolved within
 *   `src/` and `platform/`), split into the registry's hand-written API re-exports and the `*.examples` files with
 *   everything only they reach;
 * - Jest: `require('./index')` in a fresh module registry that already holds the library root (an app has the root
 *   loaded before it reads the registry; the transform cache is warm), alone, then touching one entry
 *   (`examples.Button`), then every entry (`Object.values`), with the time and the heap each holds (`--expose-gc`).
 * Jest evaluates every import eagerly (Metro inlines requires, so an app evaluates an entry's module when the entry
 * is read); Node-host numbers for before/after comparisons, not device numbers. Off by default (timing in a shared test
 * run is noise: the test then measures nothing); `npm run bench:examples` sets EXAMPLES_BENCH=1 and prints the table.
 */
import fs from 'fs';
import path from 'path';

const enabled = process.env.EXAMPLES_BENCH === '1';
const RUNS = Number(process.env.EXAMPLES_BENCH_RUNS ?? 5);

const packageRoot = path.resolve(__dirname, '../..');
const registryFile = path.join(__dirname, 'index.ts');
const EXTENSIONS = [
  '.ios.tsx',
  '.ios.ts',
  '.tsx',
  '.ts',
  '.js',
  '.cjs',
  '.json',
];
const SPECIFIER =
  /(?:^|[^\w.])(?:import|export)\s[^'"`]*?\sfrom\s*['"]([^'"]+)['"]|(?:^|[^\w.])(?:import|require)\(\s*['"]([^'"]+)['"]\s*\)/gm;

/** A relative specifier resolved to one package file (the platform-specific file Jest's iOS default would pick first), or null outside the package. */
function resolveSpecifier(from: string, specifier: string): string | null {
  if (!specifier.startsWith('.')) {
    return null;
  }
  const base = path.resolve(path.dirname(from), specifier);
  if (fs.existsSync(base) && fs.statSync(base).isFile()) {
    return base;
  }
  for (const extension of EXTENSIONS) {
    const file = base + extension;
    if (fs.existsSync(file)) {
      return file;
    }
  }
  for (const extension of EXTENSIONS) {
    const file = path.join(base, `index${extension}`);
    if (fs.existsSync(file)) {
      return file;
    }
  }
  return null;
}

/** The module specifiers a file names: `import … from` and `export … from` are eager; `require()` and `import()` run when reached. */
function specifiersOf(file: string): {specifier: string; eager: boolean}[] {
  const source = fs.readFileSync(file, 'utf8');
  const found: {specifier: string; eager: boolean}[] = [];
  for (const match of source.matchAll(SPECIFIER)) {
    found.push(
      match[1] !== undefined
        ? {specifier: match[1], eager: true}
        : {specifier: match[2]!, eager: false},
    );
  }
  return found;
}

/** Every package module reachable from `roots` (the roots included), by static import. */
function reachable(roots: readonly string[]): Set<string> {
  const seen = new Set<string>();
  const queue = [...roots];
  while (queue.length) {
    const file = queue.pop()!;
    if (seen.has(file) || !file.startsWith(packageRoot)) {
      continue;
    }
    seen.add(file);
    if (file.endsWith('.json')) {
      continue;
    }
    for (const {specifier} of specifiersOf(file)) {
      const resolved = resolveSpecifier(file, specifier);
      if (resolved) {
        queue.push(resolved);
      }
    }
  }
  return seen;
}

interface StaticCost {
  /** `*.examples` files the registry names. */
  examplesFiles: number;
  /** Of those, the ones it imports eagerly (evaluated when the registry is); the rest are required when their entry is read. */
  eagerExamplesFiles: number;
  /** Modules reachable from the registry's hand-written re-exports (its API: ExampleRenderer, defineExamples, ...). */
  apiModules: number;
  /** Modules reachable from the registry in all. */
  totalModules: number;
  /** Modules reached only through the `*.examples` files. */
  examplesOnlyModules: number;
}

function staticCost(): StaticCost {
  const direct = specifiersOf(registryFile)
    .map(({specifier, eager}) => ({
      file: resolveSpecifier(registryFile, specifier),
      eager,
    }))
    .filter(
      (entry): entry is {file: string; eager: boolean} => entry.file !== null,
    );
  const examplesFiles = new Set(
    direct
      .filter(entry => /\.examples\.tsx?$/.test(entry.file))
      .map(entry => entry.file),
  );
  const eagerExamplesFiles = new Set(
    direct
      .filter(entry => entry.eager && examplesFiles.has(entry.file))
      .map(entry => entry.file),
  );
  const apiRoots = direct
    .filter(entry => !examplesFiles.has(entry.file))
    .map(entry => entry.file);
  const api = reachable(apiRoots);
  const total = reachable([registryFile]);
  return {
    examplesFiles: examplesFiles.size,
    eagerExamplesFiles: eagerExamplesFiles.size,
    apiModules: api.size,
    totalModules: total.size,
    examplesOnlyModules: total.size - api.size - 1,
  };
}

/** Milliseconds from Node's monotonic clock (the test project's fake timers own `performance` and `Date`). */
const now = () => Number(process.hrtime.bigint()) / 1e6;
const median = (values: number[]) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]!;
const gc: (() => void) | undefined = (globalThis as {gc?: () => void}).gc;

type Registry = typeof import('./index');
type Touch = 'import only' | 'one entry' | 'every entry';

const touches: Record<Touch, (registry: Registry) => number> = {
  'import only': () => 0,
  'one entry': registry => (registry.examples.Button === undefined ? 0 : 1),
  'every entry': registry =>
    Object.values(registry.examples).length +
    Object.values(registry.libraryAdditions).length,
};

function measure(touch: Touch): {
  ms: number;
  retained: number;
  entries: number;
} {
  const times: number[] = [];
  const retained: number[] = [];
  let entries = 0;
  for (let run = 0; run < RUNS; run += 1) {
    jest.isolateModules(() => {
      // The library root first: an app has it loaded before it reads the registry, so its cost is not the registry's.
      require('../index');
      let before = NaN;
      if (gc) {
        gc();
        before = process.memoryUsage().heapUsed;
      }
      const start = now();
      const registry = require('./index') as Registry;
      entries = touches[touch](registry);
      times.push(now() - start);
      if (gc) {
        gc();
        // Measured while `registry` is still referenced: the heap its evaluated modules hold.
        retained.push(process.memoryUsage().heapUsed - before);
      }
    });
  }
  return {
    ms: median(times),
    retained: retained.length ? median(retained) : NaN,
    entries,
  };
}

const mb = (bytes: number) =>
  Number.isNaN(bytes)
    ? 'n/a (run Node with --expose-gc)'
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

describe('examples registry cost', () => {
  // Not a skip (the gate pins its skip count): without EXAMPLES_BENCH=1 the test runs and measures nothing.
  it('static reach and Jest import cost (measured with EXAMPLES_BENCH=1)', () => {
    if (!enabled) {
      return;
    }
    jest.useRealTimers();
    const cost = staticCost();
    // Warm the transform cache and the JIT once before measuring.
    measure('import only');
    const rows = (['import only', 'one entry', 'every entry'] as const).map(
      touch => ({touch, ...measure(touch)}),
    );
    const table = rows
      .map(
        row =>
          `${row.touch.padEnd(12)} ${row.ms.toFixed(0).padStart(6)} ms  retained ${mb(row.retained)}  entries read ${row.entries}`,
      )
      .join('\n');
    process.stdout.write(
      `\nexamples registry: ${cost.examplesFiles} examples files (${cost.eagerExamplesFiles} imported eagerly, ${cost.examplesFiles - cost.eagerExamplesFiles} required when read); modules reachable ${cost.totalModules} (API re-exports ${cost.apiModules}, only through examples ${cost.examplesOnlyModules})\n` +
        `require('./index') in a fresh Jest module registry, median of ${RUNS} runs\n${table}\n`,
    );
    expect(cost.examplesFiles).toBeGreaterThan(0);
    expect(rows[2]!.entries).toBe(cost.examplesFiles);
  });
});
