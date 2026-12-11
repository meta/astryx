// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `@astryxdesign/react-native/testing`: the one way a Jest suite scripts this package's native side
 * Mocks only; nothing here is app API. The library's plumbing that used to
 * be exported here is deprecated (removed in 0.8.0): what the library's hosts still read moved to `/host`
 * (`toNativeMenu`), the rest has no consumer outside the library's own engine code.
 *
 * `mockPlatform(shapes)` gives each module one of three shapes — the testing convention of the README's spec evolution
 * rules — or a partial object of your own:
 *
 * - `'absent'`: the module is not linked (`null`); every call answers `no-module`, every probe false.
 * - `'old'`: a binary from the module's first release: `getConstants().version` is the first release's and only the
 *   methods that release had are there (generated from src/specs/first-release.json, the table the spec-rule checker
 *   shares); methods added later answer `unsupported`.
 * - `'current'`: a full in-memory fake of today's module (its version is the spec's latest; testing.test.ts holds it
 *   to the spec headers): storage and secure storage keep a map, the files cache keeps its entries and downloads (Files
 *   3: a download is in flight until the next macrotask — `emitDownloadProgress` feeds `onProgress`, an aborted `signal`
 *   cancels it, `pendingDownloads()` names it; `redirect`, `credentials` and `timeoutMs` are validated), the
 *   network answers Wi-Fi and delivers `emitNetworkState`, haptics record what played (`playedHaptics()`), the
 *   clipboard holds a string, the file picker cancels, the decoder finds nothing, the action sheet cancels, the cookie
 *   jar holds `setMockCookieNames(…)`, the permissions answer `undetermined` (with hardware) until
 *   `scriptPermission(name, {state, answer, hasHardware})` says otherwise (`request` granting by default), the audio
 *   module opens players and delivers `emitMediaState`, the date picker resolves the request's value (as the engine
 *   does), web sign-in resolves the callback `scriptSignIn(url)` scripted (cancelled until then), the web view
 *   reports its current revision, web sessions are created and removed, the platform info reports an app with no
 *   features, and the vector report reads every scene version this JavaScript writes. (`permissions: 'absent'` also turns off the Android `PermissionsAndroid` fallback, so `no-module` is what
 *   a test sees.)
 * - `Partial<Spec>`: your own methods over the `'current'` fake (`{pick: async () => ({status: 'picked', …})}`).
 *
 * Views are scripted by their exported component name (`views: {PdfView: true}`): `is<View>Available()` and every
 * probe read the override instead of `UIManager.hasViewManagerConfig`. `capabilities: {camera: null}` is "the package
 * is not installed" for `AstryxPlatform.capability('camera')` and the library's loader; `linked: ['camera']` is a binary
 * whose app opted only the camera's native code in: `AstryxPlatform.linkState('pdf')` answers `not-linked` and
 * the other capabilities' objects answer the common reason `not-linked`. `restore()` (or
 * `resetPlatformForTesting()`) puts everything back. `jest-setup`
 * (`setupFiles: ['@astryxdesign/react-native/testing/jest-setup']`) installs the `'absent'` defaults,
 * which is what a plain Jest run sees anyway; under `setupFilesAfterEnv` it also restores after every test.
 *
 * Above the native wire: the typed doubles (doubles.ts) — `mock<Noun>(overrides?)` returns a public object over its
 * current fake, typed as its `Astryx<Noun>Api`, with overrides laid over the live object; `mock<Entry>Capability()`
 * returns an entry typed as its `<Entry>CapabilityModule` — and the contract suites (contracts/),
 * `describe<Entry>Contract(api, harness?)`, which run against those doubles here and against the real modules on a
 * device (README, "Testing").
 */
import {setActionSheetModuleForTesting} from '../actionSheet/NativeActionSheet';
import {resetClipboardForTesting} from '../clipboard/clipboard';
import {resetUpdatesForTesting} from '../updates/updates';
import {decodeBase64, setCryptoModuleForTesting} from '../crypto/crypto';
import type {Spec as CryptoSpec} from '../specs/NativeAstryxCrypto';
import {resetHapticsForTesting} from '../haptics/haptics';
import type {HapticKind} from '../haptics/haptics';
import {resetLaunchMeasuresForTesting} from '../performance/launch';
import {
  applyTestingSeam,
  runTestingReset,
  setNativeForTesting,
  setNativeHandleForTesting,
} from '../nativeHandles';
import type {PlatformNative} from '../nativeTypes';
import type {AstryxCapabilityName} from '../capabilities';
import type {LinkableCapabilityName} from '../capabilityLink';
import {setFilePickerModuleForTesting} from '../filePicker/filePicker';
import {setClientIdentityModuleForTesting} from '../identity/identity';
import type {MediaState} from '../media/types';
import {setNetworkModuleForTesting} from '../network/network';
import type {NetworkType} from '../network/network';
import {
  emitPermissionChangeForTesting,
  setPermissionsModuleForTesting,
} from '../permissions/permissions';
import {setPlatformInfoModuleForTesting} from '../platformInfo/platformInfo';
import {setSafeAreaModuleForTesting} from '../safeArea/safeArea';
import {setAccessibilitySettingsModuleForTesting} from '../accessibilitySettings/accessibilitySettings';
import type {AccessibilitySettings} from '../accessibilitySettings/accessibilitySettings';
import type {
  AccessibilitySettingsSnapshot,
  Spec as AccessibilitySettingsSpec,
} from '../specs/NativeAstryxAccessibilitySettings';
import {setCrashReportsModuleForTesting} from '../crashReports/crashReports';
import type {
  CrashReportRecord,
  Spec as CrashReportsSpec,
} from '../specs/NativeAstryxCrashReports';
import {setDailyMetricsModuleForTesting} from '../dailyMetrics/dailyMetrics';
import {setAppearanceModuleForTesting} from '../appearanceOverride/appearanceOverride';
import type {AppearanceOverride} from '../appearanceOverride/appearanceOverride';
import type {Spec as AppearanceSpec} from '../specs/NativeAstryxAppearance';
import {setScreenCaptureModuleForTesting} from '../screenCapture/screenCapture';
import type {Spec as ScreenCaptureSpec} from '../specs/NativeAstryxScreenCapture';
import {setImageMarkupModuleForTesting} from '../imageMarkup/imageMarkup';
import type {
  ImageMarkupNativeResult,
  Spec as ImageMarkupSpec,
} from '../specs/NativeAstryxImageMarkup';
import type {DailyMetrics} from '../dailyMetrics/dailyMetrics';
import type {Spec as DailyMetricsSpec} from '../specs/NativeAstryxDailyMetrics';
import type {Metrics} from '../safeArea/types';
import type {Spec as SafeAreaSpec} from '../specs/NativeAstryxSafeArea';
import {SAFE_AREA_PROVIDER_NAME} from '../safeArea/SafeAreaProvider';
import {SAFE_AREA_VIEW_NAME} from '../safeArea/SafeAreaView';
import {KEYBOARD_DOCK_NAME} from '../keyboard/KeyboardDockView';
import {
  processEndTargets,
  trackProcessEndTargetsForTesting,
} from '../processEndTargets';
import type {WebContentProcessEndReason} from '../web/types';
import type {Spec as PlatformInfoSpec} from '../specs/NativeAstryxPlatformInfo';
import type {
  PermissionName,
  PermissionStatus,
} from '../permissions/permissions';
import type {Spec as PermissionsSpec} from '../specs/NativeAstryxPermissions';
import {
  resetPlatformRegistryForTesting,
  setCapabilityForTesting,
  setViewRegisteredDefaultForTesting,
  setViewRegisteredForTesting,
} from '../platform';
import {
  resetTokenReachWarningsForTesting,
  tokenReachWarningsForTesting,
} from '../theme/tokenReach';
import type {TokenReachWarning} from '../theme/tokenReach';
import {recordedWarningsForTesting, resetWarningsForTesting} from '../warnings';
import type {RecordedWarning} from '../warnings';
import type {Spec as ActionSheetSpec} from '../specs/NativeAstryxActionSheet';
import type {Spec as ClientIdentitySpec} from '../specs/NativeAstryxClientIdentity';
import type {Spec as ClipboardSpec} from '../specs/NativeAstryxClipboard';
import type {Spec as FilePickerSpec} from '../specs/NativeAstryxFilePicker';
import type {
  DownloadProgress as DownloadProgressEvent,
  Spec as FilesSpec,
} from '../specs/NativeAstryxFiles';
import type {Spec as HapticsSpec} from '../specs/NativeAstryxHaptics';
import type {
  NetworkChange,
  Spec as NetworkSpec,
} from '../specs/NativeAstryxNetwork';
import type {Spec as SecureStorageSpec} from '../specs/NativeAstryxSecureStorage';
import type {Spec as StorageSpec} from '../specs/NativeAstryxStorage';
import firstRelease from '../specs/first-release.json';
import {setFilesModuleForTesting} from '../storage/files';
import {utf8Base64} from '../storage/bundledAsset';
import {
  setSecureStorageModuleForTesting,
  setStorageModuleForTesting,
} from '../storage/storage';
import {NATIVE_COMPONENT_NAME as GESTURE_OWNER_VIEW_NAME} from '../GestureOwnerView';
import {ROOT_COMPONENT_NAME as GESTURE_ROOT_VIEW_NAME} from '../GestureRootView';
import {TOUCH_SHIELD_NAME} from '../TouchShieldView';
import {SYSTEM_MENU_COMPONENT_NAME} from '../menu/NativeSystemMenu';
import {NATIVE_PRESENTATION_COMPONENT_NAME} from '../presentation/NativePresentationHost';
import {CAMERA_VIEW_COMPONENT_NAME} from '../camera/simulated';
import {PDF_VIEW_COMPONENT_NAME} from '../pdf/types';
import {PHOTO_THUMBNAIL_VIEW_COMPONENT_NAME} from '../photos/types';
import {SYMBOL_VIEW_NAME} from '../symbols/SymbolView';
import {MATERIAL_VIEW_NAME} from '../material/MaterialView';
import {GLASS_CONTAINER_VIEW_NAME} from '../material/GlassContainerView';
import {ICON_VIEW_NAME} from '../icons/IconView';
import {resetIconsForTesting} from '../icons/icons';
import {resetIconViewRuntimeForTesting} from '../icons/IconView';
import {
  IMAGE_VIEW_NAME,
  resetImageViewRuntimeForTesting,
} from '../images/ImageView';
import type {Spec as IconsSpec} from '../specs/NativeAstryxIcons';
import type {Spec as ImagesSpec} from '../specs/NativeAstryxImages';
import {SCROLL_EDGE_VIEW_NAME} from '../material/NativeScrollEdgeView';
import {GLASS_VIEW_NAME} from '../material/NativeGlassView';
import {
  DATE_PICKER_VIEW_NAME,
  NATIVE_BUTTON_NAME,
  NATIVE_DRAG_SNAP_NAME,
  NATIVE_PASTE_CONTROL_NAME,
  NATIVE_SLIDER_NAME,
  NATIVE_SEGMENTED_CONTROL_NAME,
  NATIVE_SWIPE_ROW_NAME,
  NATIVE_TEXT_FIELD_NAME,
  NATIVE_ZOOM_PAGER_NAME,
  NATIVE_PAN_ZOOM_VIEW_NAME,
  NATIVE_PINCH_SCALE_VIEW_NAME,
  PREVIEW_HOST_COMPONENT_NAME,
} from '../controls/names';
import {NATIVE_WEB_VIEW_NAME} from '../web/types';
import {NATIVE_VIDEO_VIEW_NAME} from '../media/types';
import {
  DRAG_ITEM_COMPONENT_NAME,
  DROP_ZONE_COMPONENT_NAME,
} from '../dragDrop/DragDrop';
import {SELECTABLE_TEXT_COMPONENT_NAME} from '../selectableText/SelectableTextView';
import {VECTOR_VIEW_NAME} from '../vector/VectorView';
import {setVectorInfoModuleForTesting} from '../vector/vectorInfo';
import type {Spec as VectorInfoSpec} from '../specs/NativeAstryxVectorInfo';

// ---- The typed doubles (doubles.ts) and the contract suites (contracts/) --------------------------------------------------
import {restoreDoubles} from './doubles';
export {
  mockAccessibilitySettings,
  mockCrashReports,
  mockAudio,
  mockAudioRecorder,
  mockAuthSession,
  mockBarcode,
  mockCameraCapability,
  mockClientIdentity,
  mockClipboard,
  mockControlsCapability,
  mockCookies,
  mockCoreCapability,
  mockCrypto,
  mockAppearance,
  mockScreenCapture,
  mockImageMarkup,
  mockDailyMetrics,
  mockDatePicker,
  mockFilePicker,
  mockFiles,
  mockHaptics,
  mockIcons,
  mockMediaCapability,
  mockMicrophoneCapability,
  mockNavigationCapability,
  mockNetwork,
  mockNetworkCapability,
  mockPdfCapability,
  mockPdfModule,
  mockPhotoLibrary,
  mockPhotosCapability,
  mockPermissions,
  mockPlatformInfo,
  mockSafeArea,
  mockSecureStorage,
  mockStorage,
  mockStorageCapability,
  mockUpdates,
  mockUpdatesCapability,
  mockVectorInfo,
  mockPageSnapshots,
  mockWebBundles,
  mockWebCapability,
  mockWebData,
  mockWebSessions,
  mockWebViewInfo,
} from './doubles';
export type {ContractApis, ContractName} from '../contracts/index';
export {
  CONTRACTS,
  describeCameraContract,
  describeControlsContract,
  describeCoreContract,
  describeMediaContract,
  describeMicrophoneContract,
  describeNavigationContract,
  describeNetworkContract,
  describePdfContract,
  describePhotosContract,
  describeStorageContract,
  describeUpdatesContract,
  describeWebContract,
} from '../contracts/index';
export {CONTRACT_PREFIX, jestHarness} from '../contracts/types';
export type {
  ContractExpectation,
  ContractHarness,
  ContractReport,
  ContractSuite,
  ContractSuiteReport,
  ContractTestReport,
} from '../contracts/types';
// The second runner: a Jest-free harness and the report collector (contracts/runner.ts), for the real modules on a device.
export {
  ContractAssertionError,
  countContractTests,
  reportHarness,
  runContracts,
} from '../contracts/runner';
export type {
  ContractCounts,
  ContractRunOptions,
  ReportHarness,
  ReportHarnessRunOptions,
} from '../contracts/runner';

// ---- Module seams (one per module; `mockPlatform` is the one way, these are what it calls) ------------------------------
export {
  setAccessibilitySettingsModuleForTesting,
  setActionSheetModuleForTesting,
  setCrashReportsModuleForTesting,
  setClientIdentityModuleForTesting,
  setCryptoModuleForTesting,
  setDailyMetricsModuleForTesting,
  setAppearanceModuleForTesting,
  setScreenCaptureModuleForTesting,
  setImageMarkupModuleForTesting,
  setPlatformInfoModuleForTesting,
  setSafeAreaModuleForTesting,
  setFilePickerModuleForTesting,
  setFilesModuleForTesting,
  setNetworkModuleForTesting,
  setPermissionsModuleForTesting,
  setSecureStorageModuleForTesting,
  setStorageModuleForTesting,
  setVectorInfoModuleForTesting,
};
export {
  resetPlatformRegistryForTesting,
  setViewRegisteredDefaultForTesting,
  setViewRegisteredForTesting,
};
export {
  installPlainVectorViewForTesting,
  PlainVectorView,
} from './plainVectorView';
/** @deprecated Use `mockPlatform({capabilities: {camera: null}})`. Removed in 0.8.0. */
export {setCapabilityForTesting} from '../platform';
import {setNavigationHostViewsForTesting} from '../overrides/navigationHosts';
import contractFeatureRecord from '../../contracts/features.json';
import {
  REVISION_EPOCH,
  resetContractFeatureWarningsForTesting,
  setAssumedRevisionEpochForTesting,
} from '../revisionEpoch';
export {setNavigationHostViewsForTesting};
export {mockNavigationHosts} from './navigationHosts';
export type {NavigationHostsMock} from './navigationHosts';
export {setPresentationHostForTesting} from '../overrides/presentationHost';
export {mockPresentationHost} from './presentationHost';
export type {PresentationHostMock} from './presentationHost';

// Behaviour contract cases' runtime (test-only; the cases live at `@astryxdesign/react-native/testing/behaviour`):
// the root both runners render, the probes a fixture publishes, the host mailbox and the report.
export {
  BehaviourContractsRoot,
  BehaviourProbe,
  BehaviourSkip,
  deliverBehaviourHostURL,
  isBehaviourHostURL,
  parseBehaviourHostURL,
  createBehaviourMailbox,
  createContractDriver,
  parseBehaviourSelection,
  record,
  registerBehaviourNavigation,
  resetBehaviourProbes,
  runBehaviourCases,
  skipReason,
} from './behaviour/runtime';
export type {
  BehaviourContractsRootProps,
  BehaviourHostAnswer,
  BehaviourMailbox,
  BehaviourProbeProps,
  MountFunction,
  RunBehaviourCasesArgs,
} from './behaviour/runtime';
export {DEFAULT_CASE_TIMEOUT_MS} from './behaviour/types';
// The frame recorder (Debug builds, iOS): what moved on every frame while a case acted (frameRecorder.ts).
export {
  isFrameRecorderAvailable,
  recordFrames,
  setFrameRecorderModuleForTesting,
} from './frameRecorder';
export type {
  FrameRect,
  FrameSample,
  RecordFramesOptions,
} from './frameRecorder';
export type {
  BehaviourCase,
  BehaviourReport,
  BehaviourRunOptions,
  ContractDriver,
  ContractHostMailbox,
  ContractRef,
  DeviceId,
  EdgeInsets,
  HostBars,
  HostStep,
  HostWindow,
  NavigationRefLike,
  Orientation,
  Rect,
} from './behaviour/types';
export {registeredCapabilities} from '../nativeHandles';
export {setSystemMenuOpenForTesting} from '../menu/NativeSystemMenu';
export {hasModuleVersion, moduleVersion} from '../modules';
export type {VersionedModule} from '../modules';
export {resetHapticsForTesting} from '../haptics/haptics';
export {resetClipboardForTesting} from '../clipboard/clipboard';
export {resetUpdatesForTesting} from '../updates/updates';
export {setDragDropHostsForTesting} from '../dragDrop/DragDrop';
export {setSelectableTextHostsForTesting} from '../selectableText/SelectableTextView';
/** The camera package's image decoder seam (its own setter when the package is loaded; a handle override otherwise). */
/**
 * Tests: treat every mounted project host as having reported capability-policy `revision` on mount (null: wait for the
 * native `onPreviewHostInfo`, the default; PreviewHostView fails closed without it).
 */
export function setPreviewHostPolicyRevisionForTesting(
  revision: number | null,
): void {
  applyTestingSeam('previewHostPolicyRevision', revision ?? undefined);
}

/**
 * Tests: treat every mounted project host as having reported sealed-bundle `revision` (contract e2) on mount (null: the
 * native `onPreviewHostInfo` decides; PreviewHostView withholds a sealed project's key and URL until it reports >= 1).
 */
export function setPreviewHostSealedRevisionForTesting(
  revision: number | null,
): void {
  applyTestingSeam('previewHostSealedRevision', revision ?? undefined);
}

