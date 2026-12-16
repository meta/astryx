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
 * - A behaviour added after a capability's first release is a named contract feature, read with
 *   `AstryxPlatformInfo.contractFeatures`.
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
  /** Only on capabilities with optional features (`supports('background')`), over a closed union of feature names. */
  supports?(feature: F): boolean;
}
