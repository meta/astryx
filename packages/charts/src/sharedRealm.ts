// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file sharedRealm.ts
 * @input A registered name, its protocol version, and a way to create the
 *   value once
 * @output One value per JavaScript realm under
 *   `@astryxdesign/charts/<name>/v<version>`, shared by every copy of Charts
 *   that asks for the same name and version
 * @position Shared runtime state for Charts: a swizzled copy and the package
 *   read the same slot when their protocol versions match.
 *   scripts/shared-identity.mjs lists every slot named through this helper.
 *   It mirrors Core's `realmValue` under the Charts namespace, because no
 *   Core entry that Charts may import exposes that helper.
 */

/**
 * One value per realm under a registered name. Name the slot with a literal
 * name and version: they are its identity across copies, so a file move keeps
 * the name, and a change to the value's shape bumps the version. When the slot
 * holds a value that `accepts` rejects, each call creates a new value, so
 * resolve the slot once, at module scope.
 */
export function sharedChartsState<T>(
  name: string,
  version: number,
  create: () => T,
  accepts: (value: unknown) => boolean,
): T {
  const key = Symbol.for(`@astryxdesign/charts/${name}/v${version}`);
  const realm = globalThis as typeof globalThis & {[key: symbol]: unknown};
  if (Object.hasOwn(realm, key)) {
    const existing = realm[key];
    return accepts(existing) ? (existing as T) : create();
  }
  const value = create();
  realm[key] = value;
  return value;
}
