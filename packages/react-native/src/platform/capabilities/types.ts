// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The library's capability vocabulary: Astryx's haptic moments (the platform plays kinds; `hapticMap.ts` maps one to
 * the other), the preferences `AstryxCapabilitiesProvider` holds (`iconSource`, `surfaceMaterial`) and the platform
 * status an app or the doc site can read (`usePlatformStatus`, status.ts). The components call the platform layer's
 * first-class objects and views directly (`AstryxHaptics`, `AstryxClipboard`, `SymbolView`, …), each behind its
 * JavaScript fallback: there is no engine set to implement and nothing here to plug in. Absence (Jest, the web, an
 * older binary, a capability whose native code the app did not opt in) is the platform's answer,
 * `isAvailable() === false`, and the provider's `isPlatformEnabled={false}` makes every component take its fallback.
 *
 * Exploration code, not a stable API: these types may change without notice.
 */
import type {
  AuthSessionReason,
  GlassContainerViewProps,
  HapticKind,
  NativeGlassShape,
  NativeGlassViewProps,
  NativeScrollEdgeViewProps,
  ScrollEdgeEffect as PlatformScrollEdgeEffect,
} from '../../../platform/src/index';

// ---------------------------------------------------------------------------------------------------------------
// Haptics
// ---------------------------------------------------------------------------------------------------------------

/**
 * Astryx's interaction moments (research §4.1). Components speak in moments; the mapping to platform kinds is one
 * table (`hapticMap.ts`). Never played on plain taps (Button, IconButton, Link, Checkbox/Radio), typing, scrolling,
 * focus, Dialog open or Toast dismiss.
 */
export type HapticMoment =
  'select' | 'toggle' | 'edge' | 'threshold' | 'commit' | 'outcome' | 'open';

export const HAPTIC_MOMENTS: readonly HapticMoment[] = [
  'select',
  'toggle',
  'edge',
  'threshold',
  'commit',
  'outcome',
  'open',
];

export type HapticOutcome = 'success' | 'warning' | 'error';

/**
 * One haptic request as the library sends it to `AstryxHaptics` (and reports it to the provider's `onHaptic`). `kind`
 * is already resolved from the moment table (what iOS plays); `moment` and its detail pick the Android
 * `HapticFeedbackConstants` chain (e.g. `TOGGLE_ON`/`TOGGLE_OFF`, `GESTURE_THRESHOLD_ACTIVATE`/`_DEACTIVATE`). `moment`
 * is absent for app code's low-level `impact`/`selection`/`notification` calls.
 */
export interface HapticEvent {
  readonly kind: HapticKind;
  readonly moment?: HapticMoment;
  /** `outcome` only. */
  readonly outcome?: HapticOutcome;
  /** `toggle` only: the new state. */
  readonly on?: boolean;
  /** `threshold` only: true when the gesture crosses into the commit zone, false when it crosses back. */
  readonly armed?: boolean;
}

// ---------------------------------------------------------------------------------------------------------------
// Preferences
// ---------------------------------------------------------------------------------------------------------------

/**
 * Which glyph source Icon draws: `theme` (the theme's PNG masks, the default), `platform` (the platform's SF Symbol
 * where the name has one, else the mask). A function picks per theme name, so icon fidelity can be compared theme by
 * theme.
 */
export type IconSource = 'theme' | 'platform';
export type IconSourcePreference =
  IconSource | ((themeName: string) => IconSource);

/** @deprecated The props of the platform's glass container: `GlassContainerViewProps` from `@astryxdesign/react-native`. Removed in 0.8.0. */
export type GlassContainerProps = GlassContainerViewProps;

// ---------------------------------------------------------------------------------------------------------------
// Chrome glass
// ---------------------------------------------------------------------------------------------------------------

/** A glass shape in the view's own points (the platform's `NativeGlassShape`). */
export type GlassShape = NativeGlassShape;

/** What the library hands the platform's glass view (glassEngine.tsx maps chrome's props onto these): `NativeGlassViewProps`. */
export type GlassViewProps = NativeGlassViewProps;

/** A scroll edge's look (the platform's `ScrollEdgeEffect`). */
export type ScrollEdgeEffect = PlatformScrollEdgeEffect;

/** What the library hands the platform's scroll-edge view: `NativeScrollEdgeViewProps` with `edge` and `effect` always given. */
export type ScrollEdgeProps = NativeScrollEdgeViewProps & {
  readonly edge: 'top' | 'bottom';
  readonly effect: ScrollEdgeEffect;
};

/**
 * How the library's floating surfaces (Toast, ChatLayout dock and scroll button, the showcase nub) are painted:
 * `opaque` (token fill, the default), `translucent` (a translucent token fill, no native code), `material` (the
 * platform's glass or blur where `MaterialView` is available, else translucent). Reduce Transparency always paints opaque.
 * The values follow upstream `defineNativeTheme({material})` ('opaque' | 'translucent' | 'liquidGlass').
 */
export type SurfaceMaterial = 'opaque' | 'translucent' | 'material';

// ---------------------------------------------------------------------------------------------------------------
// Platform status
// ---------------------------------------------------------------------------------------------------------------

/**
 * Everything the platform layer exports that the library (or an app) calls, by the name `usePlatformStatus()` reports
 * it under: the core objects (`AstryxHaptics` … `AstryxClientIdentity`), the core views (`SymbolView`, `MaterialView`,
 * `NativeGlassView` as `glass`, `NativeScrollEdgeView` as `scrollEdge`), core's safe area (`safeArea`: the
 * `AstryxSafeArea` module with its provider and view) and the capabilities' objects and views (opted
 * in or not: `barcode`, `camera`, `pdfView`, `audio`, `video`, `webView`, `authSession`, `nativeButton`,
 * `nativeTextField`, `datePicker`, `swipeRow`, `dragSnap`, `zoomPager`). The project host (`AstryxPreviewHost`,
 * Astryx-internal) is not loaded through `AstryxPlatform.capability()` — the library never renders a project host — so
 * an app that ships it probes `AstryxPreviewHost.isAvailable()` itself.
 */
