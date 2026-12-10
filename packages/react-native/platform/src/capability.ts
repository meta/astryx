// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The one capability shape: every public object of this package — the modules, the
 * hosts (`PresentationHost`, `SystemMenuHost`, `ActionSheetHost`) and the capability packages' objects — answers:
 *
 * - `isAvailable()`: **linked, and every method of this object runs on this binary** (synchronous, cheap, cached where
 *   it probes a view registry). An object whose methods need a later module revision answers false on an older binary
 *   (`AstryxCookies` needs Network 2; `AstryxPreviewHost` needs Storage 2 and the Preview view); an object whose module
 *   is linked but reports itself unsupported on this device (`AstryxClipboard`, `AstryxHaptics` with `isSupported()`
 *   false) answers false too, and its methods answer `unavailable`.
 * - `version()` (deprecated): the behaviour revision (`getConstants().version`) of **the module this object calls** —
 *   `AstryxCookies` reports the Network module's, `AstryxPreviewHost` the Storage module's — or null when it is absent
 *   or unversioned. Contract revisions stay at 1, so a binary built from this package answers 1 for every module; a
 *   behaviour added later is a named contract feature, read with `AstryxPlatformInfo.contractFeatures`.
 * - `supports(feature)`, only where a capability has optional features, over a closed union of feature names
 *   (`AstryxAudio.supports('background')`, `MaterialView.supports(variant)`). `AstryxPlatformInfo.supports(name)` reads
 *   the native feature list over `PlatformFeatureName` and answers `boolean | null` (null until `get()` has answered).
 *
 * Views answer through a free function, `is<ViewName>Available()`, read from `AstryxPlatform.isRegistered`
 * (src/platform.ts).
 */
export interface AstryxCapability<F extends string = never> {
  /** Linked in this binary, and every method of this object runs here. Synchronous and cheap; a view registry probe is read once. */
  isAvailable(): boolean;
  /**
   * The behaviour revision (`getConstants().version`) of the module this object calls, or null when absent or
   * unversioned. A binary built from this package answers 1 for every module (contract revisions stay at 1); a binary
   * from rc.47 or earlier answers the revision it counted then.
   * @deprecated Ask for a behaviour by name: `AstryxPlatformInfo.contractFeatures` lists the named contract features this
   * binary has (`ContractFeature`). Removed in 0.2.0.
   */
  version(): number | null;
  /** Only on capabilities with optional features (`supports('background')`), over a closed union of feature names. */
  supports?(feature: F): boolean;
}
