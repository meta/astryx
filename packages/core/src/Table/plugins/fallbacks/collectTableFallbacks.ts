// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file collectTableFallbacks.ts
 * @input A Table's plugin list
 * @output The first fallback of each kind, every declaration, and the
 *   plugins that declare none
 * @position Loaded with the fallback hooks, not with Table
 */

import {internByIdentity} from '../../internByIdentity';
import {
  readTableFallback,
  type ResolvedTableFallbackSet,
  type TableFallback,
} from '../../tableFallbacks';

/** Each fallback hook's `resolve`. */
export function collectTableFallbacks(
  plugins: ReadonlyArray<object>,
): ResolvedTableFallbackSet {
  const declared: TableFallback[] = [];
  const rest: object[] = [];
  for (const plugin of plugins) {
    const fallback = readTableFallback(plugin);
    if (fallback == null) {
      rest.push(plugin);
    } else {
      declared.push(fallback);
    }
  }
  const fallbacks: Record<string, TableFallback> = {};
  for (const fallback of declared) {
    fallbacks[fallback.kind] ??= fallback;
  }
  return {
    fallbacks,
    declared,
    Status: declared[0].Status,
    plugins: internByIdentity(rest),
  };
}
