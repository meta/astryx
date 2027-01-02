// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file __tests__/importGraph.ts
 * @input A package source module, as a path relative to `src`
 * @output Every package module it reaches through runtime imports
 * @position Test helper for the source import-graph tests that keep optional
 *   features out of pages that do not use them; needs no build
 */

import {existsSync, readFileSync, statSync} from 'node:fs';
import {dirname, join, relative} from 'node:path';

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
export function runtimeImports(entry: string): Set<string> {
  const seen = new Set<string>();
  const queue = [join(SRC, entry)];
  for (let file = queue.pop(); file !== undefined; file = queue.pop()) {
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
