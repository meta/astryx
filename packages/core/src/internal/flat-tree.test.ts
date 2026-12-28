// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file flat-tree.test.ts
 * @input The internal flat-tree entry and Core's flat-tree helpers
 * @output Pins that the entry re-exports exactly Core's own functions, and
 *   nothing else
 * @position Unit test beside the entry
 */

import {describe, expect, it} from 'vitest';
import * as entry from './flat-tree';
import {containsAlongFlatTree, parentAcrossShadow} from '../utils/flatTree';
import {isDocument, isNode, isShadowRoot} from '../utils/nodeType';

describe('internal flat-tree entry', () => {
  it("re-exports Core's flat-tree functions themselves, and only them", () => {
    expect(Object.keys(entry).sort()).toEqual([
      'containsAlongFlatTree',
      'isDocument',
      'isNode',
      'isShadowRoot',
      'parentAcrossShadow',
    ]);
    expect(entry.containsAlongFlatTree).toBe(containsAlongFlatTree);
    expect(entry.parentAcrossShadow).toBe(parentAcrossShadow);
    expect(entry.isDocument).toBe(isDocument);
    expect(entry.isNode).toBe(isNode);
    expect(entry.isShadowRoot).toBe(isShadowRoot);
  });
});
