// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file tabInset.test.ts
 * @input The sources of Tab, TabMenu and TabList's edge treatment
 * @output Checks that the stops' padding and the edge treatment's inset of
 *   the stops take their default from `tabInset`, so neither restates the
 *   other's spacing token (architecture:container-padding INV9, INV14)
 * @position Testing; guards tabInset.stylex.ts
 */

import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {describe, expect, it} from 'vitest';

const read = (relative: string): string =>
  readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8');

const DEFAULTS: ReadonlyArray<readonly [string, ReadonlyArray<string>]> = [
  ['./Tab.tsx', ['--_tab-inset-inline-start', '--_tab-inset-inline-end']],
  ['./TabMenu.tsx', ['--_tab-inset-inline-start', '--_tab-inset-inline-end']],
  [
    '../Layout/edgeCompensation.internal.stylex.ts',
    ['--_tab-list-inset-start', '--_tab-list-inset-end'],
  ],
];

describe('tabInset', () => {
  it.each(DEFAULTS)(
    '%s takes its default tab inset from tabInset',
    (file, names) => {
      const source = read(file);
      for (const name of names) {
        expect(source).toContain(`'${name}': tabInset.inline,`);
      }
    },
  );
});
