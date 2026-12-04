// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, expect, it} from 'vitest';
import {docs as layoutDoc} from './layout.doc.mjs';

// A page with no main landmark leaves screen-reader users no way to jump to
// its content. AppShell supplies it, so the layout doc sends every frame
// there instead of asking for a hand-written role.
describe('the layout doc', () => {
  it('puts every frame inside AppShell for its main landmark', () => {
    const text = JSON.stringify(layoutDoc);
    expect(text).toContain('`<AppShell>{page}</AppShell>`');
    expect(text).toMatch(
      /AppShell, which gives the page its one main landmark/u,
    );
    expect(text).not.toMatch(/role=\\?"main\\?"/u);
  });
});
