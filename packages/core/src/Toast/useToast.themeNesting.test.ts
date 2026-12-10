// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useToast.themeNesting.test.ts
 * @input The source text of useToast.tsx and theme/Theme.tsx
 * @output A guard that both declare ThemeNestingContext with the same name,
 *   version and default
 * @position Testing; useToast declares Theme's registered context itself so
 *   that it does not import Theme. Whichever module loads first creates the
 *   context, so a different default would change a root Theme's behavior.
 */

import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {describe, expect, it} from 'vitest';

const DECLARATION =
  /createSharedContext(?:<[^>]*>)?\(\s*'ThemeNestingContext'\s*,\s*([^,]+?)\s*,\s*([^)]+?)\s*,?\s*\)/g;

function declarationsIn(file: string): string[] {
  const source = readFileSync(join(__dirname, file), 'utf8');
  return [...source.matchAll(DECLARATION)].map(
    match => `${match[1]}|${match[2]}`,
  );
}

describe('ThemeNestingContext declarations', () => {
  it('useToast and Theme register it with the same version and default', () => {
    const toast = declarationsIn('useToast.tsx');
    const theme = declarationsIn('../theme/Theme.tsx');
    expect(toast).toHaveLength(1);
    expect(theme).toHaveLength(1);
    expect(toast).toEqual(theme);
  });
});