export function setBarcodeModuleForTesting(
  next: BarcodeSpec | null | undefined,
): void {
  applyTestingSeam('barcode', next);
}
/** The media package's audio module seam (its own setter when the package is loaded; a handle override otherwise). */
export function setAudioModuleForTesting(
  next: AudioSpec | null | undefined,
): void {
  applyTestingSeam('audio', next);
}
/** The controls capability's date picker module seam. */
export function setDatePickerModuleForTesting(
  next: DatePickerModuleSpec | null | undefined,
): void {
  applyTestingSeam('datePicker', next);
}
/** The web capability's sign-in module seam (also forgets its remembered `isSupported` answer). */
export function setAuthSessionModuleForTesting(
  next: AuthSessionModuleSpec | null | undefined,
): void {
  applyTestingSeam('authSession', next);
  runTestingReset('authSession');
}
/** The web capability's web view feature-report module seam. */
export function setWebViewInfoModuleForTesting(
  next: WebViewInfoModuleSpec | null | undefined,
): void {
  applyTestingSeam('webViewInfo', next);
}
/** The web capability's web sessions module seam. */
export function setWebSessionsModuleForTesting(
  next: WebSessionsModuleSpec | null | undefined,
): void {
  applyTestingSeam('webSessions', next);
}
/** The web capability's shared web data module seam. */
export function setWebDataModuleForTesting(
  next: WebDataModuleSpec | null | undefined,
): void {
  applyTestingSeam('webData', next);
}
/** The web capability's bundled folders module seam. */
export function setWebBundlesModuleForTesting(
  next: WebBundlesModuleSpec | null | undefined,
): void {
  applyTestingSeam('webBundles', next);
}
/** The web capability's inert page snapshot module seam. */
export function setPageSnapshotsModuleForTesting(
  next: PageSnapshotsModuleSpec | null | undefined,
): void {
  applyTestingSeam('pageSnapshots', next);
}
/** The microphone capability's recorder module seam (`AstryxAudioRecorder`). */
export function setAudioRecorderModuleForTesting(
  next: AudioRecorderModuleSpec | null | undefined,
): void {
  applyTestingSeam('audioRecorder', next);
}
/** The pdf capability's module seam (`AstryxPdfModule`: a page as a picture file). */
export function setPdfModuleForTesting(
  next: PdfModuleSpec | null | undefined,
): void {
  applyTestingSeam('pdfModule', next);
}
/** The photos capability's module seam (`AstryxPhotoLibrary`). */
export function setPhotoLibraryModuleForTesting(
  next: PhotoLibrarySpec | null | undefined,
): void {
  applyTestingSeam('photoLibrary', next);
}
/** Core's haptics module seam (also forgets its remembered `isSupported` answer). */
export function setHapticsModuleForTesting(
  next: HapticsSpec | null | undefined,
): void {
  setNativeHandleForTesting('haptics', next);
  resetHapticsForTesting();
}
/** Core's clipboard module seam (also forgets its remembered `isSupported` answer). */
export function setClipboardModuleForTesting(
  next: ClipboardSpec | null | undefined,
): void {
  setNativeHandleForTesting('clipboard', next);
  resetClipboardForTesting();
}
/** Core's icon cache module seam (`AstryxIcons`; also forgets its remembered `isSupported` answer). */
export function setIconsModuleForTesting(
  next: Partial<IconsSpec> | null | undefined,
): void {
  setNativeHandleForTesting('icons', next);
  resetIconsForTesting();
}
/** Core's image view cache module seam (`AstryxImages`). */
export function setImagesModuleForTesting(
  next: Partial<ImagesSpec> | null | undefined,
): void {
  setNativeHandleForTesting('images', next);
}
export {resetIconsForTesting} from '../icons/icons';
export {resetIconViewRuntimeForTesting} from '../icons/IconView';
export {resetImageViewRuntimeForTesting} from '../images/ImageView';
/** The capabilities' cached hosts and probes, forgotten (each a no-op when not loaded). */
export const resetNativeButtonForTesting = (): void =>
  runTestingReset('NativeButton');
export const resetNativeTextFieldForTesting = (): void =>
  runTestingReset('NativeTextField');
export const resetAuthSessionForTesting = (): void =>
  runTestingReset('authSession');
export const resetWebViewForTesting = (): void => runTestingReset('WebView');
export const resetVideoViewForTesting = (): void =>
  runTestingReset('VideoView');
export const resetSwipeRowViewForTesting = (): void =>
  runTestingReset('SwipeRow');
export const resetDragSnapViewForTesting = (): void =>
  runTestingReset('DragSnap');
export const resetZoomPagerViewForTesting = (): void =>
  runTestingReset('ZoomPager');
export const resetPanZoomViewForTesting = (): void =>
  runTestingReset('PanZoomView');
export const resetPinchScaleViewForTesting = (): void =>
  runTestingReset('PinchScaleView');

// ---- Native names a test may compare a rendered host element against -----------------------------------------------------
export {SAFE_AREA_PROVIDER_NAME, SAFE_AREA_VIEW_NAME, KEYBOARD_DOCK_NAME};
export {
  GESTURE_OWNER_VIEW_NAME,
  GESTURE_ROOT_VIEW_NAME,
  TOUCH_SHIELD_NAME,
  SYSTEM_MENU_COMPONENT_NAME,
  NATIVE_PRESENTATION_COMPONENT_NAME,
  CAMERA_VIEW_COMPONENT_NAME,
  PREVIEW_HOST_COMPONENT_NAME,
  PDF_VIEW_COMPONENT_NAME,
  PHOTO_THUMBNAIL_VIEW_COMPONENT_NAME,
  SYMBOL_VIEW_NAME,
  MATERIAL_VIEW_NAME,
  GLASS_CONTAINER_VIEW_NAME,
  DATE_PICKER_VIEW_NAME,
  NATIVE_BUTTON_NAME,
  NATIVE_DRAG_SNAP_NAME,
  NATIVE_PASTE_CONTROL_NAME,
  NATIVE_SLIDER_NAME,
  NATIVE_SEGMENTED_CONTROL_NAME,
  NATIVE_SWIPE_ROW_NAME,
  NATIVE_TEXT_FIELD_NAME,
  NATIVE_ZOOM_PAGER_NAME,
  NATIVE_PAN_ZOOM_VIEW_NAME,
  NATIVE_PINCH_SCALE_VIEW_NAME,
  NATIVE_WEB_VIEW_NAME,
  NATIVE_VIDEO_VIEW_NAME,
};
export {
  DRAG_ITEM_COMPONENT_NAME,
  DROP_ZONE_COMPONENT_NAME,
  SELECTABLE_TEXT_COMPONENT_NAME,
  VECTOR_VIEW_NAME,
};
export {ICON_VIEW_NAME, IMAGE_VIEW_NAME};
export {SCROLL_EDGE_VIEW_NAME};
export {GLASS_VIEW_NAME};
/** @deprecated The presentation host's own table (nothing outside it reads it). Removed in 0.8.0. */
export {NATIVE_PRESENTATION_KINDS} from '../presentation/NativePresentationHost';
/** @deprecated The library's file-picker engine name (unused). Removed in 0.8.0. */
export {FILE_PICKER_ENGINE_NAME} from '../filePicker/filePicker';

// ---- Module spec shapes of the capability packages, as this entry fakes them (their specs live in those packages; each
// ---- package's `testingMirror.test.ts` holds its mirror to the spec both ways) ----------------------------------------
/** The controls package's date picker module result and module (its spec), as tests script them. */
export interface DatePickerModuleResult {
  readonly action: string;
  readonly value: string;
  readonly end: string;
}
export interface DatePickerModuleSpec {
  getConstants(): {version: number};
  isAvailable(): boolean;
  openDate(request: {value: string}): Promise<DatePickerModuleResult>;
  openDateRange(request: {
    start: string;
    end: string;
  }): Promise<DatePickerModuleResult>;
  openTime(request: {value: string}): Promise<DatePickerModuleResult>;
}
/** The controls package's UIDatePicker view props (its spec, mirrored in core's types). */
export type {DatePickerViewHostProps as DatePickerViewNativeProps} from '../datePicker/types';
/** The camera package's image decoder module, as this file fakes it (its spec lives in the camera package). */
export type BarcodeSpec = Readonly<Record<string, unknown>> & {
  readonly getConstants?: () => unknown;
};
/** The media package's audio module, as this file fakes it (its spec lives in the media package). */
export type AudioSpec = Readonly<Record<string, unknown>> & {
  readonly getConstants?: () => unknown;
};
/** The audio module's state event (the media package's spec), as `emitAudioState` delivers it. */
export interface AudioStateEvent {
  readonly playerId: string;
  readonly status: string;
  readonly position: number;
  readonly duration: number;
  readonly buffered: number;
  readonly rate: number;
  readonly reason: string;
  readonly message: string;
  /** Version 3 (volume, mute, loop); a version-2 host sends none of the three. */
  readonly volume?: number;
  readonly isMuted?: boolean;
  readonly isLooping?: boolean;
}
/** The web package's sign-in module (its spec), as tests script it: every method optional, results are data. */
export interface AuthSessionModuleSpec {
  getConstants(): {version: number};
  isSupported?(): boolean;
  start?(request: {
    url: string;
    callbackScheme: string;
  }): Promise<{status: string; url: string; reason: string; message: string}>;
  cancel?(): void;
  getRedirectUri?(request: {callbackScheme: string; path?: string}): Promise<{
    status: string;
    uri: string;
    namespace: string;
    reason: string;
    message: string;
  }>;
  createPkce?(request: object): Promise<{
    status: string;
    verifier: string;
    challenge: string;
    method: string;
    state: string;
    reason: string;
    message: string;
  }>;
}
/** The web package's web view feature-report module (its spec): constants only. */
export interface WebViewInfoModuleSpec {
  getConstants(): {
    version: number;
    channelIsolation?: boolean;
    pageProfile?: boolean;
  };
}
/** The web package's web sessions module (its spec), as tests script it: every method optional, results are data. */
export interface WebSessionsModuleSpec {
  getConstants(): {version: number};
  create?(request: {
    cookies?: ReadonlyArray<{
      name: string;
      value: string;
      domain: string;
      path?: string;
    }>;
    isEphemeral?: boolean;
    allowsPageStorage?: boolean;
    pinnedOrigin?: string;
    pinnedPathPrefix?: string;
  }): Promise<{
    status: string;
    sessionId: string;
    reason: string;
    message: string;
  }>;
  remove?(request: {
    sessionId: string;
  }): Promise<{status: string; reason: string; message: string}>;
}
/** The web package's shared web data module (its spec), as tests script it: every method optional, results are data. */
export interface WebDataModuleSpec {
  getConstants(): {version: number};
  clear?(request: {detail?: boolean}): Promise<{
    status: string;
    reason: string;
    message: string;
    isHttpCacheCleared?: boolean;
    isImageCacheCleared?: boolean;
  }>;
  setPolicy?(request: {
    clearsWhenLastViewCloses: boolean;
  }): Promise<{status: string; reason: string; message: string}>;
}
/** The web package's inert page snapshot module (its spec), as tests script it: every method optional, results are data. */
export interface PageSnapshotsModuleSpec {
  getConstants(): {version: number; isSupported?: boolean};
  capture?(request: {
    requestId: string;
    html: string;
    width: number;
    height: number;
    timeoutMs: number;
    background: string;
    maxPixels: number;
  }): Promise<{
    status: string;
    file: string;
    name: string;
    width: number;
    height: number;
    isBlank: boolean;
    reason: string;
    message: string;
  }>;
  cancel?(request: {
    requestId: string;
  }): Promise<{status: string; reason: string; message: string}>;
}
/** A page's request on a bundle's byte route, as the module's `onRequest` event carries it. */
export interface WebBundleRequestEventInput {
  requestId: string;
  name: string;
  path: string;
  query: string;
  hasRange: boolean;
  rangeStart: number;
  rangeEnd: number;
}
/** The web package's bundled folders module (its spec), as tests script it: every method optional, results are data. */
export interface WebBundlesModuleSpec {
  getConstants(): {version: number};
  register?(request: {name: string; resource: string}): Promise<{
    status: string;
    origin: string;
    isReplaced: boolean;
    reason: string;
    message: string;
  }>;
  remove?(request: {
    name: string;
  }): Promise<{status: string; reason: string; message: string}>;
  respond?(request: {
    requestId: string;
    status?: number;
    contentType: string;
    text?: string;
    base64?: string;
    file?: string;
    isStream?: boolean;
    contentRangeStart?: number;
    contentRangeEnd?: number;
    contentRangeTotal?: number;
    errorCode?: string;
  }): Promise<{status: string; reason: string; message: string}>;
  write?(request: {
    requestId: string;
    base64: string;
  }): Promise<{status: string; reason: string; message: string}>;
  end?(request: {
    requestId: string;
  }): Promise<{status: string; reason: string; message: string}>;
  onRequest?(
    listener: (event: WebBundleRequestEventInput) => void,
  ): Subscription;
  /** Version 3 (iOS): a bundle page's warm pool. */
  prewarm?(request: {name: string; path: string; count: number}): Promise<{
    status: string;
    poolId: string;
    reason: string;
    message: string;
  }>;
  releaseWarm?(request: {
    poolId: string;
  }): Promise<{status: string; reason: string; message: string}>;
}

/** The microphone package's recorder module (its spec), as tests script it: every method optional, results are data. */
export interface AudioRecorderModuleSpec {
  getConstants(): {version: number};
  permission?(request: {ask: boolean}): Promise<{
    status: string;
    state: string;
    hasHardware: boolean;
    reason: string;
    message: string;
  }>;
  start?(request: {
    recordingId: string;
    format: string;
    sampleRate: number;
    channels: number;
    bitRate: number;
    levelIntervalMs: number;
  }): Promise<{
    status: string;
    reason: string;
    message: string;
    uri: string;
    contentType: string;
    input: string;
  }>;
  pause?(request: {
    recordingId: string;
  }): Promise<{status: string; reason: string; message: string}>;
  resume?(request: {
    recordingId: string;
  }): Promise<{status: string; reason: string; message: string}>;
  stop?(request: {recordingId: string}): Promise<{
    status: string;
    reason: string;
    message: string;
    uri: string;
    durationMs: number;
    contentType: string;
    size: number;
  }>;
  cancel?(request: {
    recordingId: string;
  }): Promise<{status: string; reason: string; message: string}>;
  readonly onLevel: (
    listener: (event: AudioRecorderLevelEventInput) => void,
  ) => Subscription;
  readonly onState: (
    listener: (event: AudioRecorderStateEventInput) => void,
  ) => Subscription;
}
/** The recorder module's level event (the microphone package's spec). */
export interface AudioRecorderLevelEventInput {
  recordingId: string;
  level: number;
  peak: number;
  db: number;
  durationMs: number;
}
/** The recorder module's state event (the microphone package's spec). */
export interface AudioRecorderStateEventInput {
  recordingId: string;
  state: string;
  reason: string;
  message: string;
  durationMs: number;
  input: string;
  uri: string;
  contentType: string;
  size: number;
}

/** The pdf package's module (its spec), as tests script it: every method optional, results are data. */
export interface PdfModuleSpec {
  getConstants(): {version: number};
  renderPage?(request: {
    requestId: string;
    uri: string;
    pageIndex: number;
    maxPixels: number;
  }): Promise<{
    status: string;
    reason: string;
    message: string;
    uri: string;
    name: string;
    width: number;
    height: number;
    pageCount: number;
  }>;
  cancel?(request: {
    requestId: string;
  }): Promise<{status: string; reason: string; message: string}>;
}

/** The photos package's module (its spec), as tests script it: every method optional, results are data. */
export interface PhotoLibrarySpec {
  getConstants(): {version: number};
  getAccess?(): Promise<PhotoAccessWire>;
  requestAccess?(): Promise<PhotoAccessWire>;
  presentLimitedPicker?(): Promise<PhotoAccessWire>;
  listAssets?(request: {
    cursor: string;
    pageSize: number;
    mediaTypes: ReadonlyArray<string>;
    albumId?: string;
  }): Promise<{
    status: string;
    reason: string;
    message: string;
    assets: ReadonlyArray<PhotoAssetWire>;
    nextCursor: string;
  }>;
  listAlbums?(request: {mediaTypes: ReadonlyArray<string>}): Promise<{
    status: string;
    reason: string;
    message: string;
    albums: ReadonlyArray<{
      id: string;
      title: string;
      kind: string;
      count: number;
    }>;
  }>;
  getAssetInfo?(request: {id: string}): Promise<{
    status: string;
    reason: string;
    message: string;
    id: string;
    name: string;
    mimeType: string;
    size: number;
  }>;
  exportAssets?(request: {
    requestId: string;
    ids: ReadonlyArray<string>;
    format: string;
    maxPixels: number;
    quality: number;
    allowNetwork: boolean;
  }): Promise<{
    status: string;
    reason: string;
    message: string;
    files: ReadonlyArray<PhotoExportedFileWire>;
    failures: ReadonlyArray<{id: string; reason: string; message: string}>;
  }>;
  cancelExport?(request: {
    requestId: string;
  }): Promise<{status: string; reason: string; message: string}>;
  readonly onLibraryChange: (
    listener: (event: {reason: string}) => void,
  ) => Subscription;
  readonly onExportProgress: (
    listener: (event: {
      requestId: string;
      id: string;
      index: number;
      count: number;
      fraction: number;
    }) => void,
  ) => Subscription;
}
type PhotoAccessWire = {
  status: string;
  reason: string;
  message: string;
  access: string;
  canAsk: boolean;
};
type PhotoAssetWire = {
  id: string;
  mediaType: string;
  width: number;
  height: number;
  creationDate: number;
  duration: number;
};
type PhotoExportedFileWire = {
  id: string;
  uri: string;
  name: string;
  mimeType: string;
  mediaType: string;
  width: number;
  height: number;
  size: number;
};

// ---- The mocks ---------------------------------------------------------------------------------------------------------
/** One module's shape in a test (see the file comment). */
export type ModuleShape<S extends object> =
  'absent' | 'old' | 'current' | Partial<S>;

