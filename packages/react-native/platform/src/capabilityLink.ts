// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Whether a capability's native code is in this binary (one package, native code opted in per app). The binary
 * says which capabilities it links in `AstryxPlatformInfo`'s constants (`capabilities`, spec version 2, comma-separated):
 * iOS from the capabilities that registered with core's AstryxPlatformRegistry when they loaded (each subspec's `+load`),
 * Android from the list android/build.gradle generates from `astryxCapabilities`.
 *
 * - `linked`: the capability's native code is here — or the binary has AstryxPlatformInfo at version 1, the one revision
 *   before the list (the first release, which linked every capability): counted as linked for 0.1 compatibility. A
 *   later revision without the list is unreadable, not "everything linked": every capability answers `no-module`.
 * - `not-linked`: core's native code is here, the capability's is not — the app did not opt it in (the Podfile helper,
 *   the Gradle property, or the config plugin's `capabilities`). Calls answer the common reason `not-linked`.
 * - `no-module`: core's native code is absent — the web, Jest without a binary, a binary older than AstryxPlatformInfo —
 *   and the fallbacks apply as usual.
 */
import {RESERVED_CAPABILITIES, type AstryxCapabilityName} from './capabilities';
import {platformInfoModule} from './platformInfo/module';
import {platformInfoOverride} from './platformInfo/platformInfo';

/**
 * Frozen for 0.x: `linked` | `not-linked` | `no-module`; extensions reuse it under the `ext:` namespace; a new
 * state needs an API decision.
 */
export type CapabilityLinkState = 'linked' | 'not-linked' | 'no-module';

/** A name the binary's `capabilities` constant can carry: the opt-in capabilities and the host app's `preview`. */
export type LinkableCapabilityName = AstryxCapabilityName | 'preview';

/** What `AstryxPlatform.linkState(name)` takes: a linkable capability, or `core` (linked wherever core's native code is). */
export type LinkStateName = LinkableCapabilityName | 'core';

/**
 * The binary's linked-capability list from `AstryxPlatformInfo`'s constants: the names (a comma-separated constant, or a
 * list); `null` when the binary is PlatformInfo **version 1** — the one revision without the constant, which linked
 * every capability (the first release); or `undefined` when the constants cannot be read: no module, `getConstants`
 * throws, or a revision of 2 or later without a list (a bad merge, a stray constants object — never "everything linked"
 * by accident).
 */
export function linkedCapabilities(): readonly string[] | null | undefined {
  const override = platformInfoOverride();
  const module = override !== undefined ? override : platformInfoModule;
  if (
    module === null ||
    module === undefined ||
    typeof module.getConstants !== 'function'
  ) {
    return undefined;
  }
  let constants: unknown;
  try {
    constants = module.getConstants();
  } catch {
    return undefined;
  }
  const record = constants as
    {version?: unknown; capabilities?: unknown} | null | undefined;
  const raw = record?.capabilities;
  if (typeof raw === 'string') {
    return raw
      .split(',')
      .map(entry => entry.trim())
      .filter(Boolean);
  }
  if (Array.isArray(raw)) {
    return raw.filter((entry): entry is string => typeof entry === 'string');
  }
  return record?.version === 1 ? null : undefined;
}

export function capabilityLinkState(name: LinkStateName): CapabilityLinkState {
  const override = platformInfoOverride();
  const module = override !== undefined ? override : platformInfoModule;
  if (module === null || module === undefined) {
    return 'no-module';
  }
  // Core is linked wherever its native code is (the module registered); a reserved capability has no native code anywhere
  // yet (none is reserved now).
  if (name === 'core') {
    return 'linked';
  }
  if ((RESERVED_CAPABILITIES as readonly string[]).includes(name)) {
    return 'not-linked';
  }
  const linked = linkedCapabilities();
  // Constants that cannot be read — or a version-2+ binary without its list — are not the first release's "no list"
  // case: nothing is known to be linked, so the capability answers `no-module`, the documented fallback every caller
  // already handles (fail closed).
  if (linked === undefined) {
    return 'no-module';
  }
  // The one binary without the list (the first release, AstryxPlatformInfo version 1) linked every capability: 0.1 compatibility.
  if (linked === null) {
    return 'linked';
  }
  return linked.includes(name) ? 'linked' : 'not-linked';
}

/** The common reason a capability's call answers when its native module is absent: `not-linked` or `no-module`. */
export function missingReason(
  name: LinkableCapabilityName,
): 'not-linked' | 'no-module' {
  return capabilityLinkState(name) === 'not-linked'
    ? 'not-linked'
    : 'no-module';
}

/** A `no-module` failure from a capability's call, as `not-linked` when the app did not opt the capability in. */
export function linkFailure<F extends {readonly reason: string}>(
  name: LinkableCapabilityName,
  failure: F,
): F {
  return failure.reason === 'no-module' && missingReason(name) === 'not-linked'
    ? {...failure, reason: 'not-linked'}
    : failure;
}
