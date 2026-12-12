// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The typed test doubles: one `mock<Noun>()` per public object of the package and one `mock<Entry>Capability()` per
 * capability entry (README, "Testing"). The lesson they take: an app's tests program against the package's typed
 * interfaces (`Astryx<Noun>Api`, `<Entry>CapabilityModule`), never against the native wire (`mockPlatform`'s
 * `Partial<Spec>` scripts the native module; these script the object).
 *
 * `mock<Noun>(overrides?)`:
 * - installs the object's current in-memory native fake (what `mockPlatform({<module>: 'current'})` installs — one
 *   store per test, deterministic, the existing emitters and scripts keep working: `emitNetworkState`,
 *   `emitMediaState`, `emitPermissionChange`, `emitDownloadProgress`, `scriptSignIn`, `scriptPermission`,
 *   `scriptWindowMetrics`, `playedHaptics`, `setMockCookieNames`);
 * - lays `overrides` — methods typed by the object's own interface — over the live object, so the app code under test,
 *   which imports that object, sees them (`mockStorage({set: async () => fail('no-space')})`);
 * - returns the object typed as its interface. `restore()` / `resetPlatformForTesting()` puts the methods and the
 *   module back.
 *
 * `mock<Entry>Capability(overrides?)` installs every fake an entry's objects and views read (`linked` for the opt-in
 * ones) and returns the entry — its objects, views and probes by export name — typed as its `<Entry>CapabilityModule`;
 * the contract suites (contracts/) take exactly that.
 */
import type {
  AstryxCapabilityModules,
  AstryxCapabilityName,
  CameraCapabilityModule,
  ControlsCapabilityModule,
  CoreCapabilityModule,
  MediaCapabilityModule,
  MicrophoneCapabilityModule,
  NetworkCapabilityModule,
  PdfCapabilityModule,
  PhotosCapabilityModule,
  StorageCapabilityModule,
  UpdatesCapabilityModule,
  WebCapabilityModule,
} from '../capabilities';
import type {AstryxAccessibilitySettingsApi} from '../accessibilitySettings/accessibilitySettings';
import type {AstryxCrashReportsApi} from '../crashReports/crashReports';
import type {AstryxAppearanceApi} from '../appearanceOverride/appearanceOverride';
import type {AstryxScreenCaptureApi} from '../screenCapture/screenCapture';
import type {AstryxImageMarkupApi} from '../imageMarkup/imageMarkup';
import type {AstryxDailyMetricsApi} from '../dailyMetrics/dailyMetrics';
import type {AstryxClipboardApi} from '../clipboard/clipboard';
import type {AstryxCryptoApi} from '../crypto/crypto';
import type {AstryxFilePickerApi} from '../filePicker/filePicker';
import type {AstryxHapticsApi} from '../haptics/haptics';
import type {AstryxIconsApi} from '../icons/icons';
import type {AstryxClientIdentityApi} from '../identity/identity';
import type {AstryxCookiesApi} from '../network/cookies';
import type {AstryxNetworkApi} from '../network/network';
import type {AstryxPermissionsApi} from '../permissions/permissions';
import type {AstryxPlatformInfoApi} from '../platformInfo/platformInfo';
import type {AstryxSafeAreaApi} from '../safeArea/safeArea';
import type {AstryxFilesApi} from '../storage/files';
import type {
  AstryxSecureStorageApi,
  AstryxStorageApi,
} from '../storage/storage';
import type {AstryxUpdatesApi} from '../updates/updates';
import type {AstryxVectorInfoApi} from '../vector/vectorInfo';
import type {AstryxBarcodeApi} from '../camera/types';
import type {AstryxDatePickerApi} from '../datePicker/types';
import type {AstryxAudioApi} from '../media/types';
import type {AstryxAudioRecorderApi} from '../microphone/types';
import type {AstryxPdfModuleApi} from '../pdf/types';
import type {AstryxPhotoLibraryApi} from '../photos/types';
import type {
  AstryxAuthSessionApi,
  AstryxPageSnapshotsApi,
  AstryxWebBundlesApi,
  AstryxWebDataApi,
  AstryxWebSessionsApi,
  AstryxWebViewInfoApi,
} from '../web/types';
import type {NavigationHostsApi} from '../navigation/types';
import {AstryxPlatform} from '../platform';
import {AstryxAccessibilitySettings} from '../accessibilitySettings/accessibilitySettings';
import {AstryxCrashReports} from '../crashReports/crashReports';
import {AstryxAppearance} from '../appearanceOverride/appearanceOverride';
import {AstryxScreenCapture} from '../screenCapture/screenCapture';
import {AstryxImageMarkup} from '../imageMarkup/imageMarkup';
import {AstryxDailyMetrics} from '../dailyMetrics/dailyMetrics';
import {AstryxClipboard} from '../clipboard/clipboard';
import {AstryxCrypto} from '../crypto/crypto';
import {AstryxFilePicker} from '../filePicker/filePicker';
import {AstryxHaptics} from '../haptics/haptics';
import {AstryxIcons} from '../icons/icons';
import {AstryxClientIdentity} from '../identity/identity';
import {AstryxCookies} from '../network/cookies';
import {AstryxNetwork} from '../network/network';
import {AstryxPermissions} from '../permissions/permissions';
import {AstryxPlatformInfo} from '../platformInfo/platformInfo';
import {AstryxSafeArea} from '../safeArea/safeArea';
import {AstryxFiles} from '../storage/files';
import {AstryxSecureStorage, AstryxStorage} from '../storage/storage';
import {AstryxUpdates} from '../updates/updates';
import {AstryxVectorInfo} from '../vector/vectorInfo';
import {
  LINKABLE_CAPABILITIES,
  mockPlatform,
  setPdfDocumentTextForTesting,
} from './index';
import type {PlatformMocks} from './index';
import {mockNavigationHosts} from './navigationHosts';
import {navigationHostOverrides} from '../overrides/navigationHosts';

