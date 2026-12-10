// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `AstryxPlatform`: one place to ask what this binary has. For an app the members are
 * `linkState(name)` — whether a capability's native code is in this binary (`linked`, `not-linked`, `no-module`) — and
 * `capability(name)` — a capability subpath's exports (every capability's JavaScript ships; null only if its module
 * failed to load). `isRegistered(name)` is the
 * package's own view probe — `UIManager.hasViewManagerConfig`, asked once per name and remembered — behind every
 * `is<View>Available()` function; apps ask those, since they take no native name. Module revisions are read with
 * `moduleVersion`/`hasModuleVersion` from `@astryxdesign/react-native/host` (the plumbing entry: a
 * handle is nothing an app holds); every object answers its own `version()`. The native `AstryxPlatformInfo` module
 * (component revisions, per-platform features, compat self-checks, the runtime's namespace) is src/platformInfo.
 *
 * Tests script it through `@astryxdesign/react-native/testing` (`setViewRegisteredForTesting`,
 * `resetPlatformRegistryForTesting`), never through this file.
 */
import {Platform, UIManager} from 'react-native';
import type {
  AstryxCapabilityModules,
  AstryxCapabilityName,
} from './capabilities';
import {moduleVersion, type VersionedModule} from './modules';
import {
  capabilityLinkState,
  type CapabilityLinkState,
  type LinkStateName,
} from './capabilityLink';
import {meetsRevision} from './revisionEpoch';

const registered = new Map<string, boolean>();
const overrides = new Map<string, boolean>();
const standingOverrides = new Map<string, boolean>();
const loaded = new Map<AstryxCapabilityName, unknown>();
let capabilityOverrides:
  Partial<Record<AstryxCapabilityName, unknown>> | undefined;

/**
 * Requires one capability's subpath (every capability's JavaScript ships; its native code is what the app opts in,
 * and its objects and views answer `not-linked` without it). Null only if its module throws while loading.
 */
function load(name: AstryxCapabilityName): unknown {
  try {
    switch (name) {
      case 'camera':
        return require('./camera/index');
      case 'pdf':
        return require('./pdf/index');
      case 'photos':
        return require('./photos/index');
      case 'media':
        return require('./media/index');
      case 'microphone':
        return require('./microphone/index');
      case 'web':
        return require('./web/index');
      case 'controls':
        return require('./controls/index');
      case 'navigation':
        // Internal entry (platform/src/navigation, reached through `/host` by the library's navigators); the library's
        // router owns `/navigation`.
        return null;
    }
  } catch {
    return null;
  }
  return null;
}

function probe(name: string): boolean {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return false;
  if (typeof UIManager.hasViewManagerConfig !== 'function') return false;
  try {
    return UIManager.hasViewManagerConfig(name) === true;
  } catch {
    return false;
  }
}

export const AstryxPlatform = {
  /**
   * Whether the native view `name` is registered in this binary (false on the web, in Jest and in an app without it).
   * The package's own probe behind `is<View>Available()`; an app asks those (they take no native name).
   */
  isRegistered(name: string): boolean {
    const override = overrides.get(name);
    if (override !== undefined) return override;
    const standing = standingOverrides.get(name);
    if (standing !== undefined) return standing;
    let known = registered.get(name);
    if (known === undefined) {
      known = probe(name);
      registered.set(name, known);
    }
    return known;
  },
  /**
   * Whether a capability's native code is in this binary (opted in per app): `linked`, `not-linked` (the package is installed, the
   * app did not opt it in) or `no-module` (no native platform code: the web, Jest).
   */
  linkState(name: LinkStateName): CapabilityLinkState {
    return capabilityLinkState(name);
  },
  /** @deprecated Plumbing: use `moduleVersion(module)` from `/host`, or an object's own `version()`. Removed in 0.2.0. */
  version(module: VersionedModule | null | undefined): number | null {
    return moduleVersion(module);
  },
  /**
   * A capability's exports (`camera`, …; src/capabilities.ts). The library loads camera, media, web, PDF and controls
   * through this; whether the app opted the capability's native code in is `linkState(name)` (its objects and views
   * answer `not-linked` without it). Direct users import the subpath.
   */
  capability<N extends AstryxCapabilityName>(
    name: N,
  ): AstryxCapabilityModules[N] | null {
    if (capabilityOverrides !== undefined && name in capabilityOverrides)
      return (capabilityOverrides[name] ?? null) as
        AstryxCapabilityModules[N] | null;
    if (!loaded.has(name)) {
      loaded.set(name, load(name));
    }
    return (loaded.get(name) ?? null) as AstryxCapabilityModules[N] | null;
  },
  /** @deprecated Plumbing: use `hasModuleVersion(module, minVersion)` from `/host`. Removed in 0.2.0. */
  has(module: VersionedModule | null | undefined, minVersion: number): boolean {
    return meetsRevision(moduleVersion(module), minVersion);
  },
};

/** @internal Test seam (reached through `/testing`): pretend a view is or is not registered. */
export function setViewRegisteredForTesting(
  name: string,
  isRegistered: boolean | undefined,
): void {
  if (isRegistered === undefined) overrides.delete(name);
  else overrides.set(name, isRegistered);
}

/**
 * @internal Test seam (reached through `/testing`): a standing answer for a view, below a test's own
 * `setViewRegisteredForTesting` and above the probe, which `resetPlatformRegistryForTesting` keeps — for a double a Jest
 * environment installs once for every test (the plain vector view the icons draw through).
 */
export function setViewRegisteredDefaultForTesting(
  name: string,
  isRegistered: boolean | undefined,
): void {
  if (isRegistered === undefined) standingOverrides.delete(name);
  else standingOverrides.set(name, isRegistered);
}

/** @internal Test seam (reached through `/testing`): what `capability(name)` answers (null: not installed). */
export function setCapabilityForTesting(
  next: Partial<Record<AstryxCapabilityName, unknown>> | undefined,
): void {
  capabilityOverrides = next;
}

/** @internal Test seam (reached through `/testing`): forget every probe and override. */
export function resetPlatformRegistryForTesting(): void {
  registered.clear();
  overrides.clear();
  capabilityOverrides = undefined;
  loaded.clear();
}