export interface PlatformMocks {
  readonly storage?: ModuleShape<StorageSpec>;
  readonly secureStorage?: ModuleShape<SecureStorageSpec>;
  readonly files?: ModuleShape<FilesSpec>;
  readonly network?: ModuleShape<NetworkSpec>;
  readonly clientIdentity?: ModuleShape<ClientIdentitySpec>;
  /**
   * Core's secure random generator (`AstryxCrypto`, behind `installCryptoPolyfills()`): `'current'` is a seeded generator, so the
   * bytes and UUIDs a test sees repeat run to run (`restore()` reseeds it); never the system's generator.
   */
  readonly crypto?: ModuleShape<CryptoSpec>;
  readonly filePicker?: ModuleShape<FilePickerSpec>;
  readonly actionSheet?: ModuleShape<ActionSheetSpec>;
  /** `'current'`: every kind plays and is recorded (`playedHaptics()`). */
  readonly haptics?: ModuleShape<HapticsSpec>;
  /** `'current'`: holds one string (`AstryxClipboard.write` and the deprecated `setString` write it, `getString` reads it; empty at first). */
  readonly clipboard?: ModuleShape<ClipboardSpec>;
  /** `'current'`: every permission `undetermined` with hardware until `scriptPermission` says otherwise; `request` grants. */
  readonly permissions?: ModuleShape<PermissionsSpec>;
  /** The camera package's image decoder: `'current'` finds no codes. */
  readonly barcode?: ModuleShape<BarcodeSpec>;
  /** The media package's audio module: `'current'` opens players and delivers `emitMediaState`. */
  readonly audio?: ModuleShape<AudioSpec>;
  /**
   * The controls package's date picker dialogs: `'current'` resolves each request's own value, as the engine does.
   * `AstryxDatePicker.isAvailable()` is Android-only, so under Jest's default `Platform.OS` ('ios') it stays false while
   * `openDate` resolves; mock `Platform.OS` to `'android'` to test the probe.
   */
  readonly datePicker?: ModuleShape<DatePickerModuleSpec>;
  /** The web package's sign-in: `'current'` resolves the callback URL `scriptSignIn(url)` scripted (cancelled until then). */
  readonly authSession?: ModuleShape<AuthSessionModuleSpec>;
  /** The web package's web view feature report (deprecated into `platformInfo`): `'current'` is today's revision. */
  readonly webViewInfo?: ModuleShape<WebViewInfoModuleSpec>;
  /**
   * Core's platform info: `'current'` reports an `app` of version `0.0.0`, no features, no compat checks (`supports(name)`
   * null) and, as a version-2 binary does, the `capabilities` constant naming every capability as linked (`LINKABLE_CAPABILITIES`).
   */
  readonly platformInfo?: ModuleShape<PlatformInfoSpec>;
  /**
   * The capabilities whose native code the fake binary links, laid over the `platformInfo` shape (`'current'`
   * unless given): `AstryxPlatform.linkState(name)` answers `linked` for these and `not-linked` for every other
   * capability, so its objects answer `not-linked` (`[]` is a core-only binary). Without this key every capability is linked.
   */
  readonly linked?: ReadonlyArray<LinkableCapabilityName>;
  /**
   * The named contract features the fake binary lists (`<Contract>.<feature>`, AstryxPlatformInfo's `contractFeatures`
   * constant), laid over the `platformInfo` shape: `[]` is a binary of this package without any (the library then refuses
   * or falls back and warns once). Without this key the `'current'` fake lists every feature platform/contracts/features.json declares.
   */
  readonly contractFeatures?: ReadonlyArray<string>;
  /** The web package's web sessions: `'current'` creates ids `web-session-<n>` and removes them. */
  readonly webSessions?: ModuleShape<WebSessionsModuleSpec>;
  /** The web package's shared web data: `'current'` clears and takes the policy (`webDataState()` says what it saw). */
  readonly webData?: ModuleShape<WebDataModuleSpec>;
  /** The web package's bundled folders: `'current'` registers any valid name (`webBundlesState()` says what it saw; `emitWebBundleRequest` scripts a page's request). */
  readonly webBundles?: ModuleShape<WebBundlesModuleSpec>;
  /** The web package's inert page snapshots: `'current'` says it keeps the contract and answers every capture `ok` with a deterministic name (`pageSnapshotsState()` says what it saw). */
  readonly pageSnapshots?: ModuleShape<PageSnapshotsModuleSpec>;
  /**
   * The pdf package's module (`AstryxPdfModule`): `'current'` opens the documents `scriptPdfDocument(uri, {pageCount})`
   * scripted (US Letter pages) and answers `missing-file` for any other, as a device does; a render is in flight until the
   * next macrotask, so a test aborts its signal right after `renderPage()` (`pdfRenders()` says what it saw).
   */
  readonly pdfModule?: ModuleShape<PdfModuleSpec>;
  /**
   * The microphone package's recorder (`AstryxAudioRecorder`): `'current'` has a microphone whose permission is
   * `undetermined` (a request grants) until `scriptMicrophonePermission` says otherwise; a start records into
   * `file:///fake-cache/recording-<id>.m4a` (one at a time: `busy`), its time moving only as `emitRecordingLevels` /
   * `emitRecordingState` say; `stop` answers the file, `cancel` deletes it (`audioRecordings()` says what it saw).
   */
  readonly audioRecorder?: ModuleShape<AudioRecorderModuleSpec>;
  /**
   * The photos package's module (`AstryxPhotoLibrary`): `'current'` serves the library `scriptPhotoLibrary({access,
   * assets})` scripted (default: `full` access, no assets) newest first, pages by an opaque cursor, and exports each known
   * asset to a deterministic AstryxFiles name (an unknown id fails `missing`); an export is in flight until the next
   * macrotask, so a test aborts its signal right after `exportAssets()` (`photoExports()` says what it saw;
   * `emitPhotoLibraryChange` fires the change event).
   */
  readonly photoLibrary?: ModuleShape<PhotoLibrarySpec>;
  /** Core's vector report: `'current'` reads every wire version this JavaScript writes (`AstryxVectorInfo.version()`). */
  readonly vectorInfo?: ModuleShape<VectorInfoSpec>;
  /** Core's icon cache: `'current'` prefetches every URI (`ok`, all loaded, none failed) and reports an empty cache. */
  readonly icons?: ModuleShape<IconsSpec>;
  /** Core's image view cache: `'current'` prefetches every URI (`ok`, all loaded) and clears at once. */
  readonly images?: ModuleShape<ImagesSpec>;
  /**
   * Core's safe-area module: `'current'` reports `initialWindowMetrics` of an iPhone with a Dynamic Island in portrait
   * (`MOCK_WINDOW_METRICS`: insets 62 / 0 / 34 / 0 in a 402 x 874 window) until `scriptWindowMetrics(metrics | null)`
   * changes them (live, as the native side after a rotation). `SafeAreaProvider` starts from it; `views: {SafeAreaProvider: true, SafeAreaView: true}` renders the
   * native hosts (their `onInsetsChange` can then be fired on the host element).
   */
  readonly safeArea?: ModuleShape<SafeAreaSpec>;
  /**
   * Core's accessibility settings module: `'current'` reports every setting off (its `initialSettings` and `getSettings`)
   * until `scriptAccessibilitySettings({...})` changes some, which also delivers `onSettingsChange` (once per real change).
   * Without this key the module is absent and `useAccessibilitySettings()` follows React Native's AccessibilityInfo.
   */
  readonly accessibilitySettings?: ModuleShape<AccessibilitySettingsSpec>;
  /**
   * Core's crash reports module (iOS): `'current'` is enabled (as if the app declared `AstryxCrashReports`) and holds the
   * reports `scriptCrashReports([...])` gives it, oldest first; `clear` removes them. Without this key the module is absent.
   */
  readonly crashReports?: ModuleShape<CrashReportsSpec>;
  /**
   * Core's daily metrics module (iOS's MetricKit day): `'current'` has no payload yet (`latest()` answers `metrics: null`)
   * until `scriptDailyMetrics(metrics)` gives it one. Without this key the module is absent (`no-module`; `os` where
   * `Platform.OS` is `android`).
   */
  readonly dailyMetrics?: ModuleShape<DailyMetricsSpec>;
  /**
   * Core's appearance override module: `'current'` keeps the choice in memory — nothing saved ('system') until
   * `setOverride` or `scriptAppearanceOverride(value)` (a choice saved by an earlier launch, read at module start).
   * Without this key the module is absent (`getOverride()` reads 'system', `setOverride` answers `no-module`).
   */
  readonly appearance?: ModuleShape<AppearanceSpec>;
  /**
   * Core's screen-capture block (Android): `'current'` counts holds in memory (`screenCaptureHolds()` reads the count;
   * `isSupported` true). Without this key the module is absent (`supports('preventCapture')` false, releases that do
   * nothing). The wrapper is Android-only, so a test sets `Platform.OS` to `android` to exercise it.
   */
  readonly screenCapture?: ModuleShape<ScreenCaptureSpec>;
  /**
   * Core's image markup flow (iOS): `'current'` shows no UI and saves at once — a `file://` URL answers a new
   * `markup-<n>.png|jpg` (the source's extension decides PNG or JPEG) of 1024 × 768 unless `scriptImageMarkup(next)`
   * set the next answer (a size, `{status: 'cancelled'}`, or `{status: 'error', reason}`); any other URL answers
   * `invalid-option`. `imageMarkupRequests()` lists the URLs asked. Without this key the module is absent
   * (`supports('markup')` false, `markupImage` answers `no-module`). The wrapper is iOS-only (Jest's default `Platform.OS`).
   */
  readonly imageMarkup?: ModuleShape<ImageMarkupSpec>;
  /**
   * Native views by exported component name (`PdfView`, `CameraView`, `NativeWebView`, `NativeVideoView`, `NativeButton`, `SymbolView`,
   * `GlassContainerView`, …):
   * registered or not. The registry name (`AstryxPdfView`) is still accepted for one release; removed in 0.8.0.
   */
  readonly views?: Readonly<Record<string, boolean>>;
  /**
   * What `AstryxPlatform.capability(name)` answers: `null` is "the package is not installed" (the library then draws
   * its own version or reports the capability unavailable); an object stands in for the package's exports.
   */
  readonly capabilities?: Readonly<
    Partial<Record<AstryxCapabilityName, object | null>>
  >;
  /**
   * @deprecated Use the module keys above (`haptics`, `clipboard`, `datePicker`, `authSession`, `webViewInfo`) and
   * `views`; a handle laid over the binary's by its internal key. Removed in 0.8.0.
   */
  readonly native?: Partial<PlatformNative>;
}

export interface PlatformMock {
  /** Puts every module and view back to the real binary's (in Jest: absent). */
  restore(): void;
}

type Subscription = {remove(): void};
/** The module keys of `PlatformMocks`. */
export type ModuleKey = Exclude<
  keyof PlatformMocks,
  'views' | 'capabilities' | 'linked' | 'native' | 'contractFeatures'
>;

export type {LinkableCapabilityName} from '../capabilityLink';
/** Every capability a binary can link, sorted as the constant is (`camera,controls,media,microphone,pdf,photos,preview,web`). */
export const LINKABLE_CAPABILITIES: readonly LinkableCapabilityName[] = [
  'camera',
  'controls',
  'media',
  'microphone',
  'pdf',
  'photos',
  'preview',
  'web',
];

/** Each mock key's spec in src/specs/first-release.json (the `'old'` fake's version and methods come from there). */
const SPEC_OF: Readonly<Record<ModuleKey, keyof typeof firstRelease>> = {
  storage: 'NativeAstryxStorage',
  secureStorage: 'NativeAstryxSecureStorage',
  files: 'NativeAstryxFiles',
  network: 'NativeAstryxNetwork',
  clientIdentity: 'NativeAstryxClientIdentity',
  crypto: 'NativeAstryxCrypto',
  filePicker: 'NativeAstryxFilePicker',
  barcode: 'NativeAstryxBarcode',
  actionSheet: 'NativeAstryxActionSheet',
  haptics: 'NativeAstryxHaptics',
  clipboard: 'NativeAstryxClipboard',
  permissions: 'NativeAstryxPermissions',
  audio: 'NativeAstryxAudio',
  datePicker: 'NativeAstryxDatePicker',
  authSession: 'NativeAstryxAuthSession',
  webViewInfo: 'NativeAstryxWebViewInfo',
  platformInfo: 'NativeAstryxPlatformInfo',
  webSessions: 'NativeAstryxWebSessions',
  webData: 'NativeAstryxWebData',
  webBundles: 'NativeAstryxWebBundles',
  pageSnapshots: 'NativeAstryxPageSnapshots',
  pdfModule: 'NativeAstryxPdfModule',
  audioRecorder: 'NativeAstryxAudioRecorder',
  photoLibrary: 'NativeAstryxPhotoLibrary',
  vectorInfo: 'NativeAstryxVectorInfo',
  icons: 'NativeAstryxIcons',
  images: 'NativeAstryxImages',
  safeArea: 'NativeAstryxSafeArea',
  accessibilitySettings: 'NativeAstryxAccessibilitySettings',
  crashReports: 'NativeAstryxCrashReports',
  dailyMetrics: 'NativeAstryxDailyMetrics',
  appearance: 'NativeAstryxAppearance',
  screenCapture: 'NativeAstryxScreenCapture',
  imageMarkup: 'NativeAstryxImageMarkup',
};

/**
 * The version each `'current'` fake reports: the latest in its spec's `Version history` header line, 1 for every
 * module (contract revisions stay at 1; testing.test.ts reads the specs and fails when one disagrees with this table).
 */
/**
 * The named contract features the `'current'` platform info fake lists (`<Contract>.<feature>`, its `contractFeatures`
 * constant): every feature platform/contracts/features.json declares, as a binary of this package reports them.
 */
const CURRENT_CONTRACT_FEATURES: readonly string[] = Object.entries(
  (
    contractFeatureRecord as {
      contracts: Record<string, {features?: Record<string, unknown>}>;
    }
  ).contracts,
)
  .flatMap(([id, entry]) =>
    Object.keys(entry.features ?? {}).map(
      feature => `${id.split(':')[1]}.${feature}`,
    ),
  )
  .sort();

export const CURRENT_MODULE_VERSIONS: Readonly<Record<ModuleKey, number>> = {
  storage: 1,
  secureStorage: 1,
  files: 1,
  network: 1,
  clientIdentity: 1,
  crypto: 1,
  filePicker: 1,
  barcode: 1,
  actionSheet: 1,
  haptics: 1,
  clipboard: 1,
  permissions: 1,
  audio: 1,
  datePicker: 1,
  authSession: 1,
  webViewInfo: 1,
  platformInfo: 1,
  webSessions: 1,
  webData: 1,
  webBundles: 1,
  pageSnapshots: 1,
  pdfModule: 1,
  audioRecorder: 1,
  photoLibrary: 1,
  vectorInfo: 1,
  icons: 1,
  images: 1,
  safeArea: 1,
  accessibilitySettings: 1,
  crashReports: 1,
  dailyMetrics: 1,
  appearance: 1,
  screenCapture: 1,
  imageMarkup: 1,
};

/**
 * Each exported component name's native registry name (`views: {PdfView: true}`). `DatePickerView` is the view behind
 * the controls package's `datePickerView()` / `isDatePickerViewAvailable()` (the library's date sheet hosts it).
 */
const VIEW_NAMES: Readonly<Record<string, string>> = {
  CameraView: CAMERA_VIEW_COMPONENT_NAME,
  PdfView: PDF_VIEW_COMPONENT_NAME,
  PhotoThumbnail: PHOTO_THUMBNAIL_VIEW_COMPONENT_NAME,
  NativeWebView: NATIVE_WEB_VIEW_NAME,
  NativeVideoView: NATIVE_VIDEO_VIEW_NAME,
  // The pre-rename keys (removed in 0.8.0).
  WebView: NATIVE_WEB_VIEW_NAME,
  VideoView: NATIVE_VIDEO_VIEW_NAME,
  PreviewHostView: PREVIEW_HOST_COMPONENT_NAME,
  NativeButton: NATIVE_BUTTON_NAME,
  NativeSlider: NATIVE_SLIDER_NAME,
  NativePasteControl: NATIVE_PASTE_CONTROL_NAME,
  NativeSegmentedControl: NATIVE_SEGMENTED_CONTROL_NAME,
  NativeTextField: NATIVE_TEXT_FIELD_NAME,
  DatePickerView: DATE_PICKER_VIEW_NAME,
  SwipeRowView: NATIVE_SWIPE_ROW_NAME,
  DragSnapView: NATIVE_DRAG_SNAP_NAME,
  ZoomPagerView: NATIVE_ZOOM_PAGER_NAME,
  PanZoomView: NATIVE_PAN_ZOOM_VIEW_NAME,
  PinchScaleView: NATIVE_PINCH_SCALE_VIEW_NAME,
  SymbolView: SYMBOL_VIEW_NAME,
  MaterialView: MATERIAL_VIEW_NAME,
  GlassContainerView: GLASS_CONTAINER_VIEW_NAME,
  NativeIconView: ICON_VIEW_NAME,
  NativeImageView: IMAGE_VIEW_NAME,
  NativeScrollEdgeView: SCROLL_EDGE_VIEW_NAME,
  NativeGlassView: GLASS_VIEW_NAME,
  SystemMenuView: SYSTEM_MENU_COMPONENT_NAME,
  PresentationHostView: NATIVE_PRESENTATION_COMPONENT_NAME,
  GestureOwnerView: GESTURE_OWNER_VIEW_NAME,
  GestureRootView: GESTURE_ROOT_VIEW_NAME,
  TouchShieldView: TOUCH_SHIELD_NAME,
  NativeDragItemView: DRAG_ITEM_COMPONENT_NAME,
  NativeDropZoneView: DROP_ZONE_COMPONENT_NAME,
  NativeSelectableTextView: SELECTABLE_TEXT_COMPONENT_NAME,
  NativeVectorView: VECTOR_VIEW_NAME,
  SafeAreaProvider: SAFE_AREA_PROVIDER_NAME,
  SafeAreaView: SAFE_AREA_VIEW_NAME,
  KeyboardDockView: KEYBOARD_DOCK_NAME,
};

/** The native registry name for an exported component name (a registry name passes through: accepted one release). */
export function nativeViewName(component: string): string {
  return VIEW_NAMES[component] ?? component;
}

const networkListeners = new Set<(change: NetworkChange) => void>();
const audioListeners = new Set<(event: AudioStateEvent) => void>();
/** The audio fake's `onTracks` listeners (feature `tracks`) and the calls its track and bitrate methods took. */
type FakeTrack = {
  trackId: string;
  label: string;
  language: string;
  selected: boolean;
};
const audioTrackListeners = new Set<
  (event: {playerId: string; text: FakeTrack[]; audio: FakeTrack[]}) => void
>();
const audioTrackCalls: Array<Record<string, unknown>> = [];
/** The audio fake's `onLevels` listeners (version 4). */
const audioLevelsListeners = new Set<
  (event: {requestId: string; levels: number[]; fraction: number}) => void
>();
/** The audio fake's scripted levels by source URI (`scriptAudioLevels`); an unscripted local source reads as silence. */
const audioLevelScripts = new Map<
  string,
  {levels?: readonly number[]; sampleRate?: number; reason?: string}
>();
/** The audio fake's reads in flight by request id: `cancelLevels` settles them `cancelled`. */
const audioLevelReads = new Map<string, () => void>();
/** The audio fake's staged bytes by request id (version 5's `appendLevelsBytes`), in slices as they arrived. */
const audioLevelBytes = new Map<string, Uint8Array[]>();
/** The bytes the audio fake's last bytes read received, joined (`lastAudioLevelsBytes`). */
let audioLastLevelBytes: Uint8Array | null = null;
const downloadListeners = new Set<(event: DownloadProgressEvent) => void>();
/** The current files fake's downloads in flight, by the wrapper's `downloadId` (Files 3). */
const downloadsInFlight = new Map<
  string,
  {
    url: string;
    name: string;
    reportsProgress: boolean;
    finish: (result: FakeDownloadResult) => void;
  }
>();
const DEFAULT_NETWORK: NetworkChange = {
  connected: true,
  type: 'wifi',
  expensive: false,
  constrained: false,
};
let networkState: NetworkChange = DEFAULT_NETWORK;
type MockCookie = {
  name: string;
  value: string;
  domain: string;
  path: string;
  secure: boolean;
  httpOnly: boolean;
  sameSite: string;
  expires: number;
};
/** The `'current'` network fake's jar (version 4 rows; `getCookies` lists their names). */
let mockCookies: MockCookie[] = [];
let clipboardText = '';
let played: HapticKind[] = [];
let signInCallback: string | null = null;
type ScriptedPermission = {
  state: PermissionStatus;
  answer: PermissionStatus;
  hasHardware: boolean;
};
const permissionScript = new Map<string, ScriptedPermission>();
const DEFAULT_PERMISSION: ScriptedPermission = {
  state: 'undetermined',
  answer: 'granted',
  hasHardware: true,
};

/**
 * The cookie names the `'current'` network fake's jar holds (what `AstryxCookies.get` lists; `clear` empties it): each an
 * httpOnly session cookie at path `/` (so its value is never listed). `AstryxCookies.set` adds to the same jar.
 */
export function setMockCookieNames(names: readonly string[]): void {
  mockCookies = names.map(name => ({
    name,
    value: '',
    domain: '',
    path: '/',
    secure: false,
    httpOnly: true,
    sameSite: 'lax',
    expires: -1,
  }));
}

/**
 * Scripts one permission on the `'current'` permissions fake: its `state` now, the `answer` a prompt gives (default
 * `granted`; `request` prompts only from `undetermined`, or `denied`), and `hasHardware` (default true).
 */
export function scriptPermission(
  name: PermissionName,
  script: Partial<ScriptedPermission>,
): void {
  permissionScript.set(name, {
    ...(permissionScript.get(name) ?? DEFAULT_PERMISSION),
    ...script,
  });
}

/** The kinds the `'current'` haptics fake played, in order (empty after `restore()`). */
export function playedHaptics(): readonly HapticKind[] {
  return [...played];
}

/**
 * Scripts the `'current'` sign-in fake: every `AstryxAuthSession.signIn` from now on resolves `ok` with `url` as the
 * callback, until `scriptSignIn(null)` (back to `cancelled`) or `restore()`.
 */
export function scriptSignIn(url: string | null): void {
  signInCallback = url;
}

function emitter<E>(listeners: Set<(event: E) => void>) {
  return (listener: (event: E) => void): Subscription => {
    listeners.add(listener);
    return {remove: () => listeners.delete(listener)};
  };
}