// ---- The override seam ---------------------------------------------------------------------------------------------------
type Overridden = {
  readonly target: object;
  readonly key: string;
  readonly descriptor: PropertyDescriptor | undefined;
};
const overridden: Overridden[] = [];

/** Lays `overrides` over the live object's members (a defined value replaces, `undefined` leaves the original); remembered for `restoreDoubles`. */
function lay<A extends object>(
  object: A,
  overrides: Partial<A> | undefined,
): A {
  for (const key of Object.keys(overrides ?? {})) {
    const value = (overrides as Record<string, unknown>)[key];
    if (value === undefined) continue;
    overridden.push({
      target: object,
      key,
      descriptor: Object.getOwnPropertyDescriptor(object, key),
    });
    Object.defineProperty(object, key, {
      value,
      configurable: true,
      enumerable: true,
      writable: true,
    });
  }
  return object;
}

/** Puts every member a `mock<Noun>()` override replaced back (part of `resetPlatformForTesting`). */
export function restoreDoubles(): void {
  for (const {target, key, descriptor} of overridden.reverse()) {
    if (descriptor === undefined)
      delete (target as Record<string, unknown>)[key];
    else Object.defineProperty(target, key, descriptor);
  }
  overridden.length = 0;
}

function double<A extends object>(
  object: A,
  mocks: PlatformMocks,
  overrides?: Partial<A>,
): A {
  mockPlatform(mocks);
  return lay(object, overrides);
}

// ---- Core's objects (`.`) ----------------------------------------------------------------------------------------------------
/** `AstryxHaptics` over the current haptics fake: every kind plays and is recorded (`playedHaptics()`). */
export const mockHaptics = (
  overrides?: Partial<AstryxHapticsApi>,
): AstryxHapticsApi => double(AstryxHaptics, {haptics: 'current'}, overrides);
/** `AstryxClipboard` over the current clipboard fake: one string, empty at first. */
export const mockClipboard = (
  overrides?: Partial<AstryxClipboardApi>,
): AstryxClipboardApi =>
  double(AstryxClipboard, {clipboard: 'current'}, overrides);
/** `AstryxFilePicker` over the current file-picker fake: `photos` and `files` sources, every pick cancelled unless overridden. */
export const mockFilePicker = (
  overrides?: Partial<AstryxFilePickerApi>,
): AstryxFilePickerApi =>
  double(AstryxFilePicker, {filePicker: 'current'}, overrides);
/** `AstryxPermissions` over the current permissions fake: `undetermined` with hardware until `scriptPermission` or `emitPermissionChange`. */
export const mockPermissions = (
  overrides?: Partial<AstryxPermissionsApi>,
): AstryxPermissionsApi =>
  double(AstryxPermissions, {permissions: 'current'}, overrides);
/** `AstryxPlatformInfo` over the current platform-info fake: an app at `0.0.0`, no features, every capability linked. */
export const mockPlatformInfo = (
  overrides?: Partial<AstryxPlatformInfoApi>,
): AstryxPlatformInfoApi =>
  double(AstryxPlatformInfo, {platformInfo: 'current'}, overrides);
