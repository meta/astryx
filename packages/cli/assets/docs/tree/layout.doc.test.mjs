// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, expect, it} from 'vitest';
import {docs as layoutDoc} from './layout.doc.mjs';

// A page with no main landmark leaves screen-reader users no way to jump to
// its content, and a page with two confuses them. AppShell renders one; a
// page without AppShell keeps its template's.
describe('the layout doc', () => {
  it('asks for exactly one main landmark, from AppShell or the page', () => {
    const text = JSON.stringify(layoutDoc);
    expect(text).toContain('Every page has exactly one main landmark.');
    expect(text).toMatch(
      /Inside AppShell, AppShell renders it with a skip link, so leave the page's own `role` unset/u,
    );
  });
});