export type PlatformStatusName =
  | 'haptics'
  | 'clipboard'
  | 'symbols'
  | 'material'
  | 'scrollEdge'
  | 'glass'
  | 'filePicker'
  | 'storage'
  | 'secureStorage'
  | 'files'
  | 'network'
  | 'cookies'
  | 'permissions'
  | 'clientIdentity'
  | 'safeArea'
  | 'barcode'
  | 'camera'
  | 'pdfView'
  | 'audio'
  | 'video'
  | 'webView'
  | 'authSession'
  | 'nativeButton'
  | 'nativeTextField'
  | 'datePicker'
  | 'swipeRow'
  | 'dragSnap'
  | 'zoomPager';

export const PLATFORM_STATUS_NAMES: readonly PlatformStatusName[] = [
  'haptics',
  'clipboard',
  'symbols',
  'material',
  'scrollEdge',
  'glass',
  'filePicker',
  'storage',
  'secureStorage',
  'files',
  'network',
  'cookies',
  'permissions',
  'clientIdentity',
  'safeArea',
  'barcode',
  'camera',
  'pdfView',
  'audio',
  'video',
  'webView',
  'authSession',
  'nativeButton',
  'nativeTextField',
  'datePicker',
  'swipeRow',
  'dragSnap',
  'zoomPager',
];

/** One platform object's or view's state, as `usePlatformStatus()` reports it. */
export interface PlatformStatus {
  /** The object's `isAvailable()`, or the view's registration probe: linked in this binary and usable now. */
  readonly available: boolean;
  /**
   * Whether its native code is in this binary (`AstryxPlatform.linkState`): `linked`; `not-linked` (the platform
   * package's native code is here, the app did not opt this capability in — `camera`, `pdf`, `media`, `web`,
   * `controls`); `no-module` (no platform native code: the web, Jest). Core's names are `linked` or `no-module`.
   */
  readonly linkState: 'linked' | 'not-linked' | 'no-module';
  /** The object's `version()` (`getConstants().version`); null for a view, an absent module or an unversioned one. */
  readonly version: number | null;
  /**
   * Turned on by the provider: false under `isPlatformEnabled={false}`; haptics also follow the `haptics` switch,
   * symbols the `iconSource` preference (`platform`, or a per-theme function), material the `surfaceMaterial` preference.
   */
  readonly enabled: boolean;
}

/** @deprecated The engine-set era's seven names; `PlatformStatusName` (`webContent` is `webView`). Removed in 0.8.0. */
export type CapabilityName =
  | 'haptics'
  | 'symbols'
  | 'material'
  | 'clipboard'
  | 'filePicker'
  | 'webContent'
  | 'authSession';

/** @deprecated Use `PLATFORM_STATUS_NAMES`. Removed in 0.8.0. */
export const CAPABILITY_NAMES: readonly CapabilityName[] = [
  'haptics',
  'symbols',
  'material',
  'clipboard',
  'filePicker',
  'webContent',
  'authSession',
];

/** @deprecated Use `PlatformStatus` (`engine` is `'Astryx platform'` where available, else `'default'`). Removed in 0.8.0. */
export interface CapabilityStatus {
  readonly engine: string;
  readonly available: boolean;
  readonly enabled: boolean;
}

// The platform layer's declarations: the names stay exported here for one build.
export {FILE_PICKER_SOURCES} from '../../../platform/src/index';
export type {
  FilePickerSource,
  FilePickerMedia,
  PickedFile,
  FilePickerRequest,
  FilePickerEvents,
} from '../../../platform/src/index';

// The platform layer's declarations: the names stay exported here for one build.
export type {
  NativeWebViewSource,
  NativeWebViewFailure,
  NativeWebViewHandle,
  NativeWebViewProps,
  WebContentSource,
  WebContentErrorReason,
  WebContentError,
  WebSessionCookie,
  WebSessionOptions,
  WebViewFeature,
  WebNavigationBlockedReason,
  AuthSessionRequest,
  AuthSessionPkce,
} from '../../../platform/src/index';
export type {
  WebEngineViewHandle,
  WebEngineViewProps,
} from '../../../platform/src/host';

/**
 * @deprecated The first build's sign-in reasons (`useAuthSession().start`): `AuthSessionReason` plus the common
 * `no-module`, `not-allowed` and `error`, which `SignInResult` carries as an `AstryxResult`. Removed in 0.8.0.
 */
export type AuthSessionUnavailableReason =
  AuthSessionReason | 'no-module' | 'not-allowed' | 'error';

/**
 * @deprecated The first build's sign-in result, what `useAuthSession().start` still resolves; `signIn` resolves the
 * platform's `SignInResult` (`{ok: true, url} | {ok: false, reason, message?}`). Removed in 0.8.0.
 */
export type AuthSessionResult =
  | {readonly status: 'success'; readonly url: string}
  | {readonly status: 'cancelled'}
  | {
      readonly status: 'unavailable' | 'failed';
      readonly reason: AuthSessionUnavailableReason;
      readonly message?: string;
    };

// The platform layer's declarations: the names stay exported here for one build.
export {HAPTIC_KINDS} from '../../../platform/src/index';
export type {
  HapticKind,
  SymbolWeight,
  SymbolEffectKind,
  SymbolEffect,
  MaterialVariant,
  MaterialIntensity,
  MaterialViewProps,
} from '../../../platform/src/index';
