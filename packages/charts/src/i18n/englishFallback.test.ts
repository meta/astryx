// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file englishFallback.test.ts
 * @input The generated Charts English maps, the generated locale catalogs,
 *   Core's resolver, and scripts/i18n-english-fallback.mjs
 * @output Derivation, wiring and resolution-parity tests for the English that
 *   Charts modules register
 * @position Proves every catalog key a Charts module names is in that
 *   module's own map, and resolves exactly as it does with the whole English
 *   catalog, in every shipped locale's fallback path. Core's
 *   i18n/__tests__/englishFallback.test.ts proves the same for Core modules.
 */

import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {describe, expect, it} from 'vitest';
import {
  CHARTS_ENGLISH_FALLBACK_DIR,
  CHARTS_FALLBACK_PACKAGE,
  CHARTS_SRC_DIR,
  CORE_SRC_DIR,
  collectEnglishFallbackSlices,
  findWiringProblems,
  getSliceModuleName,
} from '../../../../scripts/i18n-english-fallback.mjs';

type RuntimeCatalog = Readonly<Record<string, string>>;
type Resolve = (
  key: string,
  values: Record<string, unknown> | undefined,
) => string;

async function importFile<T>(file: string): Promise<T> {
  return (await import(/* @vite-ignore */ pathToFileURL(file).href)) as T;
}

/** Load every generated module under `dir`, keyed by its path relative to `dir`. */
async function loadGenerated(
  dir: string,
): Promise<Record<string, RuntimeCatalog>> {
  const files = fs
    .readdirSync(dir, {recursive: true, encoding: 'utf8'})
    .filter(file => file.endsWith('.generated.ts'))
    .map(file => file.split(path.sep).join('/'));
  const entries = await Promise.all(
    files.map(
      async file =>
        [
          file,
          (await importFile<{default: RuntimeCatalog}>(path.join(dir, file)))
            .default,
        ] as const,
    ),
  );
  return Object.fromEntries(entries);
}

const localeCatalogs = Object.fromEntries(
  Object.entries(
    await loadGenerated(path.join(CORE_SRC_DIR, 'i18n', 'generated-locales')),
  ).map(([file, catalog]) => [file.slice(0, -'.generated.ts'.length), catalog]),
);
const enCatalog = localeCatalogs.en;
const slices = await loadGenerated(CHARTS_ENGLISH_FALLBACK_DIR);
const {getResolve} = await importFile<{
  getResolve: (
    locale: string,
    messages: Record<string, RuntimeCatalog>,
    overrides: undefined,
    english: RuntimeCatalog,
  ) => Resolve;
}>(path.join(CORE_SRC_DIR, 'i18n', 'resolve.ts'));

describe('Charts English fallback', () => {
  it('derives one map per Charts module that names catalog keys, holding exactly those keys', () => {
    const expected = collectEnglishFallbackSlices(enCatalog, CHARTS_SRC_DIR);
    expect([...expected.keys()]).toEqual(
      expect.arrayContaining(['Chart.tsx', 'ChartLegend.tsx']),
    );
    expect(new Set(Object.keys(slices))).toEqual(
      new Set([...expected.keys()].map(getSliceModuleName)),
    );
    for (const [sourceRel, keys] of expected) {
      expect(
        new Set(Object.keys(slices[getSliceModuleName(sourceRel)])),
        sourceRel,
      ).toEqual(new Set(keys));
    }
  });

  it('wires every such module to register its own map, and none to the whole catalog', () => {
    expect(
      findWiringProblems(
        collectEnglishFallbackSlices(enCatalog, CHARTS_SRC_DIR),
        CHARTS_SRC_DIR,
        CHARTS_FALLBACK_PACKAGE,
      ),
    ).toEqual([]);
  });

  it('holds the same English as the whole catalog', () => {
    for (const slice of Object.values(slices)) {
      for (const [key, message] of Object.entries(slice)) {
        expect(message, key).toBe(enCatalog[key]);
      }
    }
  });

  it('resolves every key each module names exactly as the whole catalog does, in every shipped locale', () => {
    expect(Object.keys(localeCatalogs).length).toBeGreaterThan(2);
    let compared = 0;
    for (const [locale, catalog] of Object.entries(localeCatalogs)) {
      for (const messages of [{[locale]: catalog}, {}]) {
        const full = getResolve(locale, messages, undefined, enCatalog);
        for (const slice of Object.values(slices)) {
          const sliced = getResolve(locale, messages, undefined, slice);
          for (const key of Object.keys(slice)) {
            expect(sliced(key, undefined), `${locale} ${key}`).toBe(
              full(key, undefined),
            );
            compared += 1;
          }
        }
      }
    }
    expect(compared).toBeGreaterThan(Object.keys(localeCatalogs).length * 2);
  });
});