/** The public network state's fields (`AstryxNetwork.getState`, `useNetworkState`), as `emitNetworkState` takes them. */
export interface NetworkStateInput {
  readonly isConnected?: boolean;
  readonly type?: NetworkType;
  /** Metered (cellular, a hotspot; Android without NOT_METERED). */
  readonly isMetered?: boolean;
  /** iOS Low Data Mode; Android Data Saver restricting the app. */
  readonly isConstrained?: boolean;
}

/** Delivers a network change (public field names) to every `AstryxNetwork.subscribe` listener; `getState` answers it. */
export function emitNetworkState(state: NetworkStateInput): void {
  networkState = {
    connected: state.isConnected ?? networkState.connected,
    type: state.type ?? networkState.type,
    expensive: state.isMetered ?? networkState.expensive,
    constrained: state.isConstrained ?? networkState.constrained,
  };
  networkListeners.forEach(listener => listener(networkState));
}

/** @deprecated Use `emitNetworkState({isConnected, type, isMetered, isConstrained})` (the public shape). Removed in 0.8.0. */
export function emitNetworkChange(change: Partial<NetworkChange>): void {
  networkState = {...networkState, ...change};
  networkListeners.forEach(listener => listener(networkState));
}

/** Delivers a media state (the public `MediaState` shape) to the player `AstryxAudio.open` returned (or its id). */
export function emitMediaState(
  player: string | {readonly id: string},
  state: Partial<MediaState>,
): void {
  const playerId = typeof player === 'string' ? player : player.id;
  const event: AudioStateEvent = {
    playerId,
    status: state.status ?? 'playing',
    position: state.position ?? 0,
    duration: state.duration ?? 0,
    buffered: state.buffered ?? 0,
    rate: state.rate ?? 1,
    reason: state.reason ?? '',
    message: state.message ?? '',
    volume: state.volume ?? 1,
    isMuted: state.isMuted ?? false,
    isLooping: state.isLooping ?? false,
  };
  audioListeners.forEach(listener => listener(event));
}

/**
 * Scripts what the current audio fake's `levels` answers for `uri` (AstryxAudio version 4): `levels` (each 0–1) at
 * `sampleRate` (default 48000), or a failure `reason` (`bad-source`, `no-audio`, `decode`, `error`). A read that asks
 * for progress gets them in chunks of two through `onLevels`. Unscripted sources answer one silent level.
 */
export function scriptAudioLevels(
  uri: string,
  script: {
    readonly levels?: readonly number[];
    readonly sampleRate?: number;
    readonly reason?: string;
  },
): void {
  audioLevelScripts.set(uri, script);
}

/** The `scriptAudioLevels` key every in-memory `levels({bytes})` read answers from (AstryxAudio version 5). */
export const AUDIO_LEVELS_BYTES_SOURCE = 'bytes:';

/** The bytes the current audio fake's last `levels({bytes})` read received, joined; null before one. */
export function lastAudioLevelsBytes(): Uint8Array | null {
  return audioLastLevelBytes;
}

/** How many reads the current audio fake holds staged bytes for (an aborted or failed read leaves none). */
export function stagedAudioLevelsBytes(): number {
  return audioLevelBytes.size;
}

/** Delivers a player's caption and audio tracks through the audio fake's `onTracks` (feature `tracks`). */
export function emitMediaTracks(
  player: string | {readonly id: string},
  tracks: {
    readonly text?: readonly FakeTrack[];
    readonly audio?: readonly FakeTrack[];
  },
): void {
  const playerId = typeof player === 'string' ? player : player.id;
  audioTrackListeners.forEach(listener =>
    listener({
      playerId,
      text: [...(tracks.text ?? [])],
      audio: [...(tracks.audio ?? [])],
    }),
  );
}

/** The requests the audio fake's `selectTrack` and `setMaxBitrate` took, in order (each with its method's name). */
export function audioTrackRequests(): ReadonlyArray<Record<string, unknown>> {
  return audioTrackCalls;
}

/** @deprecated Use `emitMediaState(player, state)` (the public shape). Removed in 0.8.0. */
export function emitAudioState(
  playerId: string,
  state: Partial<Omit<AudioStateEvent, 'playerId'>>,
): void {
  const event: AudioStateEvent = {
    playerId,
    status: 'playing',
    position: 0,
    duration: 0,
    buffered: 0,
    rate: 1,
    reason: '',
    message: '',
    ...state,
  };
  audioListeners.forEach(listener => listener(event));
}

/**
 * Delivers a permission change (the person changed it in Settings) to every `AstryxPermissions.subscribe` listener and
 * the hooks, and makes it what the `'current'` permissions fake answers next.
 */
export function emitPermissionChange(
  name: PermissionName,
  state: PermissionStatus,
): void {
  scriptPermission(name, {state});
  emitPermissionChangeForTesting(name, state);
}

/** One download the `'current'` files fake has in flight (Files 3): the wrapper's id, the URL and the cache name it will land on. */
export interface PendingDownload {
  readonly downloadId: string;
  readonly url: string;
  readonly name: string;
}

/** The `'current'` files fake's downloads in flight, oldest first: a test reads the `downloadId` the wrapper chose. */
export function pendingDownloads(): readonly PendingDownload[] {
  return [...downloadsInFlight.entries()].map(([downloadId, entry]) => ({
    downloadId,
    url: entry.url,
    name: entry.name,
  }));
}

/**
 * Delivers a progress event for a download the `'current'` files fake has in flight (Files 3): `onProgress` of the
 * matching `AstryxFiles.download(url, {onProgress})` call fires with `{receivedBytes, totalBytes}` (`totalBytes: null`
 * is "the server did not say"; the wire carries -1). `target` is the wrapper's `downloadId` (see `pendingDownloads()`)
 * or the download's URL; omitted, every download in flight that asked for progress receives it. Delivered
 * synchronously, so a test emits right after calling `download()` and before awaiting it.
 */
export function emitDownloadProgress(
  progress: {receivedBytes: number; totalBytes: number | null},
  target?: string,
): void {
  for (const [downloadId, entry] of downloadsInFlight) {
    if (target !== undefined && target !== downloadId && target !== entry.url)
      continue;
    if (!entry.reportsProgress) continue;
    const event: DownloadProgressEvent = {
      downloadId,
      receivedBytes: progress.receivedBytes,
      totalBytes: progress.totalBytes ?? -1,
    };
    downloadListeners.forEach(listener => listener(event));
  }
}

const WRITE_OK = {status: 'ok', reason: '', message: ''};
const version = (key: ModuleKey) => ({version: CURRENT_MODULE_VERSIONS[key]});
/** The files fake's `downloadToCache` result (the spec's `DownloadResult`). */
type FakeDownloadResult = Awaited<
  ReturnType<NonNullable<FilesSpec['downloadToCache']>>
>;

function storeFake(): StorageSpec {
  const values = new Map<string, string>();
  const fake: Partial<StorageSpec> = {
    getConstants: () => version('storage'),
    getItem: async ({key}) =>
      values.has(key)
        ? {status: 'found', value: values.get(key)!, reason: '', message: ''}
        : {status: 'missing', value: '', reason: '', message: ''},
    setItem: async ({key, value}) => {
      if (key === '')
        return {status: 'error', reason: 'invalid-key', message: 'empty key'};
      values.set(key, value);
      return WRITE_OK;
    },
    removeItem: async ({key}) => {
      values.delete(key);
      return WRITE_OK;
    },
    getAllKeys: async request => ({
      status: 'ok',
      keys: [...values.keys()].filter(
        key => !request.prefix || key.startsWith(request.prefix),
      ),
      reason: '',
      message: '',
    }),
    clear: async request => {
      [...values.keys()]
        .filter(key => !request.prefix || key.startsWith(request.prefix))
        .forEach(key => values.delete(key));
      return WRITE_OK;
    },
    getInfo: async () => ({
      status: 'ok',
      namespace: 'app',
      keyCount: values.size,
      usedBytes: [...values.values()].reduce(
        (sum, value) => sum + value.length,
        0,
      ),
      availableBytes: 1024 * 1024 * 1024,
      reason: '',
      message: '',
    }),
    clearProjectData: async ({bundleUrl}) => ({
      status: 'ok',
      namespace: `preview-${bundleUrl.length.toString(16).padStart(16, '0')}`,
      isWebDataCleared: true,
      reason: '',
      message: '',
    }),
  };
  return fake as StorageSpec;
}

function secureFake(): SecureStorageSpec {
  const values = new Map<string, string>();
  const fake: Partial<SecureStorageSpec> = {
    getConstants: () => version('secureStorage'),
    getItem: async ({key}) =>
      values.has(key)
        ? {status: 'found', value: values.get(key)!, reason: '', message: ''}
        : {status: 'missing', value: '', reason: '', message: ''},
    setItem: async ({key, value}) => {
      if (key === '')
        return {status: 'error', reason: 'invalid-key', message: 'empty key'};
      values.set(key, value);
      return WRITE_OK;
    },
    removeItem: async ({key}) => {
      values.delete(key);
      return WRITE_OK;
    },
    getAllKeys: async request => ({
      status: 'ok',
      keys: [...values.keys()].filter(
        key => !request.prefix || key.startsWith(request.prefix),
      ),
      reason: '',
      message: '',
    }),
    clear: async request => {
      [...values.keys()]
        .filter(key => !request.prefix || key.startsWith(request.prefix))
        .forEach(key => values.delete(key));
      return WRITE_OK;
    },
  };
  return fake as SecureStorageSpec;
}

function filesFake(): FilesSpec {
  const entries = new Map<string, {data: string; usedAt: number}>();
  const uri = (name: string) => `file:///mock/Caches/AstryxFiles/app/${name}`;
  const ok = <T extends object>(extra: T) => ({
    status: 'ok',
    reason: '',
    message: '',
    ...extra,
  });
  const listing = () =>
    [...entries.entries()].sort((a, b) => b[1].usedAt - a[1].usedAt);
  const fake: Partial<FilesSpec> = {
    getConstants: () => version('files'),
    writeCache: async ({name, data}) => {
      if (name === '' || name.startsWith('.') || name.includes('/'))
        return {
          status: 'error',
          uri: '',
          size: 0,
          reason: 'invalid-name',
          message: 'one path component',
        };
      entries.set(name, {data, usedAt: Date.now()});
      return ok({uri: uri(name), size: data.length});
    },
    readCache: async ({name}) => {
      const entry = entries.get(name);
      if (!entry)
        return {status: 'missing', data: '', uri: '', reason: '', message: ''};
      entry.usedAt = Date.now();
      return {
        status: 'found',
        data: entry.data,
        uri: uri(name),
        reason: '',
        message: '',
      };
    },
    removeCache: async ({name}) => {
      entries.delete(name);
      return ok({uri: '', size: 0});
    },
    // Files 4: the fake bundle ships nothing of its own; a file it keeps in its cache reads back (the project's own-cache
    // route), utf8 or base64; any other URI is refused, as a device refuses a path outside the bundle.
    readBundledAsset: async ({uri: asset, encoding}) => {
      const fail = (reason: string) => ({
        status: 'error',
        data: '',
        size: 0,
        reason,
        message: `The fake answered ${reason}`,
      });
      if (
        encoding !== undefined &&
        encoding !== 'utf8' &&
        encoding !== 'base64'
      )
        return fail('invalid-option');
      const prefix = uri('');
      if (!asset.startsWith(prefix)) return fail('not-allowed');
      const entry = entries.get(asset.slice(prefix.length));
      if (!entry) return fail('missing-file');
      const data = encoding === 'base64' ? utf8Base64(entry.data) : entry.data;
      return ok({data, size: entry.data.length});
    },
    // The fake models iOS (its platform info says so): a share completes. Script `exportFile` without `isCompleted` for Android's "cannot say".
    exportFile: async ({uri: source, mode}) =>
      mode === 'share'
        ? {
            status: 'shared',
            uri: '',
            isCompleted: true,
            reason: '',
            message: '',
          }
        : {
            status: 'saved',
            uri: source.replace('/Caches/', '/Documents/'),
            reason: '',
            message: '',
          },
    downloadToCache: request => {
      const {url, name} = request;
      // A stable name per URL, as the device hashes the URL (not SHA-256; a fake needs only determinism).
      const file =
        name ||
        Array.from(url)
          .reduce(
            (hash: number, char: string) =>
              (hash * 31 + char.charCodeAt(0)) % 0xffffffff,
            7,
          )
          .toString(16)
          .padStart(16, '0');
      const failed = (reason: string, message: string): FakeDownloadResult => ({
        status: 'error',
        uri: '',
        name: file,
        size: 0,
        mimeType: '',
        httpStatus: 0,
        reason,
        message,
      });
      // Files 3 options are validated as the natives validate them (`invalid-option`), never quietly ignored.
      if (
        request.redirect !== undefined &&
        !['follow', 'same-origin', 'error'].includes(request.redirect)
      )
        return Promise.resolve(
          failed('invalid-option', `redirect: ${request.redirect}`),
        );
      if (
        request.credentials !== undefined &&
        !['omit', 'include'].includes(request.credentials)
      )
        return Promise.resolve(
          failed('invalid-option', `credentials: ${request.credentials}`),
        );
      if (request.timeoutMs !== undefined && !(request.timeoutMs > 0))
        return Promise.resolve(
          failed('invalid-option', `timeoutMs: ${request.timeoutMs}`),
        );
      if (!/^https?:\/\//i.test(url))
        return Promise.resolve(failed('invalid-url', 'An http(s) URL'));
      // The download is in flight until the next macrotask: a test emits progress (`emitDownloadProgress`) or aborts its
      // signal (the wrapper calls `cancelDownload`) right after `download()` and before awaiting it; the fake's own
      // Files 2 revision (`'old'`) has no `downloadToCache` at all.
      const downloadId = request.downloadId ?? `fake-${file}`;
      return new Promise<FakeDownloadResult>(resolve => {
        const finish = (result: FakeDownloadResult) => {
          if (!downloadsInFlight.delete(downloadId)) return;
          resolve(result);
        };
        downloadsInFlight.set(downloadId, {
          url,
          name: file,
          reportsProgress: request.reportsProgress === true,
          finish,
        });
        setTimeout(() => {
          if (!downloadsInFlight.has(downloadId)) return;
          entries.set(file, {data: '', usedAt: Date.now()});
          finish(
            ok({
              uri: uri(file),
              name: file,
              size: 0,
              mimeType: 'application/octet-stream',
              httpStatus: 200,
            }),
          );
        }, 0);
      });
    },
    cancelDownload: async ({downloadId}) => {
      const running = downloadsInFlight.get(downloadId);
      if (running === undefined)
        return {
          status: 'error',
          reason: 'not-found',
          message: `No download ${downloadId}`,
        };
      running.finish({
        status: 'error',
        uri: '',
        name: running.name,
        size: 0,
        mimeType: '',
        httpStatus: 0,
        reason: 'cancelled',
        message: 'Cancelled',
      });
      return WRITE_OK;
    },
    onDownloadProgress: emitter(
      downloadListeners,
    ) as unknown as FilesSpec['onDownloadProgress'],
    listCache: async request => {
      const list = listing().filter(
        ([name]) => !request.prefix || name.startsWith(request.prefix),
      );
      return ok({
        directory: uri(''),
        entries: list.map(([name, entry]) => ({
          name,
          uri: uri(name),
          size: entry.data.length,
          usedAt: entry.usedAt,
        })),
        totalBytes: list.reduce((sum, [, entry]) => sum + entry.data.length, 0),
      });
    },
    trimCache: async request => {
      let removedCount = 0;
      let removedBytes = 0;
      const now = Date.now();
      for (const [name, entry] of listing().reverse()) {
        const total = [...entries.values()].reduce(
          (sum, item) => sum + item.data.length,
          0,
        );
        const tooBig =
          request.maxBytes !== undefined &&
          request.maxBytes >= 0 &&
          total > request.maxBytes;
        const tooOld =
          request.maxAgeMs !== undefined &&
          request.maxAgeMs >= 0 &&
          now - entry.usedAt > request.maxAgeMs;
        if (!tooBig && !tooOld) continue;
        entries.delete(name);
        removedCount += 1;
        removedBytes += entry.data.length;
      }
      return ok({
        removedCount,
        removedBytes,
        remainingBytes: [...entries.values()].reduce(
          (sum, item) => sum + item.data.length,
          0,
        ),
      });
    },
    clearCache: async request => {
      const removed = listing().filter(
        ([name]) => !request.prefix || name.startsWith(request.prefix),
      );
      removed.forEach(([name]) => entries.delete(name));
      return ok({
        removedCount: removed.length,
        removedBytes: removed.reduce(
          (sum, [, entry]) => sum + entry.data.length,
          0,
        ),
        remainingBytes: [...entries.values()].reduce(
          (sum, item) => sum + item.data.length,
          0,
        ),
      });
    },
  };
  return fake as FilesSpec;
}

/** A scripted answer for the `'current'` network fake's `fetchUntrusted` (`scriptUntrustedFetch`). */
export interface ScriptedUntrustedResponse {
  readonly status: number;
  readonly statusText?: string;
  readonly headers?: Readonly<Record<string, string>>;
  /** The body, base64 (what the device sends over the bridge). */
  readonly bodyBase64?: string;
}

const untrustedFetchScript = new Map<string, ScriptedUntrustedResponse>();
const untrustedFetchCalls: {
  url: string;
  method: string;
  headers: Record<string, string>;
}[] = [];

/** Scripts what the `'current'` network fake answers `fetchUntrusted` for `url` (exact match); unscripted URLs fail `network`. Restored by `restore()`. */
export function scriptUntrustedFetch(
  url: string,
  response: ScriptedUntrustedResponse,
): void {
  untrustedFetchScript.set(url, response);
}

/** Every `fetchUntrusted` request the fake received (URL, method, the sanitized headers), in order. */
export function untrustedFetches(): ReadonlyArray<{
  url: string;
  method: string;
  headers: Record<string, string>;
}> {
  return untrustedFetchCalls.slice();
}

function networkFake(): NetworkSpec {
  const fake: Partial<NetworkSpec> = {
    getConstants: () => version('network'),
    getState: async () => ({
      status: 'ok',
      ...networkState,
      reason: '',
      message: '',
    }),
    onNetworkChange: emitter(
      networkListeners,
    ) as unknown as NetworkSpec['onNetworkChange'],
    getCookies: async () => ({
      status: 'ok',
      names: mockCookies.map(c => c.name),
      namespace: 'app',
      removed: 0,
      reason: '',
      message: '',
    }),
    clearCookies: async () => {
      const removed = mockCookies.length;
      mockCookies = [];
      return {
        status: 'ok',
        names: [],
        namespace: 'app',
        removed,
        reason: '',
        message: '',
      };
    },
    // Version 4: one jar for every URL (the fake does not match domains or paths); an httpOnly value stays in it.
    setCookie: async request => {
      mockCookies = mockCookies.filter(
        c =>
          !(
            c.name === request.name &&
            c.path === request.path &&
            c.domain === request.domain
          ),
      );
      if (request.expires < 0 || request.expires > Date.now()) {
        mockCookies.push({
          name: request.name,
          value: request.value,
          domain: request.domain,
          path: request.path,
          secure: request.secure,
          httpOnly: request.httpOnly,
          sameSite: request.sameSite,
          expires: request.expires,
        });
      }
      return {
        status: 'ok',
        removed: 0,
        namespace: 'app',
        reason: '',
        message: '',
      };
    },
    listCookies: async () => ({
      status: 'ok',
      cookies: mockCookies.map(c => ({...c, value: c.httpOnly ? '' : c.value})),
      namespace: 'app',
      reason: '',
      message: '',
    }),
    removeCookie: async ({name}) => {
      const before = mockCookies.length;
      mockCookies = mockCookies.filter(c => c.name !== name);
      return {
        status: 'ok',
        removed: before - mockCookies.length,
        namespace: 'app',
        reason: '',
        message: '',
      };
    },
    redirectModes: () => false,
    // Version 5: the identity-less request answers from the script (`scriptUntrustedFetch`), else a network error.
    fetchUntrusted: async request => {
      const scripted = untrustedFetchScript.get(request.url);
      untrustedFetchCalls.push({
        url: request.url,
        method: request.method ?? 'GET',
        headers: Object.fromEntries(
          (request.headers ?? []).map(h => [h.name, h.value]),
        ),
      });
      if (scripted === undefined)
        return {
          status: 'error',
          reason: 'network',
          message: 'no response scripted for this URL (scriptUntrustedFetch)',
          httpStatus: 0,
          statusText: '',
          headers: [],
          url: request.url,
          bodyBase64: '',
          bytes: 0,
        };
      const headers = Object.entries(scripted.headers ?? {}).map(
        ([name, value]) => ({name, value}),
      );
      const body = request.method === 'HEAD' ? '' : (scripted.bodyBase64 ?? '');
      return {
        status: 'ok',
        reason: '',
        message: '',
        httpStatus: scripted.status,
        statusText: scripted.statusText ?? '',
        headers,
        url: request.url,
        bodyBase64: body,
        bytes: Math.floor((body.replace(/=+$/, '').length * 3) / 4),
      };
    },
    // Version 3: a small stand-in for the bundled Public Suffix List — the last label is the public suffix, plus the few
    // two-label suffixes tests reach for; `listVersion` names the fake.
    getDomainInfo: async ({host}) => {
      const labels = host.toLowerCase().replace(/\.$/, '').split('.');
      if (host === '' || labels.some(label => label === ''))
        return {
          status: 'error',
          publicSuffix: '',
          registrableDomain: '',
          isPublicSuffix: false,
          listVersion: 'fake',
          reason: 'invalid-host',
          message: 'empty host or label',
        };
      const two = labels.slice(-2).join('.');
      const suffix = ['co.uk', 'com.au', 'co.jp', 'github.io'].includes(two)
        ? two
        : labels[labels.length - 1]!;
      const suffixLabels = suffix.split('.').length;
      const isPublicSuffix = labels.length <= suffixLabels;
      return {
        status: 'ok',
        publicSuffix: suffix,
        registrableDomain: isPublicSuffix
          ? ''
          : labels.slice(-(suffixLabels + 1)).join('.'),
        isPublicSuffix,
        listVersion: 'fake',
        reason: '',
        message: '',
      };
    },
  };
  return fake as NetworkSpec;
}

function identityFake(): ClientIdentitySpec {
  const labels = new Set<string>();
  const ok = <T extends object>(extra: T) => ({
    status: 'ok',
    reason: '',
    message: '',
    ...extra,
  });
  const fake: Partial<ClientIdentitySpec> = {
    // A device, as the current natives report it (version 4: `simulator` false; the Simulator and emulators say true).
    getConstants: () => ({...version('clientIdentity'), simulator: false}),
    createKey: async ({label}) => {
      // As the natives: a label in use is `exists` (remove it first); an empty label is `invalid-label`.
      if (label === '')
        return {
          status: 'error',
          label,
          publicKey: '',
          hardware: false,
          reason: 'invalid-label',
          message: 'empty label',
        };
      if (labels.has(label))
        return {
          status: 'error',
          label,
          publicKey: '',
          hardware: false,
          reason: 'exists',
          message: `${label} exists`,
        };
      labels.add(label);
      return ok({label, publicKey: 'MOCK-SPKI', hardware: false});
    },
    createCsr: async () =>
      ok({
        csr: '-----BEGIN CERTIFICATE REQUEST-----\nMOCK\n-----END CERTIFICATE REQUEST-----\n',
      }),
    sign: async () => ok({signature: 'MEUCIQ=='}),
    storeCertificate: async () => ok({}),
    getInfo: async ({label}) => {
      const info = {
        label,
        hasCertificate: false,
        hardware: false,
        subject: '',
        notBefore: -1,
        notAfter: -1,
        sha256: '',
        hosts: [] as string[],
      };
      return labels.has(label)
        ? ok({info})
        : {status: 'missing', info, reason: '', message: ''};
    },
    list: async () =>
      ok({
        identities: [...labels].map(label => ({
          label,
          hasCertificate: false,
          hardware: false,
          subject: '',
          notBefore: -1,
          notAfter: -1,
          sha256: '',
          hosts: [],
        })),
        namespace: 'app',
      }),
    bindToHosts: async () => ok({}),
    remove: async ({label}) => {
      labels.delete(label);
      return ok({});
    },
  };
  return fake as ClientIdentitySpec;
}

/** The current crypto fake's generator (a Park–Miller sequence; `restore()` reseeds), so a test's bytes and UUIDs repeat run to run. */
const CRYPTO_SEED = 20261110;
let cryptoState = CRYPTO_SEED;
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function base64Of(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const count = Math.min(3, bytes.length - i);
    const n =
      bytes[i]! * 65536 +
      (count > 1 ? bytes[i + 1]! * 256 : 0) +
      (count > 2 ? bytes[i + 2]! : 0);
    const digit = (unit: number) => B64[Math.floor(n / unit) % 64]!;
    out +=
      digit(262144) +
      digit(4096) +
      (count > 1 ? digit(64) : '=') +
      (count > 2 ? digit(1) : '=');
  }
  return out;
}

