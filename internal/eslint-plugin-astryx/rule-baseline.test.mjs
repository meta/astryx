// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, expect, it} from 'vitest';
import {checkBaseline} from './rule-baseline.mjs';

const listed = {
  'packages/core/src/A.tsx': ['AST-001', 'AST-001', 'FR3'],
  'packages/core/src/B.tsx': ['#1234'],
};

describe('checkBaseline', () => {
  it('passes when a baselined site is removed, with allowStale', () => {
    const found = {
      'packages/core/src/A.tsx': ['AST-001', 'FR3'],
      'packages/core/src/B.tsx': ['#1234'],
    };
    expect(checkBaseline(listed, found, {allowStale: true})).toEqual({
      ok: true,
      stale: 1,
    });
  });

  it('passes when every site in a file is removed, with allowStale', () => {
    const found = {'packages/core/src/A.tsx': ['AST-001', 'AST-001', 'FR3']};
    expect(checkBaseline(listed, found, {allowStale: true})).toEqual({
      ok: true,
      stale: 1,
    });
  });

  it('fails on a site the baseline does not list, with allowStale', () => {
    for (const found of [
      {...listed, 'packages/core/src/C.tsx': ['AST-002']},
      {...listed, 'packages/core/src/B.tsx': ['#1234', '#1234']},
      {...listed, 'packages/core/src/B.tsx': ['#1234', 'DEC-4']},
    ]) {
      expect(checkBaseline(listed, found, {allowStale: true}).ok).toBe(false);
    }
  });

  it('still needs an exact match without allowStale', () => {
    const found = {
      'packages/core/src/A.tsx': ['AST-001', 'FR3'],
      'packages/core/src/B.tsx': ['#1234'],
    };
    expect(checkBaseline(listed, found)).toEqual({ok: false, stale: 0});
    expect(checkBaseline(listed, listed)).toEqual({ok: true, stale: 0});
  });
});
