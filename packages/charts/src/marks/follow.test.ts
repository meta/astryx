// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file marks/follow.test.ts
 * @input The source of Chart, the utility marks and follow()
 * @output Fails when Chart or a utility mark reaches the link code at run
 *   time, so a page that never calls follow() would bundle it, or when line()
 *   or bar() reaches any link module
 * @position Source import-graph test; needs no build
 */

import {existsSync, readFileSync, statSync} from 'node:fs';
import {dirname, join, relative} from 'node:path';
import {describe, expect, it} from 'vitest';

const SRC = join(__dirname, '..');

// Runtime imports only: `import type` and `export type` bring no code.
const IMPORT =
  /^(?:import|export)\s+(?!type\s)(?:[^'";]*?\sfrom\s+)?['"](\.[^'"]+)['"]/gm;

function resolveModule(from: string, specifier: string): string | null {
  const base = join(dirname(from), specifier);
  return (
    [base, `${base}.ts`, `${base}.tsx`].find(
      file => existsSync(file) && statSync(file).isFile(),
    ) ?? null
  );
}

/** Every package module that `entry` reaches through runtime imports. */
function runtimeImports(entry: string): Set<string> {
  const seen = new Set<string>();
  const queue = [join(SRC, entry)];
  while (queue.length > 0) {
    const file = queue.pop()!;
    const name = relative(SRC, file);
    if (seen.has(name)) {
      continue;
    }
    seen.add(name);
    for (const match of readFileSync(file, 'utf8').matchAll(IMPORT)) {
      const target = resolveModule(file, match[1]);
      if (target) {
        queue.push(target);
      }
    }
  }
  return seen;
}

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