function cryptoFake(): CryptoSpec {
  return {
    getConstants: () => version('crypto'),
    randomBytes: ({byteLength}: {byteLength: number}) => {
      if (!Number.isInteger(byteLength) || byteLength < 0 || byteLength > 65536)
        return '';
      const bytes = new Uint8Array(byteLength);
      for (let i = 0; i < byteLength; i++) {
        cryptoState = (cryptoState * 48271) % 2147483647;
        bytes[i] = cryptoState % 256;
      }
      return base64Of(bytes);
    },
  } as unknown as CryptoSpec;
}

const FAKE_PICKER_SOURCES = ['photos', 'files'];

/**
 * The file-picker fakes' `pick`: a source the fake does not offer answers as every device and the engine do —
 * `unsupported-source` with a message — never a cancel; an offered one is cancelled (nothing is picked in a test unless
 * scripted).
 */
async function fakePick(options: {source?: string}) {
  const source = options?.source ?? '';
  if (!FAKE_PICKER_SOURCES.includes(source))
    return {
      status: 'unavailable',
      files: [],
      reason: 'unsupported-source',
      message: `No ${source} source in the test fake`,
    };
  return {status: 'cancelled', files: [], reason: '', message: ''};
}

function filePickerFake(): FilePickerSpec {
  return {
    getConstants: () => version('filePicker'),
    getSources: () => [...FAKE_PICKER_SOURCES],
    pick: fakePick,
  } as unknown as FilePickerSpec;
}

function barcodeFake(): BarcodeSpec {
  return {
    getConstants: () => version('barcode'),
    isSupported: () => true,
    // As the natives: an empty type list is refused before any decoding; otherwise nothing is found.
    decodeImage: async ({types}: {types: readonly string[]}) =>
      types.length === 0
        ? {
            status: 'error',
            codes: [],
            imageWidth: 0,
            imageHeight: 0,
            reason: 'no-types',
            message: 'An empty type list',
          }
        : {
            status: 'none',
            codes: [],
            imageWidth: 0,
            imageHeight: 0,
            reason: '',
            message: '',
          },
  } as unknown as BarcodeSpec;
}

function actionSheetFake(): ActionSheetSpec {
  return {
    getConstants: () => version('actionSheet'),
    isSupported: () => true,
    show: async () => -1,
    present: async () => ({index: -1, reason: 'cancelled', message: ''}),
  } as unknown as ActionSheetSpec;
}

function hapticsFake(): HapticsSpec {
  return {
    getConstants: () => version('haptics'),
    isSupported: () => true,
    play: (kind: string) => {
      played.push(kind as HapticKind);
    },
    prepare: () => undefined,
  } as unknown as HapticsSpec;
}

function clipboardFake(): ClipboardSpec {
  return {
    getConstants: () => version('clipboard'),
    isSupported: () => true,
    setString: (text: string) => {
      clipboardText = text;
    },
    getString: async () => clipboardText,
    write: async ({text}: {text: string}) => {
      clipboardText = text;
      return WRITE_OK;
    },
    // Version 3: classifies the in-memory string as iOS would (a real binary never reads it): a URL with a scheme and
    // host, a number, else (non-empty) a web search; every requested key is answered.
    detectPatterns: async (request: {
      webURL?: boolean;
      webSearch?: boolean;
      number?: boolean;
    }) => {
      const text = clipboardText.trim();
      const isURL = /^[a-z][a-z0-9+.-]*:\/\/[^\s/]+\S*$/i.test(text);
      const isNumber = /^[-+]?(\d+([.,]\d+)*|[.,]\d+)$/.test(text);
      return {
        ...WRITE_OK,
        ...(request?.webURL === true ? {webURL: isURL} : {}),
        ...(request?.webSearch === true
          ? {webSearch: text.length > 0 && !isURL}
          : {}),
        ...(request?.number === true ? {number: isNumber} : {}),
      };
    },
  } as unknown as ClipboardSpec;
}

function audioFake(): AudioSpec {
  const fake: Record<string, unknown> = {
    getConstants: () => version('audio'),
    isBackgroundAvailable: () => true,
    open: async () => ({ok: true, reason: '', message: ''}),
    play: () => undefined,
    pause: () => undefined,
    seek: () => undefined,
    setRate: () => undefined,
    // Version 3: the controls take the call; a test delivers the resulting state itself with `emitMediaState`.
    setVolume: () => undefined,
    setMuted: () => undefined,
    setLooping: () => undefined,
    close: () => undefined,
    onState: emitter(audioListeners),
    // Features `tracks` and `max-bitrate`: recorded (`audioTrackRequests`); a test delivers the tracks with `emitMediaTracks`.
    selectTrack: (request: Record<string, unknown>) =>
      audioTrackCalls.push({method: 'selectTrack', ...request}),
    setMaxBitrate: (request: Record<string, unknown>) =>
      audioTrackCalls.push({method: 'setMaxBitrate', ...request}),
    onTracks: emitter(audioTrackListeners),
    // Feature `cache`: recorded with the track calls; the cache reads as empty.
    preload: async (request: Record<string, unknown>) => {
      audioTrackCalls.push({method: 'preload', ...request});
      return {status: 'ok', reason: '', message: ''};
    },
    cacheInfo: async () => ({status: 'ok', reason: '', message: '', bytes: 0}),
    clearCache: async () => {
      audioTrackCalls.push({method: 'clearCache'});
      return {status: 'ok', reason: '', message: ''};
    },
    setCacheLimit: (request: Record<string, unknown>) =>
      audioTrackCalls.push({method: 'setCacheLimit', ...request}),
    // Version 4: scripted levels (`scriptAudioLevels`), chunked in twos through onLevels when the read asks for progress.
    // Version 5: staged slices (memory only, like the native sides), read by a request with `bytes: true` under the
    // script for `AUDIO_LEVELS_BYTES_SOURCE`; `cancelLevels` drops them.
    appendLevelsBytes: async ({
      requestId,
      base64,
    }: {
      requestId: string;
      base64: string;
    }) => {
      const slice = decodeBase64(base64);
      if (slice === null || audioLevelReads.has(requestId))
        return {
          status: 'error',
          reason: 'bad-source',
          message:
            slice === null ? 'Not base64' : 'That requestId is already reading',
        };
      audioLevelBytes.set(requestId, [
        ...(audioLevelBytes.get(requestId) ?? []),
        slice,
      ]);
      return {status: 'ok', reason: '', message: ''};
    },
    levels: async ({
      requestId,
      uri,
      progress,
      bytes,
    }: {
      requestId: string;
      uri: string;
      perSamples: number;
      progress: boolean;
      bytes?: boolean;
    }) => {
      if (bytes === true) {
        const slices = audioLevelBytes.get(requestId);
        audioLevelBytes.delete(requestId);
        if (slices === undefined)
          return {
            status: 'error',
            reason: 'bad-source',
            message: 'No bytes staged',
            levels: [],
            sampleRate: 0,
            count: 0,
          };
        const joined = new Uint8Array(
          slices.reduce((total, slice) => total + slice.length, 0),
        );
        let at = 0;
        for (const slice of slices) {
          joined.set(slice, at);
          at += slice.length;
        }
        audioLastLevelBytes = joined;
      }
      const script = audioLevelScripts.get(
        bytes === true ? AUDIO_LEVELS_BYTES_SOURCE : uri,
      ) ?? {levels: [0]};
      if (script.reason)
        return {
          status: 'error',
          reason: script.reason,
          message: '',
          levels: [],
          sampleRate: 0,
          count: 0,
        };
      const levels = [...(script.levels ?? [])];
      const count = levels.length;
      const sampleRate = script.sampleRate ?? 48000;
      let cancelled = false;
      audioLevelReads.set(requestId, () => {
        cancelled = true;
      });
      await Promise.resolve();
      if (progress) {
        while (levels.length > 2 && !cancelled) {
          const chunk = levels.splice(0, 2);
          audioLevelsListeners.forEach(listener =>
            listener({requestId, levels: chunk, fraction: -1}),
          );
          await Promise.resolve();
        }
      }
      audioLevelReads.delete(requestId);
      return cancelled
        ? {
            status: 'cancelled',
            reason: '',
            message: '',
            levels: [],
            sampleRate: 0,
            count: 0,
          }
        : {status: 'ok', reason: '', message: '', levels, sampleRate, count};
    },
    cancelLevels: ({requestId}: {requestId: string}) => {
      audioLevelBytes.delete(requestId);
      audioLevelReads.get(requestId)?.();
    },
    onLevels: emitter(audioLevelsListeners),
  };
  return fake as AudioSpec;
}

function permissionsFake(): PermissionsSpec {
  const answer = (name: string) => {
    if (name !== 'camera' && name !== 'microphone')
      return {
        status: 'error',
        state: '',
        hasHardware: false,
        reason: 'unknown-permission',
        message: name,
      };
    const script = permissionScript.get(name) ?? DEFAULT_PERMISSION;
    return {
      status: 'ok',
      state: script.state,
      hasHardware: script.hasHardware,
      reason: '',
      message: '',
    };
  };
  return {
    getConstants: () => version('permissions'),
    get: async ({name}: {name: string}) => answer(name),
    request: async ({name}: {name: string}) => {
      const script = permissionScript.get(name);
      const current = script ?? DEFAULT_PERMISSION;
      if (
        (name === 'camera' || name === 'microphone') &&
        (current.state === 'undetermined' || current.state === 'denied')
      )
        permissionScript.set(name, {...current, state: current.answer});
      return answer(name);
    },
  } as unknown as PermissionsSpec;
}

function datePickerFake(): DatePickerModuleSpec {
  const set = (value: string, end = '') => ({action: 'set', value, end});
  return {
    getConstants: () => version('datePicker'),
    isAvailable: () => true,
    openDate: async request => set(request.value),
    openDateRange: async request => set(request.start, request.end),
    openTime: async request => set(request.value),
  };
}

