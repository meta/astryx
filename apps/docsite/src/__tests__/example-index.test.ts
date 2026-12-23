// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The example index matches what each docsite page shows.
 *
 * @input The generated component registry, example registry and example
 *   index (scripts/generate-data.mjs writes all three).
 * @output A failure when the index's live or setup count for a page differs
 *   from the examples that page renders.
 * @position scripts/check-new-export-examples.mjs reads the index to decide
 *   whether a new component or hook page shows a docsite example.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import {describe, expect, it} from 'vitest';
import {components} from '../generated/componentRegistry';
import {
  exampleRegistry,
  setupExampleRegistry,
} from '../generated/exampleRegistry';

const INDEX = path.resolve(
  __dirname,
  '../generated/docsite-example-index.json',
);

describe('docsite example index', () => {
  it('counts the live and setup examples each page shows', () => {
    const {packages} = JSON.parse(fs.readFileSync(INDEX, 'utf8'));
    for (const [packageName, entries] of Object.entries(components)) {
      for (const entry of entries) {
        expect(packages[packageName]?.[entry.name], entry.name).toEqual({
          isHook: entry.params != null,
          doc: expect.stringMatching(/\.doc\.mjs$/),
          live: (exampleRegistry[entry.name] ?? []).length,
          setup: (setupExampleRegistry[entry.name] ?? []).length,
        });
      }
    }
  });
});
