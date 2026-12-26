// Copyright (c) Meta Platforms, Inc. and affiliates.

import {afterEach, describe, expect, it, vi} from 'vitest';
import {chartsKey} from '../sharedSlot';
import type {SeriesDef} from '../types';

describe('heatmap slots across copies of Charts', () => {
  const realm = globalThis as typeof globalThis & {[key: symbol]: unknown};
  const registryKey = chartsKey('heatmap/registry', 1);
  const saved = realm[registryKey];

  afterEach(() => {
    realm[registryKey] = saved;
    vi.resetModules();
  });

  it('shares a registry that an earlier copy made with records only', async () => {
    // An earlier copy's registry holds only the records map.
    const earlier = {records: new WeakMap<object, unknown>()};
    realm[registryKey] = earlier;
    vi.resetModules();
    const hook = await import('./heatmapHook');
    const def = {type: 'heatmapGL', key: 'heatmap-v'} as SeriesDef;
    const cells = {xKey: 'hour', yKey: 'day', valueKey: 'v', cellGap: 1};
    earlier.records.set(def, cells);

    expect(hook.heatmapHook).toBe(earlier);
    expect(hook.readHeatmapCells(def)).toBe(cells);
    // The tables live in their own slot and still work.
    const Table = () => null;
    hook.installHeatmapTables(Table);
    expect(hook.readHeatmapTables()).toBe(Table);
  });
});