/** `AstryxIcons` over the current icon-cache fake: every prefetch loads, the cache reports empty. */
export const mockIcons = (
  overrides?: Partial<AstryxIconsApi>,
): AstryxIconsApi => double(AstryxIcons, {icons: 'current'}, overrides);
/** `AstryxVectorInfo` over the current vector-report fake: reads every scene version this JavaScript writes. */
export const mockVectorInfo = (
  overrides?: Partial<AstryxVectorInfoApi>,
): AstryxVectorInfoApi =>
  double(AstryxVectorInfo, {vectorInfo: 'current'}, overrides);
/** `AstryxSafeArea` over the current safe-area fake: an iPhone with a Dynamic Island in portrait until `scriptWindowMetrics`. */
export const mockSafeArea = (
  overrides?: Partial<AstryxSafeAreaApi>,
): AstryxSafeAreaApi =>
  double(AstryxSafeArea, {safeArea: 'current'}, overrides);
/** `AstryxAccessibilitySettings` over the current settings fake: every setting off until `scriptAccessibilitySettings`. */
export const mockAccessibilitySettings = (
  overrides?: Partial<AstryxAccessibilitySettingsApi>,
): AstryxAccessibilitySettingsApi =>
  double(
    AstryxAccessibilitySettings,
    {accessibilitySettings: 'current'},
    overrides,
  );
/** `AstryxCrashReports` over the current crash-reports fake: enabled, no reports until `scriptCrashReports`. */
export const mockCrashReports = (
  overrides?: Partial<AstryxCrashReportsApi>,
): AstryxCrashReportsApi =>
  double(AstryxCrashReports, {crashReports: 'current'}, overrides);
/** `AstryxDailyMetrics` over the current daily-metrics fake: no payload yet until `scriptDailyMetrics`. */
export const mockDailyMetrics = (
  overrides?: Partial<AstryxDailyMetricsApi>,
): AstryxDailyMetricsApi =>
  double(AstryxDailyMetrics, {dailyMetrics: 'current'}, overrides);
/** `AstryxAppearance` over the current appearance fake: nothing saved ('system') until `setOverride` or `scriptAppearanceOverride`. */
export const mockAppearance = (
  overrides?: Partial<AstryxAppearanceApi>,
): AstryxAppearanceApi =>
  double(AstryxAppearance, {appearance: 'current'}, overrides);
/** `AstryxScreenCapture` over the current screen-capture fake: holds counted in memory (`screenCaptureHolds()`); `supports` follows `Platform.OS`. */
export const mockScreenCapture = (
  overrides?: Partial<AstryxScreenCaptureApi>,
): AstryxScreenCaptureApi =>
  double(AstryxScreenCapture, {screenCapture: 'current'}, overrides);
/** `AstryxImageMarkup` over the current image markup fake: no UI; each flow saves at once (`scriptImageMarkup` sets the next answer, `imageMarkupRequests()` lists the URLs asked); `supports` follows `Platform.OS`. */
export const mockImageMarkup = (
  overrides?: Partial<AstryxImageMarkupApi>,
): AstryxImageMarkupApi =>
  double(AstryxImageMarkup, {imageMarkup: 'current'}, overrides);

// ---- `./storage` ----------------------------------------------------------------------------------------------------------------
/** `AstryxStorage` over the current storage fake: an in-memory map in the `app` namespace. */
export const mockStorage = (
  overrides?: Partial<AstryxStorageApi>,
): AstryxStorageApi => double(AstryxStorage, {storage: 'current'}, overrides);
/** `AstryxSecureStorage` over the current secure-storage fake: an in-memory map (no Keychain, no user presence). */
export const mockSecureStorage = (
  overrides?: Partial<AstryxSecureStorageApi>,
): AstryxSecureStorageApi =>
  double(AstryxSecureStorage, {secureStorage: 'current'}, overrides);
/** `AstryxFiles` over the current files fake: an in-memory cache with listing and trim; downloads in flight until the next macrotask (`emitDownloadProgress`, `pendingDownloads`). */
export const mockFiles = (
  overrides?: Partial<AstryxFilesApi>,
): AstryxFilesApi => double(AstryxFiles, {files: 'current'}, overrides);

// ---- `./updates` ----------------------------------------------------------------------------------------------------------------
/** `AstryxUpdates` over the current storage and platform-info fakes: no provider until `registerProvider`, nothing dismissed. */
export const mockUpdates = (
  overrides?: Partial<AstryxUpdatesApi>,
): AstryxUpdatesApi =>
  double(
    AstryxUpdates,
    {storage: 'current', platformInfo: 'current'},
    overrides,
  );

