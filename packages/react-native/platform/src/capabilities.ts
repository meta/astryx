// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The opt-in capabilities and what each exports, typed in core so `AstryxPlatform.capability(name)` (src/platform.ts)
 * and the library are typed whether or not the app opted the capability's native code in:
 *
 * | Name | Subpath | Native code it adds when opted in |
 * |---|---|---|
 * | `camera` | `@astryxdesign/react-native/camera` | `CameraView`, `AstryxBarcode`; CameraX and ZXing; iOS AVFoundation capture, Vision |
 * | `pdf` | `…/pdf` | `PdfView`; iOS PDFKit; Android PdfRenderer |
 * | `microphone` | `…/microphone` | `AstryxAudioRecorder`; iOS AVAudioRecorder; Android MediaRecorder (and the microphone permission's host entries) |
 * | `photos` | `…/photos` | `AstryxPhotoLibrary`, `PhotoThumbnail`; iOS PhotoKit and the photo library usage string; Android MediaStore and the media read permissions |
 * | `media` | `…/media` | `AstryxAudio`, `NativeVideoView`; Android media service, PiP activity, Media3; iOS AVKit/MediaPlayer |
 * | `web` | `…/web` | `NativeWebView`, `AstryxWebSessions`, `AstryxWebViewInfo`, `AstryxAuthSession`; Android sign-in redirect activity, AndroidX Browser; iOS WebKit (AuthenticationServices and SafariServices load at the first sign-in) |
 * | `controls` | `…/controls` | `NativeButton`, `NativeTextField`, date pickers, swipe row, drag snap, zoom pager; Android Material 3 |
 *
 * Each module type lists a capability's whole entry (each `src/<capability>/index.ts` ends with `export default {…}
 * satisfies <X>CapabilityModule`, so these types are checked against the code); direct users import the subpath. The
 * Preview capability (`…/preview`) is not loaded through it: the library never renders a project host.
 */
import type React from 'react';
import packages from './platform-packages.json';
import type {
  AstryxBarcodeApi,
  CameraViewHandle,
  CameraViewProps,
} from './camera/types';
import type {
  AstryxPdfModuleApi,
  PdfViewHandle,
  PdfViewProps,
} from './pdf/types';
import type {AstryxPhotoLibraryApi, PhotoThumbnailProps} from './photos/types';
import type {
  AstryxDatePickerApi,
  DatePickerViewHostProps,
  NativeDatePickerProps,
  NativeDateRangePickerProps,
} from './datePicker/types';
import type {
  NativeButtonProps,
  NativePasteControlProps,
  NativeSliderProps,
  NativeSegmentedControlProps,
  NativeTextFieldProps,
} from './controls/types';
import type {
  NativeDragSnapProps,
  NativeSwipeRowProps,
  NativeZoomPagerProps,
  PanZoomViewProps,
  PinchScaleViewProps,
} from './gestures/types';
import type {AstryxAudioApi, NativeVideoViewProps} from './media/types';
import type {AstryxAudioRecorderApi} from './microphone/types';
import type {
  AstryxAuthSessionApi,
  AstryxPageSnapshotsApi,
  AstryxWebBundlesApi,
  AstryxWebDataApi,
  AstryxWebSessionsApi,
  AstryxWebViewInfoApi,
  NativeWebViewProps,
} from './web/types';
import type {AstryxAccessibilitySettingsApi} from './accessibilitySettings/accessibilitySettings';
import type {AstryxCrashReportsApi} from './crashReports/crashReports';
import type {AstryxAppearanceApi} from './appearanceOverride/appearanceOverride';
import type {AstryxScreenCaptureApi} from './screenCapture/screenCapture';
import type {AstryxImageMarkupApi} from './imageMarkup/imageMarkup';
import type {AstryxDailyMetricsApi} from './dailyMetrics/dailyMetrics';
import type {AstryxClipboardApi} from './clipboard/clipboard';
import type {AstryxCryptoApi} from './crypto/crypto';
import type {AstryxFilePickerApi} from './filePicker/filePicker';
import type {AstryxHapticsApi} from './haptics/haptics';
import type {AstryxIconsApi} from './icons/icons';
import type {AstryxClientIdentityApi} from './identity/identity';
import type {AstryxCookiesApi} from './network/cookies';
import type {AstryxNetworkApi} from './network/network';
import type {AstryxPermissionsApi} from './permissions/permissions';
import type {AstryxPlatformInfoApi} from './platformInfo/platformInfo';
import type {AstryxSafeAreaApi} from './safeArea/safeArea';
import type {AstryxFilesApi} from './storage/files';
import type {AstryxSecureStorageApi, AstryxStorageApi} from './storage/storage';
import type {AstryxUpdatesApi} from './updates/updates';
import type {AstryxVectorInfoApi} from './vector/vectorInfo';

/** `@astryxdesign/react-native/camera`. */
export interface CameraCapabilityModule {
  readonly CameraView: React.ForwardRefExoticComponent<
    CameraViewProps & React.RefAttributes<CameraViewHandle>
  >;
  isCameraViewAvailable(): boolean;
  readonly AstryxBarcode: AstryxBarcodeApi;
}

/** `@astryxdesign/react-native/pdf`. */
export interface PdfCapabilityModule {
  readonly PdfView: React.ForwardRefExoticComponent<
    PdfViewProps & React.RefAttributes<PdfViewHandle>
  >;
  isPdfViewAvailable(): boolean;
  /** A PDF page as a picture file (`renderPage`; `canRenderPage()` first). */
  readonly AstryxPdfModule: AstryxPdfModuleApi;
}

/** `@astryxdesign/react-native/photos`. */
export interface PhotosCapabilityModule {
  /** One asset's natively decoded, cached thumbnail (a grid cell). */
  readonly PhotoThumbnail: React.ComponentType<PhotoThumbnailProps>;
  isPhotoThumbnailAvailable(): boolean;
  /** The photo library: access, newest-first pages, export to files, change events. */
  readonly AstryxPhotoLibrary: AstryxPhotoLibraryApi;
}

/** `@astryxdesign/react-native/media`. */
export interface MediaCapabilityModule {
  readonly AstryxAudio: AstryxAudioApi;
  /** The video view the library's `VideoView` composes; its handle arrives through `ref`. */
  readonly NativeVideoView: React.ComponentType<NativeVideoViewProps>;
  /** @deprecated Use `NativeVideoView`. Removed in 0.2.0. Optional: a module built elsewhere (a test fake) need not carry it. */
  readonly VideoView?: React.ComponentType<NativeVideoViewProps>;
  isNativeVideoViewAvailable(): boolean;
  /** @deprecated Use `isNativeVideoViewAvailable()`. Removed in 0.2.0. */
  isVideoViewAvailable(): boolean;
}

/** `@astryxdesign/react-native/microphone`. */
export interface MicrophoneCapabilityModule {
  /** The microphone recorded to a file, with live levels, pause and resume (`start()`; ask the permission first). */
  readonly AstryxAudioRecorder: AstryxAudioRecorderApi;
}

/** `@astryxdesign/react-native/web`. */
export interface WebCapabilityModule {
  readonly AstryxAuthSession: AstryxAuthSessionApi;
  readonly AstryxWebViewInfo: AstryxWebViewInfoApi;
  /** The web view's session registry (web view revision 4): `session={{sessionId}}` names what `create` registered. */
  readonly AstryxWebSessions: AstryxWebSessionsApi;
  /** The runtime's shared web data and how long it lives (web view revision 7): `clear()`, `setPolicy({clearsWhenLastViewCloses})`. */
  readonly AstryxWebData: AstryxWebDataApi;
  /** Bundled web folders shown from a private origin and the byte route their pages read the app's data over (web view revision 8). */
  readonly AstryxWebBundles: AstryxWebBundlesApi;
  /** A picture of an HTML document drawn inert (JS off, nothing loaded but its data: images, a store that keeps nothing; module revision 1). */
  readonly AstryxPageSnapshots: AstryxPageSnapshotsApi;
  /** The web view the library's `WebView` composes; its handle arrives through `ref` (`handleRef` until 0.2.0); every event delivers one object. */
  readonly NativeWebView: React.ComponentType<NativeWebViewProps>;
  /** @deprecated Use `NativeWebView`. Removed in 0.2.0. Optional: a module built elsewhere (a test fake) need not carry it. */
  readonly WebView?: React.ComponentType<NativeWebViewProps>;
  isNativeWebViewAvailable(): boolean;
  /** @deprecated Use `isNativeWebViewAvailable()`. Removed in 0.2.0. */
  isWebViewAvailable(): boolean;
}

/** `@astryxdesign/react-native/controls`. */
export interface ControlsCapabilityModule {
  readonly NativeButton: React.ComponentType<NativeButtonProps>;
  isNativeButtonAvailable(): boolean;
  /** The native slider (iOS UISlider); optional: an older package has none. */
  readonly NativeSlider?: React.ComponentType<NativeSliderProps>;
  isNativeSliderAvailable?(): boolean;
  /** The system paste control (iOS 16+ UIPasteControl); optional: an older package has none. */
  readonly NativePasteControl?: React.ComponentType<NativePasteControlProps>;
  isNativePasteControlAvailable?(): boolean;
  /** The native segmented control (iOS UISegmentedControl); optional: an older package has none. */
  readonly NativeSegmentedControl?: React.ComponentType<NativeSegmentedControlProps>;
  isNativeSegmentedControlAvailable?(): boolean;
  readonly NativeTextField: React.ComponentType<NativeTextFieldProps>;
  isNativeTextFieldAvailable(): boolean;
  readonly AstryxDatePicker: AstryxDatePickerApi;
  datePickerView(): React.ComponentType<DatePickerViewHostProps> | null;
  isDatePickerViewAvailable(): boolean;
  readonly AndroidDatePicker: React.ComponentType<NativeDatePickerProps>;
  readonly AndroidDateRangePicker: React.ComponentType<NativeDateRangePickerProps>;
  isAndroidDatePickerAvailable(): boolean;
  readonly SwipeRowView: React.ComponentType<NativeSwipeRowProps>;
  isSwipeRowViewAvailable(): boolean;
  readonly DragSnapView: React.ComponentType<NativeDragSnapProps>;
  isDragSnapViewAvailable(): boolean;
  readonly ZoomPagerView: React.ComponentType<NativeZoomPagerProps>;
  isZoomPagerViewAvailable(): boolean;
  /** The native pan and zoom surface with a programmatic camera; optional: an older package has none. */
  readonly PanZoomView?: React.ComponentType<PanZoomViewProps>;
  isPanZoomViewAvailable?(): boolean;
  /** The native pinch source around a scroll view; optional: an older package has none. */
  readonly PinchScaleView?: React.ComponentType<PinchScaleViewProps>;
  isPinchScaleViewAvailable?(): boolean;
}

/**
 * `navigation`: the library's navigator host views (declarations/navigation.json): the iOS stack host now, the tab
 * names held for a later lane. Its native code links where the app lists it (`linkState('navigation')`); its entry
 * (platform/src/navigation) is internal — the library's navigators reach it through `/host` and the library's router owns
 * the `/navigation` path — so `capability('navigation')` answers null.
 */
export type NavigationCapabilityModule = Record<never, never>;

// ---- Core's entries (always linked; imported directly, never through `AstryxPlatform.capability`) ---------------------------
// The same shape as the capability modules above — the entry's public objects by export name — for the contract suites
// (`/testing`'s `describe<Entry>Contract`) and the entry doubles (`mock<Entry>Capability`). Each object's own interface is
// its `Astryx<Noun>Api`.

/** `@astryxdesign/react-native/storage`. */
export interface StorageCapabilityModule {
  readonly AstryxStorage: AstryxStorageApi;
  readonly AstryxSecureStorage: AstryxSecureStorageApi;
  readonly AstryxFiles: AstryxFilesApi;
}

/** `@astryxdesign/react-native/network` (its objects; `useNetworkState`, `createWebSocket` and `installRedirectModes` are functions over them). */
export interface NetworkCapabilityModule {
  readonly AstryxNetwork: AstryxNetworkApi;
  readonly AstryxCookies: AstryxCookiesApi;
  readonly AstryxClientIdentity: AstryxClientIdentityApi;
  readonly AstryxCrypto: AstryxCryptoApi;
}

/** `@astryxdesign/react-native/updates` (its object; `useAppUpdate` is a hook over it). JavaScript only: no native code. */
export interface UpdatesCapabilityModule {
  readonly AstryxUpdates: AstryxUpdatesApi;
}

/** The root entry's capability objects outside `./storage` and `./network`. */
export interface CoreCapabilityModule {
  readonly AstryxHaptics: AstryxHapticsApi;
  readonly AstryxClipboard: AstryxClipboardApi;
  readonly AstryxFilePicker: AstryxFilePickerApi;
  readonly AstryxPermissions: AstryxPermissionsApi;
  readonly AstryxPlatformInfo: AstryxPlatformInfoApi;
  readonly AstryxIcons: AstryxIconsApi;
  readonly AstryxVectorInfo: AstryxVectorInfoApi;
  readonly AstryxSafeArea: AstryxSafeAreaApi;
  readonly AstryxAccessibilitySettings: AstryxAccessibilitySettingsApi;
  readonly AstryxCrashReports: AstryxCrashReportsApi;
  readonly AstryxDailyMetrics: AstryxDailyMetricsApi;
  readonly AstryxAppearance: AstryxAppearanceApi;
  readonly AstryxScreenCapture: AstryxScreenCaptureApi;
  readonly AstryxImageMarkup: AstryxImageMarkupApi;
}

/**
 * Every capability by its loader name. Each capability entry (`src/<capability>/index.ts`) exports its objects, views,
 * probes and types by name, and `export default {…} satisfies <Capability>CapabilityModule` — the one module object
 * `AstryxPlatform.capability(name)` answers (the loader reads the entry's named exports; the default object is the same
 * members, checked against the shape here). Apps import the named exports; the default is the loader's.
 */
export interface AstryxCapabilityModules {
  readonly camera: CameraCapabilityModule;
  readonly pdf: PdfCapabilityModule;
  readonly photos: PhotosCapabilityModule;
  readonly media: MediaCapabilityModule;
  readonly microphone: MicrophoneCapabilityModule;
  readonly web: WebCapabilityModule;
  readonly controls: ControlsCapabilityModule;
  readonly navigation: NavigationCapabilityModule;
}

export type AstryxCapabilityName = keyof AstryxCapabilityModules;

/** The capabilities whose name is reserved for a later release: an empty entry, nothing linked, `not-linked` everywhere (none now). */
export const RESERVED_CAPABILITIES: readonly AstryxCapabilityName[] = [];

/**
 * The platform package's npm name (src/platform-packages.json; one package — the capabilities are its subpaths,
 * `${PLATFORM_PACKAGES.core}/<capability>`), for tooling that follows a scope rename.
 */
export const PLATFORM_PACKAGES: Readonly<Record<'core', string>> = packages;
