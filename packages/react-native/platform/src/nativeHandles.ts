// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The native handles the first-class objects read. Core's own modules and views come from `src/native.{ios,android}.ts`
 * (`src/native.ts` is the empty set for everywhere else); each capability subpath (`src/<capability>/`, one
 * package) registers its handles under its name when it is imported (`registerCapabilityHandles`, through `/host`), so
 * core never imports a capability. Objects read
 * through `handles()` (core's and every registered capability's) or `capabilityHandles(name)`, so a test can lay a mock
 * over any handle with `setNativeForTesting` (core's `/testing`) whichever package owns it.
 */
import {native} from './native';
import type {PlatformNative} from './nativeTypes';

let override: Partial<PlatformNative> | undefined;
const capabilities = new Map<string, Readonly<Record<string, unknown>>>();
const resets = new Map<string, () => void>();
const seams = new Map<string, (next: unknown) => void>();

/** The current handles: core's, every registered capability's, with any testing override laid over them. */
export function handles(): PlatformNative {
  let merged: PlatformNative = native;
  for (const registered of capabilities.values()) {
    merged = {...merged, ...registered};
  }
  return override === undefined ? merged : {...merged, ...override};
}

/** One capability's handles (as it registered them), with any testing override laid over them. */
export function capabilityHandles<T extends object>(name: string): T {
  const registered = capabilities.get(name) ?? {};
  return (
    override === undefined ? registered : {...registered, ...override}
  ) as T;
}

/** A capability registers its native handles under its name (`camera`, `media`, `web`, …) when it loads. */
export function registerCapabilityHandles(
  name: string,
  next: Readonly<Record<string, unknown>>,
): void {
  capabilities.set(name, next);
}

/** The capabilities that registered handles in this runtime. */
export function registeredCapabilities(): readonly string[] {
  return [...capabilities.keys()];
}

/** A capability registers what `/testing`'s reset must also clear (its cached probes and hosts). */
export function registerTestingReset(key: string, reset: () => void): void {
  resets.set(key, reset);
}

/** @internal Runs one registered reset (`/testing`'s `reset<View>ForTesting` names), or every one without a key. */
export function runTestingReset(key?: string): void {
  if (key !== undefined) {
    resets.get(key)?.();
    return;
  }
  for (const reset of resets.values()) {
    reset();
  }
}

/** @internal Lays `next` over the platform's handles (`undefined` restores them). */
export function setNativeForTesting(
  next: Partial<PlatformNative> | undefined,
): void {
  override = next;
}

/** @internal Lays one handle over the platform's (`undefined` removes that key's override). */
export function setNativeHandleForTesting(key: string, next: unknown): void {
  const current: Record<string, unknown> = {...(override ?? {})};
  if (next === undefined) {
    delete current[key];
  } else {
    current[key] = next;
  }
  override =
    Object.keys(current).length === 0
      ? undefined
      : (current as Partial<PlatformNative>);
}

/**
 * A capability registers the module seam `/testing`'s `set<Module>ModuleForTesting` and `mockPlatform` call for
 * `key` (its own setter, which also clears the module's cached state). Without a registered seam (the package is not
 * loaded) the module lands as a handle override under the same key, which the package reads when it loads.
 */
export function registerTestingSeam(
  key: string,
  set: (next: unknown) => void,
): void {
  seams.set(key, set);
}

/** @internal Applies a module seam (see `registerTestingSeam`). */
export function applyTestingSeam(key: string, next: unknown): void {
  setNativeHandleForTesting(key, next);
  seams.get(key)?.(next);
}
