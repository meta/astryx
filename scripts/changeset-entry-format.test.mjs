// Copyright (c) Meta Platforms, Inc. and affiliates.

import {createRequire} from 'node:module';
import {describe, expect, it} from 'vitest';

const require = createRequire(import.meta.url);
const {parseEntry} = require('./changeset-entry-format.cjs');

describe('parseEntry reporter credits', () => {
  it('writes handles under a bare "Reported by:" on that line', () => {
    const parsed = parseEntry(
      '[fix] Radio.\n\nBody.\n\nReported by:\n\n@azure-553\n',
    );
    expect(parsed.extra).toBe('Body.\n\nReported by @azure-553.');
    expect(parsed.contributors).toEqual(['azure-553']);
  });

  it('joins handle lines right under each other as reporters', () => {
    const parsed = parseEntry(
      '[fix] Token.\n\nBefore.\n\nReported by:\n\n@duytbp\n@rheatkhs\n',
    );
    expect(parsed.extra).toBe('Before.\n\nReported by @duytbp and @rheatkhs.');
    expect(parsed.contributors).toEqual(['duytbp', 'rheatkhs']);
  });

  it('ends the reporters at a blank line, so a later handle line is a contributor only', () => {
    const parsed = parseEntry(
      '[fix] Field.\n\nReported by:\n\n@duytbp\n\n@cixzhang\n',
    );
    expect(parsed.extra).toBe('Reported by @duytbp.');
    expect(parsed.contributors).toEqual(['duytbp', 'cixzhang']);
  });

  it('leaves a plain contributor line and an inline credit as they are', () => {
    expect(parseEntry('[fix] Plain.\n\nBody.\n\n@a @b\n')).toMatchObject({
      extra: 'Body.',
      contributors: ['a', 'b'],
    });
    expect(
      parseEntry('[fix] Inline.\n\nBody. Reported by @x.\n\n@x\n'),
    ).toMatchObject({extra: 'Body. Reported by @x.', contributors: ['x']});
  });
});