// ---- `./network` ----------------------------------------------------------------------------------------------------------------
/** `AstryxNetwork` over the current network fake: Wi-Fi, unmetered, until `emitNetworkState`. */
export const mockNetwork = (
  overrides?: Partial<AstryxNetworkApi>,
): AstryxNetworkApi => double(AstryxNetwork, {network: 'current'}, overrides);
/** `AstryxCookies` over the current network fake (Network 4): one jar for every URL, `setMockCookieNames` seeds it. */
export const mockCookies = (
  overrides?: Partial<AstryxCookiesApi>,
): AstryxCookiesApi => double(AstryxCookies, {network: 'current'}, overrides);
/** `AstryxClientIdentity` over the current identity fake: software keys, a fixed CSR and signature, no certificates, a device (not a simulator). */
export const mockClientIdentity = (
  overrides?: Partial<AstryxClientIdentityApi>,
): AstryxClientIdentityApi =>
  double(AstryxClientIdentity, {clientIdentity: 'current'}, overrides);
/** `AstryxCrypto` over the current crypto fake: a seeded generator, so bytes and UUIDs repeat run to run (`restore()` reseeds). */
export const mockCrypto = (
  overrides?: Partial<AstryxCryptoApi>,
): AstryxCryptoApi => double(AstryxCrypto, {crypto: 'current'}, overrides);

// ---- The opt-in capabilities' objects (loaded through `AstryxPlatform.capability`, as the library does) -------------------------
/** The capability's entry, or a thrown error where its JavaScript cannot load (`mockPlatform({capabilities: {camera: null}})`). */
function entry<N extends AstryxCapabilityName>(
  name: N,
): AstryxCapabilityModules[N] {
  const loaded = AstryxPlatform.capability(name);
  if (loaded === null)
    throw new Error(
      `The ${name} capability's JavaScript did not load (scripted absent?); nothing to double`,
    );
  return loaded;
}

/** `AstryxBarcode` (`./camera`) over the current decoder fake: finds no codes. */
export const mockBarcode = (
  overrides?: Partial<AstryxBarcodeApi>,
): AstryxBarcodeApi =>
  double(entry('camera').AstryxBarcode, {barcode: 'current'}, overrides);
/** `AstryxAudio` (`./media`) over the current audio fake: players open, `emitMediaState` delivers their state. */
export const mockAudio = (
  overrides?: Partial<AstryxAudioApi>,
): AstryxAudioApi =>
  double(entry('media').AstryxAudio, {audio: 'current'}, overrides);
/** `AstryxAuthSession` (`./web`) over the current sign-in fake: `cancelled` until `scriptSignIn(url)`. */
export const mockAuthSession = (
  overrides?: Partial<AstryxAuthSessionApi>,
): AstryxAuthSessionApi =>
  double(entry('web').AstryxAuthSession, {authSession: 'current'}, overrides);
/** `AstryxWebViewInfo` (`./web`) over the current feature-report fake: today's web view revision, every feature it has. */
export const mockWebViewInfo = (
  overrides?: Partial<AstryxWebViewInfoApi>,
): AstryxWebViewInfoApi =>
  double(entry('web').AstryxWebViewInfo, {webViewInfo: 'current'}, overrides);
/** `AstryxWebSessions` (`./web`) over the current sessions fake: ids `web-session-<n>`. */
export const mockWebSessions = (
  overrides?: Partial<AstryxWebSessionsApi>,
): AstryxWebSessionsApi =>
  double(entry('web').AstryxWebSessions, {webSessions: 'current'}, overrides);
/** `AstryxWebData` (`./web`) over the current web data fake: every clear and policy is `ok` and recorded (`webDataState()`). */
export const mockWebData = (
  overrides?: Partial<AstryxWebDataApi>,
): AstryxWebDataApi =>
  double(entry('web').AstryxWebData, {webData: 'current'}, overrides);
/** `AstryxWebBundles` (`./web`) over the current bundled-folders fake: any valid name registers, every answer is `ok` and recorded (`webBundlesState()`); `emitWebBundleRequest` scripts a page's request. */
export const mockWebBundles = (
  overrides?: Partial<AstryxWebBundlesApi>,
): AstryxWebBundlesApi =>
  double(entry('web').AstryxWebBundles, {webBundles: 'current'}, overrides);
