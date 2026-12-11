// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * @file layout-container.test.ts
 * @input The internal `internal/layout-container` entry, the layout container
 *   context and the layer depth module
 * @output Proof that the entry re-exports the same context and hook Core
 *   reads, by name, and nothing else
 * @position Unit tests of packages/core/src/internal/layout-container.ts
 */
import {describe, expect, it} from 'vitest';

describe('internal/layout-container', () => {
  it('re-exports the layout container context and the layer depth hook Core reads', async () => {
    const entry: Record<string, unknown> = await import('./layout-container');
    const container = await import('../Layout/LayoutContainerContext');
    const depth = await import('../Layer/LayerDepthContext');
    expect(entry.LayoutContainerContext).toBe(container.LayoutContainerContext);
    expect(entry.useLayerDepth).toBe(depth.useLayerDepth);
    // Named re-exports only, nothing else.
    expect(Object.keys(entry).sort()).toEqual([
      'LayoutContainerContext',
      'useLayerDepth',
    ]);
  });
});