function authSessionFake(): AuthSessionModuleSpec {
  return {
    getConstants: () => version('authSession'),
    isSupported: () => true,
    start: async () =>
      signInCallback === null
        ? {status: 'cancelled', url: '', reason: '', message: ''}
        : {status: 'success', url: signInCallback, reason: '', message: ''},
    cancel: () => undefined,
    getRedirectUri: async ({callbackScheme, path}) => ({
      status: 'ok',
      uri: `${callbackScheme}://oauth/app${path ? `/${path.replace(/^\//, '')}` : ''}`,
      namespace: 'app',
      reason: '',
      message: '',
    }),
    createPkce: async () => ({
      status: 'ok',
      verifier: 'mock-verifier-0123456789abcdefghijklmnopqrstuvwxyz',
      challenge: 'mock-challenge',
      method: 'S256',
      state: 'mock-state-0123456789',
      reason: '',
      message: '',
    }),
  };
}

function webViewInfoFake(): WebViewInfoModuleSpec {
  // The current binary keeps the page store apart (from revision 9); a test scripts the fallback with `{pageProfile: false}`.
  return {getConstants: () => ({...version('webViewInfo'), pageProfile: true})};
}

function vectorInfoFake(): VectorInfoSpec {
  return {
    getConstants: () => version('vectorInfo'),
  } as unknown as VectorInfoSpec;
}

function imagesFake(): ImagesSpec {
  return {
    getConstants: () => version('images'),
    prefetch: async (request: {uris: ReadonlyArray<string>}) => ({
      status: 'ok',
      loaded: request.uris.length,
      failed: 0,
      reason: '',
      message: '',
    }),
    clearCache: async () => ({status: 'ok', reason: '', message: ''}),
  } as unknown as ImagesSpec;
}

function iconsFake(): IconsSpec {
  return {
    getConstants: () => version('icons'),
    isSupported: () => true,
    prefetch: async (request: {uris: ReadonlyArray<string>}) => ({
      status: 'ok',
      loaded: request.uris.length,
      failed: 0,
      reason: '',
      message: '',
    }),
    cacheInfo: () => ({count: 0}),
  } as unknown as IconsSpec;
}

/** The `'current'` platform-info fake's version-5 numbers: a process started at 2026-01-01T00:00:00Z, 100 MB of memory, a 50 MB app. */
export const MOCK_PLATFORM_LAUNCH = {
  processStartedAt: 1_767_225_600_000,
  isPrewarmed: false,
} as const;
export const MOCK_MEMORY_BYTES = 104_857_600;
export const MOCK_BUNDLE_BYTES = 52_428_800;

function platformInfoFake(): PlatformInfoSpec {
  return {
    // Version 2 carries `capabilities` (the current fake links every capability; `mockPlatform({linked})` narrows it); 3 adds `components`; 4 `app.installedAt`; 5 `launch`, getMemory and getBundleSize (iOS's measures).
    getConstants: () => ({
      ...version('platformInfo'),
      app: {
        version: '0.0.0',
        build: '1',
        identifier: 'org.example.test',
        installedAt: '2026-01-01T00:00:00Z',
      },
      capabilities: LINKABLE_CAPABILITIES.join(','),
      components: [],
      launch: {...MOCK_PLATFORM_LAUNCH},
      contractFeatures: [...CURRENT_CONTRACT_FEATURES],
    }),
    getInfo: async () => ({
      status: 'ok',
      platform: 'ios',
      namespace: 'app',
      components: [],
      features: [],
      compat: [],
      reason: '',
      message: '',
    }),
    getMemory: async () => ({
      status: 'ok',
      bytes: MOCK_MEMORY_BYTES,
      measure: 'phys-footprint',
      reason: '',
      message: '',
    }),
    getBundleSize: async () => ({
      status: 'ok',
      bytes: MOCK_BUNDLE_BYTES,
      measure: 'bundle-allocated',
      reason: '',
      message: '',
    }),
  } as unknown as PlatformInfoSpec;
}

/** The `platformInfo` shape with its `capabilities` constant set to `linked` (sorted, comma-separated; `[]` = core only). */
function linkedPlatformInfo(
  shape: ModuleShape<PlatformInfoSpec>,
  linked: ReadonlyArray<LinkableCapabilityName>,
): PlatformInfoSpec | null {
  const base = fakeModule('platformInfo', shape) as PlatformInfoSpec | null;
  if (base === null) return null;
  const capabilities = [...new Set(linked)].sort().join(',');
  return {
    ...base,
    getConstants: () => ({...base.getConstants(), capabilities}),
  };
}

/** The `'current'` safe-area fake's window: an iPhone with a Dynamic Island in portrait (points). */
export const MOCK_WINDOW_METRICS: Metrics = {
  insets: {top: 62, right: 0, bottom: 34, left: 0},
  frame: {x: 0, y: 0, width: 402, height: 874},
};
let windowMetrics: Metrics | null = MOCK_WINDOW_METRICS;

/**
 * What the `'current'` safe-area fake reports as `initialWindowMetrics` from now on (null: no window), as the live native
 * side does after a rotation. Restored by `restore()`.
 */
export function scriptWindowMetrics(metrics: Metrics | null): void {
  windowMetrics = metrics;
}

function safeAreaFake(): SafeAreaSpec {
  return {
    getConstants: () =>
      windowMetrics === null
        ? version('safeArea')
        : {
            ...version('safeArea'),
            initialWindowMetrics: {
              insets: {...windowMetrics.insets},
              frame: {...windowMetrics.frame},
            },
          },
  } as unknown as SafeAreaSpec;
}

const NO_ACCESSIBILITY_SETTINGS: AccessibilitySettingsSnapshot = {
  isReduceTransparency: false,
  isIncreaseContrast: false,
  isReduceMotion: false,
  prefersCrossFadeTransitions: false,
  isBoldText: false,
  isReduceBrightEffects: false,
  isShowBorders: false,
};
let accessibilitySettings: AccessibilitySettingsSnapshot =
  NO_ACCESSIBILITY_SETTINGS;
const accessibilitySettingsListeners = new Set<
  (settings: AccessibilitySettingsSnapshot) => void
>();

/**
 * Changes the `'current'` accessibility settings fake's settings (the keys given; the rest stay) and, when anything
 * changed, delivers the whole snapshot to `onSettingsChange` as the native side does. Restored by `restore()`. Wrap it in
 * `act()` when a mounted component follows the settings.
 */
export function scriptAccessibilitySettings(
  settings: Partial<AccessibilitySettings>,
): void {
  const next = {...accessibilitySettings, ...settings};
  const changed = (
    Object.keys(next) as Array<keyof AccessibilitySettingsSnapshot>
  ).some(key => next[key] !== accessibilitySettings[key]);
  accessibilitySettings = next;
  if (changed)
    accessibilitySettingsListeners.forEach(listener => listener({...next}));
}

let crashReports: CrashReportRecord[] = [];

/** The crash reports the `'current'` crash-reports fake holds (replacing any before). */
export function scriptCrashReports(
  reports: readonly CrashReportRecord[],
): void {
  crashReports = reports.map(report => ({...report}));
}

function crashReportsFake(): CrashReportsSpec {
  return {
    getConstants: () => ({...version('crashReports'), isEnabled: true}),
    list: async () => ({
      status: 'ok',
      reason: '',
      message: '',
      reports: crashReports.map(report => ({...report})),
    }),
    clear: async (request: {ids?: ReadonlyArray<string>}) => {
      const ids =
        request.ids !== undefined && request.ids.length > 0
          ? new Set(request.ids)
          : null;
      const before = crashReports.length;
      crashReports =
        ids === null ? [] : crashReports.filter(report => !ids.has(report.id));
      return {
        status: 'ok',
        reason: '',
        message: '',
        removed: before - crashReports.length,
      };
    },
    // A double never crashes: it answers as a shipped build does (no test-build key).
    crashForTest: async () => ({
      status: 'error',
      reason: 'unsupported',
      message:
        'Only a test build that declares AstryxCrashReportsTestTrigger crashes on purpose',
    }),
  } as unknown as CrashReportsSpec;
}

let dailyMetricsPayload: DailyMetrics | null = null;

/** What the `'current'` daily-metrics fake keeps from now on (null: no payload yet), as a delivered MetricKit payload. Restored by `restore()`. */
export function scriptDailyMetrics(metrics: DailyMetrics | null): void {
  dailyMetricsPayload = metrics;
}

function dailyMetricsFake(): DailyMetricsSpec {
  return {
    getConstants: () => version('dailyMetrics'),
    getLatest: async () => {
      const day = dailyMetricsPayload;
      if (day === null)
        return {
          status: 'ok',
          hasPayload: false,
          beganAt: 0,
          endedAt: 0,
          appVersion: '',
          build: '',
          reason: '',
          message: '',
        };
      const measures = {
        ...(day.hitchMsPerS !== null ? {hitchMsPerS: day.hitchMsPerS} : {}),
        ...(day.peakMemoryBytes !== null
          ? {peakMemoryBytes: day.peakMemoryBytes}
          : {}),
        ...(day.firstDrawMedianMs !== null
          ? {firstDrawMedianMs: day.firstDrawMedianMs}
          : {}),
      };
      return {
        status: 'ok',
        hasPayload: true,
        beganAt: day.beganAt,
        endedAt: day.endedAt,
        ...measures,
        appVersion: day.appVersion,
        build: day.build,
        reason: '',
        message: '',
      };
    },
  } as unknown as DailyMetricsSpec;
}

let appearanceSaved: AppearanceOverride = 'system';
/** The override the `'current'` fake last put in force (saved or this run only); null until a set. */
let appearanceRun: AppearanceOverride | null = null;

/** What the `'current'` appearance fake's windows show now: the last override set (saved or `persist: false`), else the saved choice. */
export function appearanceInForce(): AppearanceOverride {
  return appearanceRun ?? appearanceSaved;
}

/** The choice the `'current'` appearance fake holds from now on, as if an earlier launch saved it (its constants report it). Restored by `restore()`. */
export function scriptAppearanceOverride(value: AppearanceOverride): void {
  appearanceSaved = value;
}

/** The `'current'` fake's run-only override (getRunOverride): a `persist: false` set's, or a scripted launch link's. */
let appearanceRunOnly: AppearanceOverride | null = null;

/**
 * As if this run started from the app's opted-in launch link: `value` is in force for this run only
 * (appearanceInForce(), `getRunOverride()`), the saved choice unchanged; null forgets it. Restored by `restore()`.
 */
export function scriptAppearanceLaunchLink(
  value: AppearanceOverride | null,
): void {
  appearanceRunOnly = value;
  appearanceRun = value;
}

function appearanceFake(): AppearanceSpec {
  return {
    getConstants: () => ({
      ...version('appearance'),
      initialOverride: appearanceSaved,
    }),
    // Version 2: `persist: false` puts the override in force for this run (appearanceInForce()) and saves nothing.
    setOverride: async (request: {override?: unknown; persist?: unknown}) => {
      const next = request?.override;
      if (next !== 'light' && next !== 'dark' && next !== 'system')
        return {
          status: 'error',
          reason: 'invalid',
          message: `Not an appearance override: ${String(next)}`,
          override: appearanceSaved,
        };
      if (request?.persist !== false) appearanceSaved = next;
      appearanceRun = next;
      appearanceRunOnly = request?.persist === false ? next : null;
      return {status: 'ok', reason: '', message: '', override: next};
    },
    // The run-only override, '' when the saved choice is in force.
    getRunOverride: () => appearanceRunOnly ?? '',
  } as unknown as AppearanceSpec;
}

let screenCaptureHeld = 0;

/** The holds the `'current'` screen-capture fake counts now (the native count a device would keep). */
export function screenCaptureHolds(): number {
  return screenCaptureHeld;
}

function screenCaptureFake(): ScreenCaptureSpec {
  const result = () => ({
    status: 'ok',
    reason: '',
    message: '',
    holds: screenCaptureHeld,
    applied: true,
  });
  return {
    getConstants: () => ({...version('screenCapture'), isSupported: true}),
    hold: () => {
      screenCaptureHeld += 1;
      return result();
    },
    release: () => {
      screenCaptureHeld = Math.max(0, screenCaptureHeld - 1);
      return result();
    },
  } as unknown as ScreenCaptureSpec;
}

let imageMarkupNext: Partial<ImageMarkupNativeResult> | null = null;
let imageMarkupAsked: string[] = [];

/** The next answer of the `'current'` image markup fake (once): a saved size, `{status: 'cancelled'}`, or `{status: 'error', reason, message}`. */
export function scriptImageMarkup(
  next: Partial<ImageMarkupNativeResult>,
): void {
  imageMarkupNext = next;
}

/** The URLs the `'current'` image markup fake was asked to mark up, in order. */
export function imageMarkupRequests(): readonly string[] {
  return [...imageMarkupAsked];
}

function imageMarkupFake(): ImageMarkupSpec {
  const empty = {
    status: 'ok',
    reason: '',
    message: '',
    uri: '',
    width: 0,
    height: 0,
    contentType: '',
  };
  return {
    getConstants: () => ({...version('imageMarkup'), isSupported: true}),
    markup: async (request: {uri: string}) => {
      imageMarkupAsked.push(request.uri);
      if (!request.uri.startsWith('file://'))
        return {
          ...empty,
          status: 'error',
          reason: 'invalid-option',
          message: 'A file:// URL',
        };
      const next = imageMarkupNext;
      imageMarkupNext = null;
      if (next !== null && next.status !== undefined && next.status !== 'ok')
        return {...empty, ...next};
      const jpeg = /\.jpe?g$/i.test(request.uri);
      return {
        ...empty,
        uri: `file:///astryx-files/app/markup-${imageMarkupAsked.length}.${jpeg ? 'jpg' : 'png'}`,
        width: 1024,
        height: 768,
        contentType: jpeg ? 'image/jpeg' : 'image/png',
        ...next,
        status: 'ok',
      };
    },
  } as unknown as ImageMarkupSpec;
}

function accessibilitySettingsFake(): AccessibilitySettingsSpec {
  return {
    getConstants: () => ({
      ...version('accessibilitySettings'),
      initialSettings: {...accessibilitySettings},
    }),
    getSettings: async () => ({
      status: 'ok',
      reason: '',
      message: '',
      ...accessibilitySettings,
    }),
    onSettingsChange: emitter(
      accessibilitySettingsListeners,
    ) as unknown as AccessibilitySettingsSpec['onSettingsChange'],
  } as unknown as AccessibilitySettingsSpec;
}

/** What the current web data fake has seen: clears and the last policy (`webDataState()`). */
let webData: {clears: number; clearsWhenLastViewCloses: boolean} = {
  clears: 0,
  clearsWhenLastViewCloses: false,
};

/** The current web data fake's record: how many times `clear` ran and the policy last set (reset by `mockPlatform`). */
export function webDataState(): Readonly<{
  clears: number;
  clearsWhenLastViewCloses: boolean;
}> {
  return {...webData};
}

function webDataFake(): WebDataModuleSpec {
  webData = {clears: 0, clearsWhenLastViewCloses: false};
  return {
    getConstants: () => version('webData'),
    clear: async () => {
      webData.clears += 1;
      // The app runtime's current binary: its network caches emptied with the store (module version 3).
      return {
        status: 'ok',
        reason: '',
        message: '',
        isHttpCacheCleared: true,
        isImageCacheCleared: true,
      };
    },
    setPolicy: async ({clearsWhenLastViewCloses}) => {
      webData.clearsWhenLastViewCloses = clearsWhenLastViewCloses === true;
      return {status: 'ok', reason: '', message: ''};
    },
  };
}

/** What the current bundled-folders fake has seen (`webBundlesState()`). */
let webBundles: {
  bundles: Record<string, string>;
  responses: Array<{
    requestId: string;
    status: number;
    contentType: string;
    body: 'text' | 'base64' | 'file' | 'stream';
  }>;
  chunks: Record<string, number>;
  ended: string[];
} = {bundles: {}, responses: [], chunks: {}, ended: []};
const webBundleListeners = new Set<
  (event: WebBundleRequestEventInput) => void
>();
let webBundleRequests = 0;
/** Requests `emitWebBundleRequest` opened and the fake has not seen answered (`respond` with a body, or `end`). */
const openWebBundleRequests = new Set<string>();

/** The current bundled-folders fake's record: the bundles registered (name → resource), every `respond`, the `write` chunks per request and the `end`s. */
export function webBundlesState(): Readonly<{
  bundles: Readonly<Record<string, string>>;
  responses: ReadonlyArray<{
    requestId: string;
    status: number;
    contentType: string;
    body: 'text' | 'base64' | 'file' | 'stream';
  }>;
  chunks: Readonly<Record<string, number>>;
  ended: readonly string[];
}> {
  return {
    bundles: {...webBundles.bundles},
    responses: [...webBundles.responses],
    chunks: {...webBundles.chunks},
    ended: [...webBundles.ended],
  };
}

/** The warm pools the current bundled-folders fake keeps (`AstryxWebBundles.prewarm`), by pool id: `{name, path, count}`; a released pool is gone. */
let webBundleWarmPools: Record<
  string,
  {name: string; path: string; count: number}
> = {};
let webBundleWarmCounter = 0;

/** The current bundled-folders fake's warm pools (`prewarm` adds one, the returned release function removes it), by pool id. */
export function webBundlesWarmPools(): Readonly<
  Record<string, Readonly<{name: string; path: string; count: number}>>
> {
  return {...webBundleWarmPools};
}

/** Scripts a page's request on the byte route of the current fake (`AstryxWebBundles.subscribe` listeners get it); `requestId` defaults to `web-bundle-request-<n>`. Answers the id. */
export function emitWebBundleRequest(
  request: Partial<WebBundleRequestEventInput> & {name: string; path: string},
): string {
  webBundleRequests += 1;
  const event: WebBundleRequestEventInput = {
    requestId: request.requestId ?? `web-bundle-request-${webBundleRequests}`,
    name: request.name,
    path: request.path,
    query: request.query ?? '',
    hasRange: request.hasRange === true,
    rangeStart: request.rangeStart ?? 0,
    rangeEnd: request.rangeEnd ?? -1,
  };
  openWebBundleRequests.add(event.requestId);
  webBundleListeners.forEach(listener => listener(event));
  return event.requestId;
}

/**
 * Scripts a page's content process ending (web view revision 13) on the mounted `NativeWebView`s — every one, or those
 * with `testID` — as the native view reports it: `onContentProcessEnded` gets `reason` (default `terminated`),
 * `willReload` (default: the view's `reloadsOnContentProcessEnd`, true unless set false) and `url` (default ''), through
 * the same mapping the host's event takes. Answers how many views it reached.
 */
trackProcessEndTargetsForTesting();
export function emitWebContentProcessEnded(
  event: {
    readonly reason?: WebContentProcessEndReason | string;
    readonly willReload?: boolean;
    readonly url?: string;
  } = {},
  testID?: string,
): number {
  const targets = processEndTargets(testID);
  for (const target of targets)
    target.deliver({
      url: event.url ?? '',
      reason: event.reason ?? 'terminated',
      willReload: event.willReload ?? target.reloads(),
    });
  return targets.length;
}

function webBundlesFake(): WebBundlesModuleSpec {
  webBundles = {bundles: {}, responses: [], chunks: {}, ended: []};
  webBundleListeners.clear();
  webBundleRequests = 0;
  const ok = {status: 'ok', reason: '', message: ''};
  const noRequest = {
    status: 'error',
    reason: 'no-request',
    message: 'No open request has that id',
  };
  openWebBundleRequests.clear();
  webBundleWarmPools = {};
  return {
    getConstants: () => version('webBundles'),
    prewarm: async ({name, path, count}) => {
      if (!(name in webBundles.bundles))
        return {
          status: 'error',
          poolId: '',
          reason: 'not-found',
          message: 'The bundle is unknown to this runtime',
        };
      for (const [id, pool] of Object.entries(webBundleWarmPools))
        if (pool.name === name && pool.path === path)
          delete webBundleWarmPools[id];
      webBundleWarmCounter += 1;
      const poolId = `warm-${webBundleWarmCounter}`;
      webBundleWarmPools[poolId] = {name, path, count};
      return {status: 'ok', poolId, reason: '', message: ''};
    },
    releaseWarm: async ({poolId}) => {
      delete webBundleWarmPools[poolId];
      return ok;
    },
    register: async ({name, resource}) => {
      const isReplaced = name in webBundles.bundles;
      webBundles.bundles[name] = resource;
      return {
        status: 'ok',
        origin: `astryx-bundle://${name}`,
        isReplaced,
        reason: '',
        message: '',
      };
    },
    remove: async ({name}) => {
      delete webBundles.bundles[name];
      for (const [id, pool] of Object.entries(webBundleWarmPools))
        if (pool.name === name) delete webBundleWarmPools[id];
      return ok;
    },
    respond: async ({requestId, status, contentType, text, base64, file}) => {
      if (
        !openWebBundleRequests.has(requestId) ||
        webBundles.responses.some(response => response.requestId === requestId)
      )
        return noRequest;
      const body =
        text !== undefined
          ? 'text'
          : base64 !== undefined
            ? 'base64'
            : file !== undefined
              ? 'file'
              : 'stream';
      webBundles.responses.push({
        requestId,
        status: status ?? 200,
        contentType,
        body,
      });
      if (body !== 'stream') openWebBundleRequests.delete(requestId);
      return ok;
    },
    write: async ({requestId}) => {
      if (!openWebBundleRequests.has(requestId)) return noRequest;
      webBundles.chunks[requestId] = (webBundles.chunks[requestId] ?? 0) + 1;
      return ok;
    },
    end: async ({requestId}) => {
      if (!openWebBundleRequests.has(requestId)) return noRequest;
      openWebBundleRequests.delete(requestId);
      webBundles.ended.push(requestId);
      return ok;
    },
    onRequest: emitter(webBundleListeners),
  };
}

function webSessionsFake(): WebSessionsModuleSpec {
  const sessions = new Set<string>();
  let next = 0;
  return {
    getConstants: () => version('webSessions'),
    create: async () => {
      next += 1;
      const sessionId = `web-session-${next}`;
      sessions.add(sessionId);
      return {status: 'ok', sessionId, reason: '', message: ''};
    },
    remove: async ({sessionId}) => {
      sessions.delete(sessionId);
      return {status: 'ok', reason: '', message: ''};
    },
  };
}

/** What the current page snapshot fake has seen (`pageSnapshotsState()`). */
let pageSnapshots: {
  captures: Array<{
    requestId: string;
    html: string;
    width: number;
    height: number;
    timeoutMs: number;
    background: string;
    maxPixels: number;
  }>;
  cancels: string[];
} = {captures: [], cancels: []};

/** The current page snapshot fake's record: every capture request as it crossed, and every cancel. */
export function pageSnapshotsState(): Readonly<{
  captures: ReadonlyArray<{
    requestId: string;
    html: string;
    width: number;
    height: number;
    timeoutMs: number;
    background: string;
    maxPixels: number;
  }>;
  cancels: readonly string[];
}> {
  return {
    captures: [...pageSnapshots.captures],
    cancels: [...pageSnapshots.cancels],
  };
}

/** A stable hex digest (two 32-bit FNV-1a passes; the fake's stand-in for the native SHA-256 name). */
function fakeDigest(text: string): string {
  let a = 0x811c9dc5;
  let b = 0x01000193;
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    a = Math.imul(a ^ code, 0x01000193) >>> 0;
    b = Math.imul(b ^ code, 0x811c9dc5 | 1) >>> 0;
  }
  return a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0');
}

function pageSnapshotsFake(): PageSnapshotsModuleSpec {
  pageSnapshots = {captures: [], cancels: []};
  return {
    getConstants: () => ({...version('pageSnapshots'), isSupported: true}),
    capture: async request => {
      pageSnapshots.captures.push({...request});
      const scale = 3;
      const longest = Math.max(request.width, request.height) * scale;
      const factor = request.maxPixels > 0 ? request.maxPixels / longest : 1;
      const name = `page-snapshot-${fakeDigest(JSON.stringify([request.html, request.width, request.height, request.background, request.maxPixels]))}.png`;
      // Nothing to draw: no text once tags and comments are gone, and no image.
      const isBlank =
        !/<img\b|<svg\b/i.test(request.html) &&
        request.html
          .replace(/<!--[\s\S]*?-->/g, '')
          .replace(/<[^>]*>/g, '')
          .trim() === '';
      return {
        status: 'ok',
        file: `file:///fake/caches/AstryxFiles/app/${name}`,
        name,
        width: Math.round(request.width * scale * factor),
        height: Math.round(request.height * scale * factor),
        isBlank,
        reason: '',
        message: '',
      };
    },
    cancel: async ({requestId}) => {
      pageSnapshots.cancels.push(requestId);
      return {
        status: 'error',
        reason: 'no-request',
        message: 'No queued or running snapshot has that id',
      };
    },
  };
}

/** A document the `'current'` PDF fake knows: its page count, or the reason it does not open (an unscripted one is `missing-file`). */
export interface ScriptedPdfDocument {
  /** Default 1. */
  readonly pageCount?: number;
  /** The document does not open: `not-a-pdf`, `locked` or `missing-file`. */
  readonly reason?: 'not-a-pdf' | 'locked' | 'missing-file';
  /**
   * Each page's text, for `PdfView`'s find under `mockPdfCapability()` (`find`, `findNext`, `findPrevious` search it in
   * JavaScript, every match counted). Default: every page empty.
   */
  readonly pageText?: readonly string[];
}
const pdfDocuments = new Map<string, ScriptedPdfDocument>();
type PdfRender = {
  requestId: string;
  uri: string;
  pageIndex: number;
  maxPixels: number;
  status: string;
};
/** What the current PDF fake has seen: every render, with how it ended (`ok`, `cancelled`, `error`, or `pending`). */
let pdfRenderLog: PdfRender[] = [];
const pdfRendersInFlight = new Map<string, (status: 'cancelled') => void>();

/** Scripts a document for the `'current'` PDF fake (`null` forgets it: `missing-file` again). */
export function scriptPdfDocument(
  uri: string,
  document: ScriptedPdfDocument | null,
): void {
  if (document === null) pdfDocuments.delete(uri);
  else pdfDocuments.set(uri, document);
}

/**
 * `PdfView`'s find over the scripted documents (`mockPdfCapability()` installs it): a scripted document's page text
 * (`pageText`, else `pageCount` empty pages), null for one that does not open or is not scripted (`not-loaded`).
 */
export function setPdfDocumentTextForTesting(isOn: boolean = true): void {
  setNativeHandleForTesting(
    'pdfDocumentText',
    isOn
      ? (uri: string): readonly string[] | null => {
          const document = pdfDocuments.get(uri);
          if (document === undefined || document.reason !== undefined)
            return null;
          return (
            document.pageText ??
            Array.from({length: document.pageCount ?? 1}, () => '')
          );
        }
      : undefined,
  );
}

/** The current PDF fake's renders, oldest first: the request and how it ended (`pending` while in flight). */
export function pdfRenders(): readonly Readonly<PdfRender>[] {
  return pdfRenderLog.map(render => ({...render}));
}

function pdfModuleFake(): PdfModuleSpec {
  pdfRenderLog = [];
  const none = {uri: '', name: '', width: 0, height: 0};
  return {
    getConstants: () => version('pdfModule'),
    renderPage: request => {
      const {requestId, uri, pageIndex, maxPixels} = request;
      const entry: PdfRender = {
        requestId,
        uri,
        pageIndex,
        maxPixels,
        status: 'pending',
      };
      pdfRenderLog.push(entry);
      const answer = (
        status: string,
        reason: string,
        extra: Partial<{
          uri: string;
          name: string;
          width: number;
          height: number;
          pageCount: number;
        }> = {},
      ) => {
        entry.status = status;
        return {
          status,
          reason,
          message: reason === '' ? '' : `The fake answered ${reason}`,
          ...none,
          pageCount: 0,
          ...extra,
        };
      };
      // Validated as the natives validate it (`invalid-option`), never quietly corrected.
      if (
        !(Number.isInteger(pageIndex) && pageIndex >= 0) ||
        !(Number.isInteger(maxPixels) && maxPixels >= 1)
      )
        return Promise.resolve(answer('error', 'invalid-option'));
      if (!/^(file|content):\/\//i.test(uri))
        return Promise.resolve(answer('error', 'invalid-option'));
      const document: ScriptedPdfDocument = pdfDocuments.get(uri) ?? {
        reason: 'missing-file',
      };
      if (document.reason !== undefined)
        return Promise.resolve(answer('error', document.reason));
      const pageCount = document.pageCount ?? 1;
      if (pageIndex >= pageCount)
        return Promise.resolve(
          answer('error', 'page-out-of-range', {pageCount}),
        );
      // In flight until the next macrotask: a test aborts the signal right after `renderPage()` and before awaiting it.
      return new Promise(resolve => {
        const finish = (status: 'ok' | 'cancelled') => {
          if (!pdfRendersInFlight.delete(requestId)) return;
          if (status === 'cancelled')
            return resolve(answer('cancelled', 'cancelled'));
          // A US Letter page (612 × 792 points), its longest side at maxPixels; a stable name per request, as the device hashes it.
          const name = `pdf-page-${Array.from(
            `${uri}|${pageIndex}|${maxPixels}`,
          )
            .reduce(
              (hash: number, char: string) =>
                (hash * 31 + char.charCodeAt(0)) % 0xffffffff,
              7,
            )
            .toString(16)
            .padStart(16, '0')}.png`;
          resolve(
            answer('ok', '', {
              uri: `file:///mock/Caches/AstryxFiles/app/${name}`,
              name,
              width: Math.round((maxPixels * 612) / 792),
              height: maxPixels,
              pageCount,
            }),
          );
        };
        pdfRendersInFlight.set(requestId, finish);
        setTimeout(() => finish('ok'), 0);
      });
    },
    cancel: async ({requestId}) => {
      const finish = pdfRendersInFlight.get(requestId);
      if (finish === undefined)
        return {
          status: 'error',
          reason: 'not-found',
          message: `No render ${requestId}`,
        };
      finish('cancelled');
      return {status: 'ok', reason: '', message: ''};
    },
  };
}

// ---- The recorder fake (the microphone capability) -------------------------------------------------------------------------
type ScriptedMicrophone = {
  state: PermissionStatus;
  answer: PermissionStatus;
  hasHardware: boolean;
  declared: boolean;
};
const DEFAULT_MICROPHONE: ScriptedMicrophone = {
  state: 'undetermined',
  answer: 'granted',
  hasHardware: true,
  declared: true,
};
let microphoneScript: ScriptedMicrophone = DEFAULT_MICROPHONE;
/** One recording the current recorder fake has seen: its start request and where it is. */
export interface FakeRecording {
  readonly recordingId: string;
  readonly uri: string;
  readonly request: {
    format: string;
    sampleRate: number;
    channels: number;
    bitRate: number;
    levelIntervalMs: number;
  };
  state: 'recording' | 'paused' | 'stopped' | 'cancelled';
  durationMs: number;
  /** Whether its file exists (`cancel` deletes it). */
  fileExists: boolean;
}
let recordingLog: FakeRecording[] = [];
const recorderLevelListeners = new Set<
  (event: AudioRecorderLevelEventInput) => void
>();
const recorderStateListeners = new Set<
  (event: AudioRecorderStateEventInput) => void
>();
/** Failures scripted per method (`scriptAudioRecorderFailure`), answered once each. */
const recorderFailures = new Map<string, {reason: string; message: string}>();

/**
 * Scripts the current recorder fake's microphone: its permission `state` now, the `answer` a prompt gives (default
 * `granted`; a request prompts only from `undetermined` or `denied`), `hasHardware` (default true) and `declared` (false:
 * every permission read and start answers `not-declared`, as an app that never declared the microphone).
 */
export function scriptMicrophonePermission(
  script: Partial<ScriptedMicrophone>,
): void {
  microphoneScript = {...microphoneScript, ...script};
}

/** The current recorder fake answers its next `method` call (`start`, `pause`, `resume`, `stop`, `cancel`, `permission`) with `reason`. */
export function scriptAudioRecorderFailure(
  method: 'permission' | 'start' | 'pause' | 'resume' | 'stop' | 'cancel',
  reason: string,
  message = '',
): void {
  recorderFailures.set(method, {reason, message});
}

/** Every recording the current recorder fake has seen, oldest first (a copy). */
export function audioRecordings(): readonly Readonly<FakeRecording>[] {
  return recordingLog.map(recording => ({
    ...recording,
    request: {...recording.request},
  }));
}

const recordingIdOf = (recording: string | {readonly id: string}): string =>
  typeof recording === 'string' ? recording : recording.id;
const fakeRecording = (id: string): FakeRecording | undefined =>
  recordingLog.find(recording => recording.recordingId === id);
const FAKE_BYTES_PER_MS = 8; // 64 kbit/s

/**
 * Delivers input levels (each 0–1, a meter's height) to the recording `start` returned (or its id), one level event each,
 * `stepMs` apart (default its level interval): its recorded time moves on by that much per level.
 */
export function emitRecordingLevels(
  recording: string | {readonly id: string},
  levels: readonly number[],
  stepMs?: number,
): void {
  const id = recordingIdOf(recording);
  const entry = fakeRecording(id);
  for (const level of levels) {
    if (entry !== undefined && entry.state === 'recording')
      entry.durationMs += stepMs ?? (entry.request.levelIntervalMs || 50);
    const clamped = Math.min(1, Math.max(0, level));
    const db = clamped <= 0 ? -160 : clamped * 50 - 50;
    recorderLevelListeners.forEach(listener =>
      listener({
        recordingId: id,
        level: clamped,
        peak: clamped,
        db,
        durationMs: entry?.durationMs ?? 0,
      }),
    );
  }
}

/**
 * Delivers a state change to the recording (as the native side does on an interruption, a route change or the app leaving
 * the foreground): `{state: 'paused', reason: 'interruption'}`, `{state: 'stopped', reason: 'background'}` (the file is
 * finished and kept: a later `stop` answers it), …
 */
export function emitRecordingState(
  recording: string | {readonly id: string},
  change: {
    state: 'recording' | 'paused' | 'stopped' | 'error';
    reason?: string;
    message?: string;
    input?: string;
  },
): void {
  const id = recordingIdOf(recording);
  const entry = fakeRecording(id);
  if (entry !== undefined && change.state !== 'error')
    entry.state = change.state;
  const stopped = change.state === 'stopped' && entry !== undefined;
  recorderStateListeners.forEach(listener =>
    listener({
      recordingId: id,
      state: change.state,
      reason: change.reason ?? '',
      message: change.message ?? '',
      durationMs: entry?.durationMs ?? 0,
      input: change.input ?? 'Fake Microphone',
      uri: stopped ? entry.uri : '',
      contentType: stopped ? 'audio/mp4' : '',
      size: stopped ? entry.durationMs * FAKE_BYTES_PER_MS : 0,
    }),
  );
}

function resetAudioRecorderFake(): void {
  microphoneScript = DEFAULT_MICROPHONE;
  recordingLog = [];
  recorderLevelListeners.clear();
  recorderStateListeners.clear();
  recorderFailures.clear();
}

function audioRecorderFake(): AudioRecorderModuleSpec {
  recordingLog = [];
  const done = {status: 'ok', reason: '', message: ''};
  const error = (reason: string, message = '') => ({
    status: 'error',
    reason,
    message,
  });
  const scripted = (method: string) => {
    const failure = recorderFailures.get(method);
    if (failure === undefined) return null;
    recorderFailures.delete(method);
    return error(failure.reason, failure.message);
  };
  const live = (id: string) => {
    const entry = fakeRecording(id);
    if (entry === undefined || entry.state === 'cancelled')
      return {
        entry: undefined,
        failure: error('not-found', `No recording ${id}`),
      };
    return {entry, failure: null};
  };
  const permission = () => ({
    status: 'ok',
    state: microphoneScript.state,
    hasHardware: microphoneScript.hasHardware,
    reason: '',
    message: '',
  });
  const notDeclared = () => ({
    status: 'error',
    state: '',
    hasHardware: microphoneScript.hasHardware,
    reason: 'not-declared',
    message:
      'NSMicrophoneUsageDescription is not declared; opt the microphone capability in',
  });
  return {
    getConstants: () => version('audioRecorder'),
    permission: async ({ask}) => {
      const failure = scripted('permission');
      if (failure) return {...failure, state: '', hasHardware: false};
      if (!microphoneScript.declared) return notDeclared();
      if (
        ask &&
        (microphoneScript.state === 'undetermined' ||
          microphoneScript.state === 'denied')
      )
        microphoneScript = {
          ...microphoneScript,
          state: microphoneScript.answer,
        };
      return permission();
    },
    start: async request => {
      const none = {uri: '', contentType: '', input: ''};
      const failure = scripted('start');
      if (failure) return {...failure, ...none};
      if (!microphoneScript.declared)
        return {...error('not-declared'), ...none};
      if (microphoneScript.state !== 'granted')
        return {
          ...error('not-granted', 'The microphone permission is not granted'),
          ...none,
        };
      if (!microphoneScript.hasHardware)
        return {...error('no-input', 'No microphone'), ...none};
      if (
        recordingLog.some(
          recording =>
            recording.state === 'recording' || recording.state === 'paused',
        )
      )
        return {...error('busy', 'Another recording is running'), ...none};
      if (fakeRecording(request.recordingId))
        return {
          ...error('invalid-option', 'That recordingId was used'),
          ...none,
        };
      const uri = `file:///fake-cache/recording-${request.recordingId}.m4a`;
      const {recordingId, ...settings} = request;
      recordingLog.push({
        recordingId,
        uri,
        request: settings,
        state: 'recording',
        durationMs: 0,
        fileExists: true,
      });
      return {...done, uri, contentType: 'audio/mp4', input: 'Fake Microphone'};
    },
    pause: async ({recordingId}) => {
      const failure = scripted('pause');
      if (failure) return failure;
      const {entry, failure: missing} = live(recordingId);
      if (entry === undefined) return missing!;
      if (entry.state !== 'recording')
        return error('invalid-state', `The recording is ${entry.state}`);
      entry.state = 'paused';
      return done;
    },
    resume: async ({recordingId}) => {
      const failure = scripted('resume');
      if (failure) return failure;
      const {entry, failure: missing} = live(recordingId);
      if (entry === undefined) return missing!;
      if (entry.state !== 'paused')
        return error('invalid-state', `The recording is ${entry.state}`);
      entry.state = 'recording';
      return done;
    },
    stop: async ({recordingId}) => {
      const none = {uri: '', durationMs: 0, contentType: '', size: 0};
      const failure = scripted('stop');
      if (failure) return {...failure, ...none};
      const {entry, failure: missing} = live(recordingId);
      if (entry === undefined) return {...missing!, ...none};
      entry.state = 'stopped';
      return {
        ...done,
        uri: entry.uri,
        durationMs: entry.durationMs,
        contentType: 'audio/mp4',
        size: entry.durationMs * FAKE_BYTES_PER_MS,
      };
    },
    cancel: async ({recordingId}) => {
      const failure = scripted('cancel');
      if (failure) return failure;
      const {entry, failure: missing} = live(recordingId);
      if (entry === undefined) return missing!;
      entry.state = 'cancelled';
      entry.fileExists = false;
      return done;
    },
    onLevel: emitter(recorderLevelListeners),
    onState: emitter(recorderStateListeners),
  };
}

/** One asset the `'current'` photo library fake serves. */
export interface ScriptedPhotoAsset {
  readonly id: string;
  /** Default `image`. */
  readonly mediaType?: 'image' | 'video';
  /** Default 4032 × 3024. */
  readonly width?: number;
  readonly height?: number;
  /** Milliseconds since 1970; default: older the later it is listed. */
  readonly creationDate?: number;
  /** Seconds (videos); default 0. */
  readonly duration?: number;
  /** The asset does not export: this reason (`download-failed` for an iCloud original that will not download, …). */
  readonly exportReason?:
    'missing' | 'download-failed' | 'unreadable' | 'no-space' | 'io';
  /** The albums it is in (ids of `ScriptedPhotoLibrary.albums`). */
  readonly albums?: readonly string[];
  /** Its stored file name (`getAssetInfo`); default `IMG_<n>.HEIC` / `.MOV`. */
  readonly name?: string;
}
/** One album the `'current'` photo library fake lists (with the assets that name it). */
export interface ScriptedPhotoAlbum {
  readonly id: string;
  readonly title: string;
  /** Default `user`. */
  readonly kind?: 'smart' | 'user';
}
/** The `'current'` photo library fake's library: the access and the assets. */
export interface ScriptedPhotoLibrary {
  /** Default `full`. */
  readonly access?:
    'full' | 'limited' | 'denied' | 'restricted' | 'undetermined';
  /** What `requestAccess()` grants from `undetermined` (default `full`). */
  readonly grantOnRequest?: 'full' | 'limited' | 'denied';
  readonly assets?: readonly ScriptedPhotoAsset[];
  readonly albums?: readonly ScriptedPhotoAlbum[];
}
type PhotoExportEntry = {
  requestId: string;
  ids: readonly string[];
  format: string;
  maxPixels: number;
  quality: number;
  allowNetwork: boolean;
  status: string;
};
const NO_PHOTO_LIBRARY: Required<ScriptedPhotoLibrary> = {
  access: 'full',
  grantOnRequest: 'full',
  assets: [],
  albums: [],
};
let photoLibraryScript: Required<ScriptedPhotoLibrary> = NO_PHOTO_LIBRARY;
/** Bumped by every change event: a cursor from before it is `stale-cursor` (the fake pages by position, as iOS does). */
let photoLibraryGeneration = 0;
let photoExportLog: PhotoExportEntry[] = [];
const photoExportsInFlight = new Map<string, () => void>();
const photoChangeListeners = new Set<(event: {reason: string}) => void>();
const photoProgressListeners = new Set<
  (event: {
    requestId: string;
    id: string;
    index: number;
    count: number;
    fraction: number;
  }) => void
>();

/** Scripts the `'current'` photo library fake (`null` puts back the default: `full` access, no assets). */
export function scriptPhotoLibrary(library: ScriptedPhotoLibrary | null): void {
  photoLibraryScript =
    library === null ? NO_PHOTO_LIBRARY : {...NO_PHOTO_LIBRARY, ...library};
}

/** Fires the photo library fake's change event (`library` by default; `access` after an access change). */
export function emitPhotoLibraryChange(
  reason: 'library' | 'access' = 'library',
): void {
  photoLibraryGeneration += 1;
  photoChangeListeners.forEach(listener => listener({reason}));
}

/** The photo library fake's exports, oldest first: the request and how it ended (`pending` while in flight). */
export function photoExports(): readonly Readonly<PhotoExportEntry>[] {
  return photoExportLog.map(entry => ({...entry}));
}

const PHOTO_SEEN: ReadonlySet<string> = new Set(['full', 'limited']);
function photoAssetsNewestFirst(): PhotoAssetWire[] {
  const base = Date.UTC(2026, 10, 13);
  return photoLibraryScript.assets
    .map((asset, index) => ({
      id: asset.id,
      mediaType: asset.mediaType ?? 'image',
      width: asset.width ?? 4032,
      height: asset.height ?? 3024,
      creationDate: asset.creationDate ?? base - index * 60_000,
      duration: asset.duration ?? 0,
    }))
    .sort((a, b) => b.creationDate - a.creationDate);
}

function photoLibraryFake(): PhotoLibrarySpec {
  photoExportLog = [];
  const access = (): PhotoAccessWire => ({
    status: 'ok',
    reason: '',
    message: '',
    access: photoLibraryScript.access,
    canAsk: photoLibraryScript.access === 'undetermined',
  });
  const denied = {
    status: 'error',
    reason: 'denied',
    message: 'The fake has no photo access',
  };
  const invalid = (message: string) => ({
    status: 'error',
    reason: 'invalid-option',
    message,
  });
  return {
    getConstants: () => version('photoLibrary'),
    getAccess: async () => access(),
    requestAccess: async () => {
      if (photoLibraryScript.access === 'undetermined')
        photoLibraryScript = {
          ...photoLibraryScript,
          access: photoLibraryScript.grantOnRequest,
        };
      return access();
    },
    presentLimitedPicker: async () =>
      photoLibraryScript.access === 'limited'
        ? access()
        : {...access(), ...invalid('Access is not limited')},
    listAlbums: async ({mediaTypes}) => {
      if (!PHOTO_SEEN.has(photoLibraryScript.access))
        return {...denied, albums: []};
      const shown = photoAssetsNewestFirst().filter(
        asset =>
          mediaTypes.length === 0 || mediaTypes.includes(asset.mediaType),
      );
      const scripted = new Map(
        photoLibraryScript.assets.map(asset => [asset.id, asset]),
      );
      const albums = photoLibraryScript.albums
        .map(album => ({
          id: album.id,
          title: album.title,
          kind: album.kind ?? 'user',
          count: shown.filter(asset =>
            scripted.get(asset.id)?.albums?.includes(album.id),
          ).length,
        }))
        .filter(album => album.count > 0);
      return {status: 'ok', reason: '', message: '', albums};
    },
    getAssetInfo: async ({id}) => {
      const none = {id, name: '', mimeType: '', size: -1};
      if (!PHOTO_SEEN.has(photoLibraryScript.access))
        return {...denied, ...none};
      const index = photoLibraryScript.assets.findIndex(
        asset => asset.id === id,
      );
      const asset = photoLibraryScript.assets[index];
      if (asset === undefined)
        return {
          status: 'error',
          reason: 'not-found',
          message: `No asset ${id}`,
          ...none,
        };
      const video = asset.mediaType === 'video';
      return {
        status: 'ok',
        reason: '',
        message: '',
        id,
        name:
          asset.name ??
          `IMG_${String(index + 1).padStart(4, '0')}.${video ? 'MOV' : 'HEIC'}`,
        mimeType: video ? 'video/quicktime' : 'image/heic',
        size: 2048,
      };
    },
    listAssets: async ({cursor, pageSize, mediaTypes, albumId}) => {
      const empty = {assets: [], nextCursor: ''};
      if (!PHOTO_SEEN.has(photoLibraryScript.access))
        return {...denied, ...empty};
      if (!(Number.isInteger(pageSize) && pageSize >= 1))
        return {...invalid('pageSize: a whole number from 1'), ...empty};
      const match = /^g(\d+):o(\d+)$/.exec(cursor);
      if (cursor !== '' && match === null)
        return {
          ...invalid('cursor: a nextCursor this library answered'),
          ...empty,
        };
      if (match !== null && Number(match[1]) !== photoLibraryGeneration)
        return {
          status: 'error',
          reason: 'stale-cursor',
          message: 'The library changed since that page',
          ...empty,
        };
      const start = match === null ? 0 : Number(match[2]);
      if (
        albumId &&
        !photoLibraryScript.albums.some(album => album.id === albumId)
      )
        return {
          status: 'error',
          reason: 'not-found',
          message: `No album ${albumId}`,
          ...empty,
        };
      const inAlbum = new Map(
        photoLibraryScript.assets.map(asset => [asset.id, asset.albums ?? []]),
      );
      const all = photoAssetsNewestFirst().filter(
        asset =>
          (mediaTypes.length === 0 || mediaTypes.includes(asset.mediaType)) &&
          (!albumId || inAlbum.get(asset.id)?.includes(albumId)),
      );
      const assets = all.slice(start, start + pageSize);
      return {
        status: 'ok',
        reason: '',
        message: '',
        assets,
        nextCursor:
          start + pageSize < all.length
            ? `g${photoLibraryGeneration}:o${start + pageSize}`
            : '',
      };
    },
    exportAssets: request => {
      const {requestId, ids, format, maxPixels, quality, allowNetwork} =
        request;
      const entry: PhotoExportEntry = {
        requestId,
        ids: [...ids],
        format,
        maxPixels,
        quality,
        allowNetwork,
        status: 'pending',
      };
      photoExportLog.push(entry);
      const done = (
        status: string,
        reason: string,
        files: PhotoExportedFileWire[],
        failures: {id: string; reason: string; message: string}[],
      ) => {
        entry.status = status;
        return {
          status,
          reason,
          message: reason === '' ? '' : `The fake answered ${reason}`,
          files,
          failures,
        };
      };
      if (!PHOTO_SEEN.has(photoLibraryScript.access))
        return Promise.resolve(done('error', 'denied', [], []));
      if ((format !== 'jpeg' && format !== 'original') || ids.length === 0)
        return Promise.resolve(done('error', 'invalid-option', [], []));
      const known = new Map(
        photoAssetsNewestFirst().map(asset => [asset.id, asset]),
      );
      const scripted = new Map(
        photoLibraryScript.assets.map(asset => [asset.id, asset]),
      );
      // In flight until the next macrotask: a test aborts the signal right after `exportAssets()` and before awaiting it.
      return new Promise(resolve => {
        let cancelled = false;
        photoExportsInFlight.set(requestId, () => {
          cancelled = true;
        });
        setTimeout(() => {
          photoExportsInFlight.delete(requestId);
          const files: PhotoExportedFileWire[] = [];
          const failures: {id: string; reason: string; message: string}[] = [];
          ids.forEach((id, index) => {
            if (cancelled)
              return failures.push({
                id,
                reason: 'cancelled',
                message: 'Cancelled',
              });
            const asset = known.get(id);
            const reason =
              asset === undefined
                ? 'missing'
                : (scripted.get(id)?.exportReason ?? '');
            if (asset === undefined || reason !== '')
              return failures.push({
                id,
                reason,
                message: `The fake answered ${reason}`,
              });
            photoProgressListeners.forEach(listener =>
              listener({requestId, id, index, count: ids.length, fraction: 1}),
            );
            const video = asset.mediaType === 'video';
            const ext = video ? 'mp4' : format === 'jpeg' ? 'jpg' : 'heic';
            const scale =
              !video && format === 'jpeg' && maxPixels > 0
                ? Math.min(1, maxPixels / Math.max(asset.width, asset.height))
                : 1;
            const name = `photo-${Array.from(
              `${id}|${format}|${maxPixels}|${quality}`,
            )
              .reduce(
                (hash: number, char: string) =>
                  (hash * 31 + char.charCodeAt(0)) % 0xffffffff,
                7,
              )
              .toString(16)
              .padStart(16, '0')}.${ext}`;
            files.push({
              id,
              uri: `file:///mock/Caches/AstryxFiles/app/${name}`,
              name,
              mimeType: video
                ? 'video/mp4'
                : ext === 'jpg'
                  ? 'image/jpeg'
                  : 'image/heic',
              mediaType: asset.mediaType,
              width: Math.round(asset.width * scale),
              height: Math.round(asset.height * scale),
              size: 1024,
            });
          });
          resolve(
            cancelled
              ? done('cancelled', 'cancelled', files, failures)
              : done('ok', '', files, failures),
          );
        }, 0);
      });
    },
    cancelExport: async ({requestId}) => {
      const cancel = photoExportsInFlight.get(requestId);
      if (cancel === undefined)
        return {
          status: 'error',
          reason: 'not-found',
          message: `No export ${requestId}`,
        };
      cancel();
      return {status: 'ok', reason: '', message: ''};
    },
    onLibraryChange: emitter(photoChangeListeners),
    onExportProgress: emitter(photoProgressListeners),
  };
}

const CURRENT: Readonly<Record<ModuleKey, () => object>> = {
  storage: storeFake,
  secureStorage: secureFake,
  files: filesFake,
  network: networkFake,
  clientIdentity: identityFake,
  crypto: cryptoFake,
  filePicker: filePickerFake,
  barcode: barcodeFake,
  actionSheet: actionSheetFake,
  haptics: hapticsFake,
  clipboard: clipboardFake,
  permissions: permissionsFake,
  audio: audioFake,
  datePicker: datePickerFake,
  authSession: authSessionFake,
  webViewInfo: webViewInfoFake,
  platformInfo: platformInfoFake,
  webSessions: webSessionsFake,
  webData: webDataFake,
  webBundles: webBundlesFake,
  pageSnapshots: pageSnapshotsFake,
  pdfModule: pdfModuleFake,
  audioRecorder: audioRecorderFake,
  photoLibrary: photoLibraryFake,
  vectorInfo: vectorInfoFake,
  icons: iconsFake,
  images: imagesFake,
  safeArea: safeAreaFake,
  accessibilitySettings: accessibilitySettingsFake,
  crashReports: crashReportsFake,
  dailyMetrics: dailyMetricsFake,
  appearance: appearanceFake,
  screenCapture: screenCaptureFake,
  imageMarkup: imageMarkupFake,
};

/**
 * The first-release shape, generated from src/specs/first-release.json: the first release's `getConstants().version`
 * and, of the `'current'` fake, only the methods that release had.
 */
function old(key: ModuleKey): object {
  const release = firstRelease[SPEC_OF[key]];
  const current = CURRENT[key]() as Record<string, unknown>;
  const shape: Record<string, unknown> = {
    getConstants: () => ({version: release.version}),
  };
  for (const method of release.methods) {
    if (method in current) shape[method] = current[method];
  }
  return shape;
}

const SETTERS: Readonly<Record<ModuleKey, (next: never) => void>> = {
  storage: setStorageModuleForTesting as (next: never) => void,
  secureStorage: setSecureStorageModuleForTesting as (next: never) => void,
  files: setFilesModuleForTesting as (next: never) => void,
  network: setNetworkModuleForTesting as (next: never) => void,
  clientIdentity: setClientIdentityModuleForTesting as (next: never) => void,
  crypto: setCryptoModuleForTesting as (next: never) => void,
  filePicker: setFilePickerModuleForTesting as (next: never) => void,
  barcode: setBarcodeModuleForTesting as (next: never) => void,
  actionSheet: setActionSheetModuleForTesting as (next: never) => void,
  haptics: setHapticsModuleForTesting as (next: never) => void,
  clipboard: setClipboardModuleForTesting as (next: never) => void,
  permissions: ((next: PermissionsSpec | null | undefined) =>
    setPermissionsModuleForTesting(next, {
      useAndroidFallback: next === undefined,
    })) as (next: never) => void,
  audio: setAudioModuleForTesting as (next: never) => void,
  datePicker: setDatePickerModuleForTesting as (next: never) => void,
  authSession: setAuthSessionModuleForTesting as (next: never) => void,
  webViewInfo: setWebViewInfoModuleForTesting as (next: never) => void,
  platformInfo: setPlatformInfoModuleForTesting as (next: never) => void,
  webSessions: setWebSessionsModuleForTesting as (next: never) => void,
  webData: setWebDataModuleForTesting as (next: never) => void,
  webBundles: setWebBundlesModuleForTesting as (next: never) => void,
  pageSnapshots: setPageSnapshotsModuleForTesting as (next: never) => void,
  pdfModule: setPdfModuleForTesting as (next: never) => void,
  audioRecorder: setAudioRecorderModuleForTesting as (next: never) => void,
  photoLibrary: setPhotoLibraryModuleForTesting as (next: never) => void,
  vectorInfo: setVectorInfoModuleForTesting as (next: never) => void,
  icons: setIconsModuleForTesting as (next: never) => void,
  images: setImagesModuleForTesting as (next: never) => void,
  safeArea: setSafeAreaModuleForTesting as (next: never) => void,
  accessibilitySettings: setAccessibilitySettingsModuleForTesting as (
    next: never,
  ) => void,
  crashReports: setCrashReportsModuleForTesting as (next: never) => void,
  dailyMetrics: setDailyMetricsModuleForTesting as (next: never) => void,
  appearance: setAppearanceModuleForTesting as (next: never) => void,
  screenCapture: setScreenCaptureModuleForTesting as (next: never) => void,
  imageMarkup: setImageMarkupModuleForTesting as (next: never) => void,
};

/** The module `mockPlatform({[key]: shape})` installs: null for `'absent'`, a fresh fake otherwise (to inspect or compose). */
export function fakeModule<S extends object>(
  key: ModuleKey,
  shape: ModuleShape<S>,
): object | null {
  if (shape === 'absent') return null;
  if (shape === 'old') return old(key);
  if (shape === 'current') return CURRENT[key]();
  return {...CURRENT[key](), ...shape};
}

/** Puts every module seam, native handle, capability and view probe back (the real binary's; in Jest, absent). */
export function resetPlatformForTesting(): void {
  restoreDoubles();
  setAssumedRevisionEpochForTesting(undefined);
  resetContractFeatureWarningsForTesting();
  (Object.keys(SETTERS) as ModuleKey[]).forEach(key =>
    SETTERS[key](undefined as never),
  );
  cryptoState = CRYPTO_SEED;
  networkListeners.clear();
  audioListeners.clear();
  audioTrackListeners.clear();
  audioTrackCalls.length = 0;
  audioLevelsListeners.clear();
  audioLevelScripts.clear();
  audioLevelBytes.clear();
  audioLastLevelBytes = null;
  audioLevelReads.clear();
  // Downloads still in flight settle as cancelled, so no awaiting test hangs on a fake that was restored.
  for (const entry of [...downloadsInFlight.values()])
    entry.finish({
      status: 'error',
      uri: '',
      name: entry.name,
      size: 0,
      mimeType: '',
      httpStatus: 0,
      reason: 'cancelled',
      message: 'The fake was restored',
    });
  downloadsInFlight.clear();
  downloadListeners.clear();
  // Renders still in flight settle as cancelled, so no awaiting test hangs on a fake that was restored.
  for (const finish of [...pdfRendersInFlight.values()]) finish('cancelled');
  pdfRendersInFlight.clear();
  pdfDocuments.clear();
  pdfRenderLog = [];
  resetAudioRecorderFake();
  for (const cancel of [...photoExportsInFlight.values()]) cancel();
  photoExportsInFlight.clear();
  photoExportLog = [];
  photoLibraryScript = NO_PHOTO_LIBRARY;
  photoLibraryGeneration = 0;
  photoChangeListeners.clear();
  photoProgressListeners.clear();
  networkState = DEFAULT_NETWORK;
  mockCookies = [];
  clipboardText = '';
  played = [];
  signInCallback = null;
  windowMetrics = MOCK_WINDOW_METRICS;
  accessibilitySettings = NO_ACCESSIBILITY_SETTINGS;
  accessibilitySettingsListeners.clear();
  crashReports = [];
  dailyMetricsPayload = null;
  appearanceSaved = 'system';
  appearanceRun = null;
  appearanceRunOnly = null;
  screenCaptureHeld = 0;
  imageMarkupNext = null;
  imageMarkupAsked = [];
  untrustedFetchScript.clear();
  untrustedFetchCalls.length = 0;
  permissionScript.clear();
  setNativeForTesting(undefined);
  resetHapticsForTesting();
  resetClipboardForTesting();
  resetUpdatesForTesting();
  resetIconsForTesting();
  resetIconViewRuntimeForTesting();
  resetImageViewRuntimeForTesting();
  resetLaunchMeasuresForTesting();
  runTestingReset();
  resetPlatformRegistryForTesting();
  setNavigationHostViewsForTesting(undefined);
  resetWarnings();
}

/** Every development warning the platform said so far (`warnOnce` keys and messages), in order. */
export function recordedWarnings(): readonly RecordedWarning[] {
  return recordedWarningsForTesting();
}

/** Every "token cannot reach the system control" warning said so far: control, token, platform and the reachable set. */
export function tokenReachWarnings(): readonly TokenReachWarning[] {
  return tokenReachWarningsForTesting();
}

/** Lets every development warning say itself again (`restore()` does this too). */
export function resetWarnings(): void {
  resetWarningsForTesting();
  resetTokenReachWarningsForTesting();
}

/** Forgets the token-reach warnings said, so each can say itself again. */
export function resetTokenReachWarnings(): void {
  resetWarnings();
}
export type {RecordedWarning, TokenReachWarning};

/** Scripts the native side for a test (see the file comment); call `restore()` in `afterEach`. */
export function mockPlatform(mocks: PlatformMocks): PlatformMock {
  // The `'current'` fakes are a binary of this package (revision epoch 1: every module at version 1, every named feature)
  // even where no platform info fake is installed to say so. An `'old'` module or a module shape of the test's own (its
  // own `version`) is an earlier binary (epoch 0: its numbers count as the earlier packages counted them).
  const moduleShapes = (Object.keys(mocks) as Array<keyof PlatformMocks>)
    .filter(
      key =>
        ![
          'native',
          'views',
          'capabilities',
          'linked',
          'contractFeatures',
          'platformInfo',
        ].includes(key),
    )
    .map(key => mocks[key]);
  const earlier = moduleShapes.some(
    shape => shape === 'old' || (typeof shape === 'object' && shape !== null),
  );
  setAssumedRevisionEpochForTesting(
    earlier ? 0 : REVISION_EPOCH,
    mocks.contractFeatures ?? CURRENT_CONTRACT_FEATURES,
  );
  // `native` first: a module key laid over the same handle wins.
  if (mocks.native !== undefined) setNativeForTesting(mocks.native);
  (Object.keys(mocks) as Array<keyof PlatformMocks>).forEach(key => {
    if (key === 'native') return;
    if (key === 'views') {
      Object.entries(mocks.views ?? {}).forEach(([name, registered]) =>
        setViewRegisteredForTesting(nativeViewName(name), registered),
      );
      return;
    }
    if (key === 'capabilities') {
      if (mocks.capabilities !== undefined)
        setCapabilityForTesting(mocks.capabilities);
      return;
    }
    // `linked` lays its capabilities constant over the platformInfo shape, so it is installed after (or instead of) that key.
    if (key === 'linked' || key === 'contractFeatures') return;
    const shape = mocks[key];
    if (shape === undefined) return;
    SETTERS[key](fakeModule(key, shape as ModuleShape<object>) as never);
  });
  if (mocks.linked !== undefined || mocks.contractFeatures !== undefined) {
    const base =
      mocks.linked !== undefined
        ? linkedPlatformInfo(mocks.platformInfo ?? 'current', mocks.linked)
        : (fakeModule(
            'platformInfo',
            mocks.platformInfo ?? 'current',
          ) as PlatformInfoSpec | null);
    const features = mocks.contractFeatures;
    setPlatformInfoModuleForTesting(
      base === null || features === undefined
        ? base
        : {
            ...base,
            getConstants: () => ({
              ...base.getConstants(),
              contractFeatures: [...new Set(features)].sort(),
            }),
          },
    );
  }
  return {restore: resetPlatformForTesting};
}

// ---- Deprecated: the library's plumbing, now on `/host` (and the public entry); the internal handle record ---------------
/** @deprecated Import `GestureOwnerView` from the package root. Removed in 0.8.0. */
export {GestureOwnerView} from '../GestureOwnerView';
/** @deprecated Import it from `/host`. Removed in 0.8.0. */
export {GestureOwnerStrategyContext} from '../GestureOwnerView';
export type {GestureOwnerViewProps} from '../GestureOwnerView';
/** @deprecated Import `GestureRootView` from the package root. Removed in 0.8.0. */
export {GestureRootView} from '../GestureRootView';
/** @deprecated Import `SystemMenuView` from the package root. Removed in 0.8.0. */
export {NativeSystemMenu} from '../menu/NativeSystemMenu';
/** @deprecated Import `PresentationHostView` from the package root. Removed in 0.8.0. */
export {NativePresentationHost} from '../presentation/NativePresentationHost';
/** @deprecated `CameraSimulation.scene` on `/simulation`. Removed in 0.8.0. */
export {simulatedScene} from '../camera/simulated';
/** @deprecated On `/host` (it was on `/internal`). Removed in 0.8.0. */
export {DEFAULT_PHOTO_TIMEOUT_MS} from '../camera/simulated';
/** @deprecated The library's file-picker engine plumbing (nothing outside the engine set reads it). Removed in 0.8.0. */
export {filePickerSources, pickFiles} from '../filePicker/filePicker';
/** @deprecated `pickerStartingValue` on `/host`. Removed in 0.8.0. */
export {startingValue} from '../datePicker/values';
/** @deprecated The library's system-menu plumbing (nothing outside the host reads it). Removed in 0.8.0. */
export {sfSymbolFor} from '../menu/symbols';
/** @deprecated Import `toNativeMenu` from `/host`. Removed in 0.8.0. */
export {toNativeMenu} from '../menu/toNative';
export type {NativeMenuJSON, NativeMenuJSONElement} from '../menu/toNative';
/** @deprecated Use `mockPlatform`'s module keys and `views`. Removed in 0.8.0. */
export {handles as nativeHandles, setNativeForTesting} from '../nativeHandles';
/** @deprecated The internal handle record leaves the test API; use `mockPlatform`'s keys. Removed in 0.8.0. */
export type {PlatformNative} from '../nativeTypes';
