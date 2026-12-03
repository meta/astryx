// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file sharedSlot.ts
 * @input A registered name and its protocol version
 * @output Realm-shared keys and values for Charts, shared by every copy of the
 *   package, such as a swizzled Chart
 * @position Package-internal; Core's realm helper is not on a public Core entry
 */

/**
 * The registered key of a shared Charts value. The version names the value's
 * shape. Change it when a copy built against the old shape cannot read it.
 */
export function chartsKey(name: string, version: number): symbol {
  return Symbol.for(`@astryxdesign/charts/${name}/v${version}`);
}

/**
 * The value under a registered Charts key in this JavaScript realm, created on
 * first use. Every copy of the package that asks for the same name and version
 * gets the same value. A value that `accepts` rejects is left in place, and
 * this copy keeps a value of its own.
 */
export function chartsSlot<T extends object>(
  name: string,
  version: number,
  create: () => T,
  accepts: (value: unknown) => value is T,
): T {
  const key = chartsKey(name, version);
  const realm = globalThis as typeof globalThis & {[key: symbol]: unknown};
  if (Object.hasOwn(realm, key)) {
    const existing = realm[key];
    return accepts(existing) ? existing : create();
  }
  const value = create();
  realm[key] = value;
  return value;
}