/** `AstryxPageSnapshots` (`./web`) over the current snapshot fake: available, every capture `ok` with a deterministic cache name and recorded (`pageSnapshotsState()`); a page with nothing to draw is `isBlank`. */
export const mockPageSnapshots = (
  overrides?: Partial<AstryxPageSnapshotsApi>,
): AstryxPageSnapshotsApi =>
  double(
    entry('web').AstryxPageSnapshots,
    {pageSnapshots: 'current'},
    overrides,
  );
/** `AstryxPdfModule` (`./pdf`) over the current PDF fake: the documents `scriptPdfDocument` scripted open (US Letter pages), any other is `missing-file`; renders are recorded (`pdfRenders()`). */
export const mockPdfModule = (
  overrides?: Partial<AstryxPdfModuleApi>,
): AstryxPdfModuleApi =>
  double(entry('pdf').AstryxPdfModule, {pdfModule: 'current'}, overrides);
/** `AstryxAudioRecorder` (`./microphone`) over the current recorder fake: a microphone whose permission is `undetermined` (a request grants), recordings that move as `emitRecordingLevels` / `emitRecordingState` say (`audioRecordings()`). */
export const mockAudioRecorder = (
  overrides?: Partial<AstryxAudioRecorderApi>,
): AstryxAudioRecorderApi =>
  double(
    entry('microphone').AstryxAudioRecorder,
    {audioRecorder: 'current'},
    overrides,
  );
/** `AstryxPhotoLibrary` (`./photos`) over the current photo library fake: the library `scriptPhotoLibrary` scripted (default `full` access, no assets); exports recorded (`photoExports()`). */
export const mockPhotoLibrary = (
  overrides?: Partial<AstryxPhotoLibraryApi>,
): AstryxPhotoLibraryApi =>
  double(
    entry('photos').AstryxPhotoLibrary,
    {photoLibrary: 'current'},
    overrides,
  );
/** `AstryxDatePicker` (`./controls`) over the current dialogs fake: each request resolves its own value (the probe is Android-only). */
export const mockDatePicker = (
  overrides?: Partial<AstryxDatePickerApi>,
): AstryxDatePickerApi =>
  double(
    entry('controls').AstryxDatePicker,
    {datePicker: 'current'},
    overrides,
  );

// ---- The entries ------------------------------------------------------------------------------------------------------------------
/** Every opt-in capability linked (the platform info the link state reads): what `mock<Entry>Capability` installs first. */
const allLinked = (): PlatformMocks => ({linked: LINKABLE_CAPABILITIES});

/** Core's capability objects (the root entry's `Astryx<Noun>` objects outside `./storage` and `./network`), each over its current fake. */
export function mockCoreCapability(
  overrides?: Partial<CoreCapabilityModule>,
): CoreCapabilityModule {
  mockPlatform(allLinked());
  const core: CoreCapabilityModule = {
    AstryxHaptics: mockHaptics(),
    AstryxClipboard: mockClipboard(),
    AstryxFilePicker: mockFilePicker(),
    AstryxPermissions: mockPermissions(),
    AstryxPlatformInfo: mockPlatformInfo(),
    AstryxIcons: mockIcons(),
    AstryxVectorInfo: mockVectorInfo(),
    AstryxSafeArea: mockSafeArea(),
    AstryxAccessibilitySettings: mockAccessibilitySettings(),
    AstryxCrashReports: mockCrashReports(),
    AstryxDailyMetrics: mockDailyMetrics(),
    AstryxAppearance: mockAppearance(),
    AstryxScreenCapture: mockScreenCapture(),
    AstryxImageMarkup: mockImageMarkup(),
  };
  return {...core, ...overrides};
}

/** The `./storage` entry over its current fakes. */
export function mockStorageCapability(
  overrides?: Partial<StorageCapabilityModule>,
): StorageCapabilityModule {
  const storage: StorageCapabilityModule = {
    AstryxStorage: mockStorage(),
    AstryxSecureStorage: mockSecureStorage(),
    AstryxFiles: mockFiles(),
  };
  return {...storage, ...overrides};
}

/** The `./updates` entry over its current fakes (storage, platform info). */
export function mockUpdatesCapability(
  overrides?: Partial<UpdatesCapabilityModule>,
): UpdatesCapabilityModule {
  const updates: UpdatesCapabilityModule = {AstryxUpdates: mockUpdates()};
  return {...updates, ...overrides};
}

