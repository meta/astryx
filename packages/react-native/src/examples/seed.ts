// Copyright (c) Meta Platforms, Inc. and affiliates.

import {elementNames, renderElementTree} from './renderElementTree';
import type {ElementRegistry, ExampleContract} from './types';

interface ManifestEntry {
  name: string;
  demoDefaults?: Record<string, unknown> | null;
}

let manifestEntries: Map<string, ManifestEntry> | undefined;
/**
 * Every manifest name with its demoDefaults, from demo-defaults.generated.json (the generator's slice of the manifest:
 * every name, its demoDefaults verbatim; the whole manifest copy, manifest.generated.json, is for tooling). Required on
 * first seed, not when the examples entry loads, so an app that imports `…/examples` to list names reads none of it.
 */
function entries(): Map<string, ManifestEntry> {
  if (!manifestEntries) {
    const {components} = require('./demo-defaults.generated.json') as {
      components: Record<string, Record<string, unknown> | null>;
    };
    manifestEntries = new Map(
      Object.entries(components).map(([name, demoDefaults]) => [
        name,
        {name, demoDefaults},
      ]),
    );
  }
  return manifestEntries;
}

export interface SeedOptions {
  /** Replaces the root barrel when resolving `__element` names (tests, compositions). */
  elements?: ElementRegistry;
}

export interface SeedReport {
  props: Record<string, unknown>;
  /** demoDefaults keys removed, with the reason; the doc site lists them, nothing is silently lost. */
  dropped: ReadonlyArray<{key: string; reason: string}>;
}

/**
 * The full seeding result for a manifest name (see `seed`), with every dropped key and its reason.
 * Rules (A §5.2, upstream-gaps G20):
 * 1. a key the contract does not declare (core or either platform) is dropped as web-only;
 * 2. a projected prop maps its web value to the RN value (`'100%'` → `'fill'`); an unmapped value is dropped;
 * 3. an element tree that names a host element (`div`, `input`) or a name outside the catalog manifest is
 *    web playground content and is dropped; a catalog name the library does not export yet throws
 *    (a coverage gap, not something to paper over);
 * 4. `null`/`undefined` values are dropped.
 */
export function seedReport(
  name: string,
  contract: ExampleContract,
  options: SeedOptions = {},
): SeedReport {
  const entry = entries().get(name);
  if (!entry) {
    throw new Error(`seed: "${name}" is not a manifest name`);
  }
  const allowed = new Set([
    ...Object.keys(contract.core),
    ...contract.platforms.ios,
    ...contract.platforms.android,
  ]);
  const props: Record<string, unknown> = {};
  const dropped: Array<{key: string; reason: string}> = [];
  for (const [key, value] of Object.entries(entry.demoDefaults ?? {})) {
    if (!allowed.has(key)) {
      dropped.push({
        key,
        reason: 'not in the RN contract (web-only or undeclared)',
      });
      continue;
    }
    if (value === null || value === undefined) {
      dropped.push({key, reason: 'no value'});
      continue;
    }
    const projection = contract.projections[key];
    if (projection) {
      const mapped = Object.entries(projection).find(
        ([, web]) => web === String(value),
      );
      if (!mapped) {
        dropped.push({
          key,
          reason: `web value ${JSON.stringify(value)} has no portable projection`,
        });
        continue;
      }
      props[key] = mapped[0];
      continue;
    }
    const names = elementNames(value);
    const foreign = names.filter(
      element => /^[a-z]/.test(element) || !entries().has(element),
    );
    if (foreign.length) {
      dropped.push({
        key,
        reason: `element tree uses ${[...new Set(foreign)].join(', ')}, outside the catalog`,
      });
      continue;
    }
    props[key] = names.length
      ? renderElementTree(value, options.elements)
      : value;
  }
  return {props, dropped};
}

/** demoDefaults from the manifest, filtered by the contract, projections mapped, element trees converted. */
export function seed<P>(
  name: string,
  contract: ExampleContract,
  options: SeedOptions = {},
): Partial<P> {
  return seedReport(name, contract, options).props as Partial<P>;
}
