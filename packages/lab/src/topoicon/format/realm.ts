// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file realm.ts
 * @input A registered key, a factory and a shape guard
 * @output Exports realmValue
 * @position Shared by the topoicon modules that keep state for a page: every
 *   copy of the library in the page (a swizzled copy and the package) reads
 *   one value per key
 */

/**
 * The value under `key` in this JavaScript realm, created on first use. A
 * value that `accepts` rejects stays in place, and this copy keeps its own.
 * Core has the same helper, but no package entry exposes it to Lab, and this
 * library imports nothing from Core.
 */
export function realmValue<T>(
  key: symbol,
  create: () => T,
  accepts: (value: unknown) => value is T,
): T {
  const realm = globalThis as typeof globalThis & {[key: symbol]: unknown};
  if (Object.hasOwn(realm, key)) {
    const existing = realm[key];
    return accepts(existing) ? existing : create();
  }
  const value = create();
  realm[key] = value;
  return value;
}