/** The `./network` entry over its current fakes. */
export function mockNetworkCapability(
  overrides?: Partial<NetworkCapabilityModule>,
): NetworkCapabilityModule {
  const network: NetworkCapabilityModule = {
    AstryxNetwork: mockNetwork(),
    AstryxCookies: mockCookies(),
    AstryxClientIdentity: mockClientIdentity(),
    AstryxCrypto: mockCrypto(),
  };
  return {...network, ...overrides};
}

/** The `./camera` entry: its view registered, its decoder over the current fake, the capability linked. */
export function mockCameraCapability(
  overrides?: Partial<CameraCapabilityModule>,
): CameraCapabilityModule {
  mockPlatform({...allLinked(), views: {CameraView: true}});
  mockBarcode();
  return {...entry('camera'), ...overrides};
}

/** The `./media` entry: its video view registered, its audio over the current fake, the capability linked. */
export function mockMediaCapability(
  overrides?: Partial<MediaCapabilityModule>,
): MediaCapabilityModule {
  mockPlatform({...allLinked(), views: {NativeVideoView: true}});
  mockAudio();
  return {...entry('media'), ...overrides};
}

/** The `./web` entry: its web view registered, sign-in, the feature report and sessions over their current fakes, the capability linked. */
export function mockWebCapability(
  overrides?: Partial<WebCapabilityModule>,
): WebCapabilityModule {
  mockPlatform({...allLinked(), views: {NativeWebView: true}});
  mockAuthSession();
  mockWebViewInfo();
  mockWebSessions();
  mockWebData();
  mockWebBundles();
  mockPageSnapshots();
  return {...entry('web'), ...overrides};
}

/**
 * The `./pdf` entry: its view registered, its module over the current PDF fake, the view's find over the scripted
 * documents' `pageText` (`setPdfDocumentTextForTesting`), the capability linked.
 */
export function mockPdfCapability(
  overrides?: Partial<PdfCapabilityModule>,
): PdfCapabilityModule {
  mockPlatform({...allLinked(), views: {PdfView: true}});
  mockPdfModule();
  setPdfDocumentTextForTesting();
  return {...entry('pdf'), ...overrides};
}

/** The `./microphone` entry: its recorder over the current fake, the capability linked. */
export function mockMicrophoneCapability(
  overrides?: Partial<MicrophoneCapabilityModule>,
): MicrophoneCapabilityModule {
  mockPlatform(allLinked());
  mockAudioRecorder();
  return {...entry('microphone'), ...overrides};
}

/** The `./photos` entry: its thumbnail view registered, its library over the current photo library fake, the capability linked. */
export function mockPhotosCapability(
  overrides?: Partial<PhotosCapabilityModule>,
): PhotosCapabilityModule {
  mockPlatform({...allLinked(), views: {PhotoThumbnail: true}});
  mockPhotoLibrary();
  return {...entry('photos'), ...overrides};
}

/** The `./controls` entry: every control view registered, the date-picker dialogs over the current fake, the capability linked. */
export function mockControlsCapability(
  overrides?: Partial<ControlsCapabilityModule>,
): ControlsCapabilityModule {
  mockPlatform({
    ...allLinked(),
    views: {
      NativeButton: true,
      NativeSlider: true,
      NativePasteControl: true,
      NativeSegmentedControl: true,
      NativeTextField: true,
      DatePickerView: true,
      SwipeRowView: true,
      DragSnapView: true,
      ZoomPagerView: true,
      PanZoomView: true,
      PinchScaleView: true,
    },
  });
  mockDatePicker();
  return {...entry('controls'), ...overrides};
}

/**
 * The navigation hosts (`/host`'s `isStackHostAvailable`, `stackHostViews`, …) over `mockNavigationHosts()`'s JavaScript
 * stand-ins: both hosts available, their views the stand-ins. A controller a test already made (`mockNavigationHosts()`)
 * is kept; otherwise one is installed with its defaults.
 */
export function mockNavigationCapability(
  overrides?: Partial<NavigationHostsApi>,
): NavigationHostsApi {
  if (
    navigationHostOverrides.stack === undefined &&
    navigationHostOverrides.tabs === undefined
  )
    mockNavigationHosts();
  const hosts: NavigationHostsApi = {
    isStackHostAvailable: () =>
      (navigationHostOverrides.stack ?? null) !== null,
    isTabsHostAvailable: () => (navigationHostOverrides.tabs ?? null) !== null,
    stackHostViews: () => navigationHostOverrides.stack ?? null,
    tabsHostViews: () => navigationHostOverrides.tabs ?? null,
  };
  return {...hosts, ...overrides};
}
