// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The platform core: what the package root (`@astryxdesign/react-native`) re-exports (one package). `./storage` and `./network`
 * carry the storage, files, network, cookie and client-identity objects; ./index.ts aggregates all of it for the
 * library's own imports. The platform package's public surface (README, "Public surface"). Everything here is API: the root provider and the
 * engine set the library consumes, this package's own components (the camera, the PDF view, the project host, the
 * touch shield), its objects for direct use (storage, secure storage, files, network, client identities, the file
 * picker, image codes), the result vocabulary every call answers with, and the capability probes.
 *
 * Test seams, simulation scaffolding and native names are deliberately not here:
 * `@astryxdesign/react-native/testing` scripts the native side in Jest, and
 * `@astryxdesign/react-native/simulation` holds the simulated camera's parts. The spec-rule checker
 * (scripts/check-spec-rules.mjs) fails on a test seam, a `SIMULATED_*` constant or a `*_NAME` constant exported here.
 */

// ---- Results and capabilities -----------------------------------------------------------------------------------------
export {
  ASTRYX_COMMON_REASONS,
  fail,
  isCancelled,
  isFailure,
  ok,
} from './result';
export type {
  AstryxCommonReason,
  AstryxFailure,
  AstryxResult,
  AstryxViewReason,
} from './result';
export type {AbsentViewProps} from './absentView';
export type {CapabilityLinkState} from './capabilityLink';
export type {AstryxCapability} from './capability';
export {AstryxPlatform} from './platform';
export type {
  AstryxCapabilityModules,
  AstryxCapabilityName,
  CameraCapabilityModule,
  ControlsCapabilityModule,
  CoreCapabilityModule,
  MediaCapabilityModule,
  MicrophoneCapabilityModule,
  NavigationCapabilityModule,
  NetworkCapabilityModule,
  PdfCapabilityModule,
  PhotosCapabilityModule,
  StorageCapabilityModule,
  WebCapabilityModule,
} from './capabilities';

// ---- Appearance, hosts and the gesture owner (what the library's AstryxAppRoot wires) --------------------------------
export {PlatformAppearanceProvider, usePlatformAppearance} from './appearance';
export type {
  ColorScheme,
  PlatformAppearance,
  PlatformAppearanceProviderProps,
} from './appearance';
export {
  createNativeSystemMenu,
  isAnySystemMenuOpen,
  isSystemMenuAvailable,
  nativeSystemMenu,
  NativeSystemMenu as SystemMenuView,
  useAnySystemMenuOpen,
} from './menu/NativeSystemMenu';
export type {
  SystemMenuAction,
  SystemMenuDescription,
  SystemMenuElement,
  SystemMenuGroup,
  SystemMenuHandle,
  SystemMenuHost,
  SystemMenuLoading,
  SystemMenuProps,
} from './menu/types';
export {
  isPresentationHostAvailable,
  nativePresentationHost,
  NativePresentationHost as PresentationHostView,
} from './presentation/NativePresentationHost';
export type {
  DismissReason,
  PresentationChoice,
  PresentationHost,
  PresentationHostProps,
  PresentationKind,
  SheetOptions,
} from './presentation/types';
export {
  createNativeActionSheet,
  nativeActionSheet,
} from './actionSheet/NativeActionSheet';
export type {
  ActionSheetDescription,
  ActionSheetHost,
  ActionSheetReason,
  ShowActionSheetResult,
} from './actionSheet/types';
export {GestureOwnerView, isGestureOwnerAvailable} from './GestureOwnerView';
export type {GestureOwnerViewProps} from './GestureOwnerView';
export type {
  BackGesture,
  GestureOwns,
  OwnerViewProps,
} from './gestureOwner/types';
export {BackGestureView} from './BackGestureView';
export type {BackGestureViewProps} from './BackGestureView';
export {GestureRootView, isGestureRootAvailable} from './GestureRootView';
export {isTouchShieldAvailable, TouchShieldView} from './TouchShieldView';
export type {TouchShieldViewProps} from './TouchShieldView';

// ---- Capability objects for direct use -----------------------------------------------------------------------------------
export {AstryxHaptics, HAPTIC_KINDS} from './haptics/haptics';
export type {
  AndroidHapticConstantName,
  AstryxHapticsApi,
  HapticKind,
  PlayHapticOptions,
} from './haptics/haptics';
export {AstryxClipboard} from './clipboard/clipboard';
export type {
  AstryxClipboardApi,
  ClipboardPattern,
  ClipboardReason,
  DetectPatternsResult,
  GetStringResult,
  SetStringResult,
} from './clipboard/clipboard';
export {AstryxFilePicker} from './filePicker/filePicker';
export type {AstryxFilePickerApi} from './filePicker/filePicker';
export {FILE_PICKER_SOURCES} from './filePicker/types';
export {parseAccept} from './filePicker/accept';
export type {AcceptPlan} from './filePicker/accept';
export type {
  FilePickerEvents,
  FilePickerMedia,
  FilePickerReason,
  FilePickerRequest,
  FilePickerSource,
  PickedFile,
  PickFilesResult,
} from './filePicker/types';
export type {
  AstryxDatePickerApi,
  DatePickerDialogWords,
  DatePickerReason,
  DatePickerViewHostProps,
  OpenDateRangeRequest,
  OpenDateRangeResult,
  OpenDateRequest,
  OpenDateResult,
  OpenTimeRequest,
  OpenTimeResult,
} from './datePicker/types';
export type {
  NativeDatePickerProps,
  NativeDateRangePickerProps,
  NativeDateRangeValue,
  NativePickerFeedback,
  NativePickerFieldState,
  NativePickerMode,
  NativePickerShared,
  NativePickerStyle,
  NativePickerWords,
} from './datePicker/types';
export type {
  AstryxAuthSessionApi,
  AuthSessionReason,
  CreatePkceResult,
  RedirectUriOptions,
  RedirectUriResult,
  SignInResult,
} from './web/types';
export type {
  AstryxAudioApi,
  AudioFeature,
  AudioInterruptionMode,
  AudioMode,
  AudioOutput,
  AudioOutputKind,
  AudioSessionEvent,
  AudioLevelsAbortSignal,
  AudioLevelsBytesSource,
  AudioLevelsOptions,
  AudioLevelsProgress,
  AudioLevelsReason,
  AudioLevelsResult,
  AudioPlayerHandle,
  MediaNowPlaying,
  MediaPlayer,
  MediaPlayerOptions,
  MediaQueue,
  MediaRepeatMode,
  MediaSource,
  OpenAudioResult,
} from './media/types';
export {
  AstryxPlatformInfo,
  PLATFORM_FEATURE_NAMES,
} from './platformInfo/platformInfo';
export {AstryxCrashReports} from './crashReports/crashReports';
export type {
  AstryxCrashReportsApi,
  CrashReport,
  CrashReportSource,
  CrashReportsClearResult,
  CrashReportsListResult,
  CrashTestKind,
} from './crashReports/crashReports';
export type {
  AstryxPlatformInfoApi,
  ContractFeature,
  PlatformAppInfo,
  PlatformBundleMeasure,
  PlatformBundleSizeResult,
  PlatformFeature,
  PlatformInfo,
  PlatformInfoResult,
  PlatformLaunchInfo,
  PlatformMeasureReason,
  PlatformMemoryMeasure,
  PlatformMemoryResult,
} from './platformInfo/platformInfo';
/** @deprecated Use `PlatformFeature`. Removed in 0.2.0. */
export type {PlatformFeatureName} from './platformInfo/platformInfo';
export type {
  AudioPlayerOptions,
  AudioSource,
  MediaErrorReason,
  MediaPauseReason,
  MediaState,
  MediaStatus,
  PictureInPictureState,
} from './media/types';

// ---- Safe area (react-native-safe-area-context's names; apps import them from the package root) -------------
export {
  initialWindowMetrics,
  SafeAreaFrameContext,
  SafeAreaInsetsContext,
  SafeAreaProvider,
  SafeAreaView,
  useSafeAreaFrame,
  useSafeAreaInsets,
} from './safeArea/index';
export type {
  Edge,
  EdgeInsets,
  EdgeMode,
  Edges,
  Metrics,
  Rect,
  SafeAreaProviderProps,
  SafeAreaViewProps,
} from './safeArea/index';
export {AstryxSafeArea} from './safeArea/safeArea';
export type {AstryxSafeAreaApi} from './safeArea/safeArea';
export {isSafeAreaProviderAvailable} from './safeArea/SafeAreaProvider';
export {isSafeAreaViewAvailable} from './safeArea/SafeAreaView';
export {
  isKeyboardDockAvailable,
  KeyboardDockView,
} from './keyboard/KeyboardDockView';
export type {
  KeyboardDockChange,
  KeyboardDockViewProps,
} from './keyboard/KeyboardDockView';

// ---- Accessibility settings (the system display settings drawn chrome follows, as native glass does) -----------------
export {
  AstryxAccessibilitySettings,
  DEFAULT_ACCESSIBILITY_SETTINGS,
  useAccessibilitySettings,
} from './accessibilitySettings/accessibilitySettings';
export type {
  AccessibilitySettings,
  AccessibilitySettingsReason,
  AccessibilitySettingsResult,
  AstryxAccessibilitySettingsApi,
} from './accessibilitySettings/accessibilitySettings';

// ---- Daily metrics (the system's own last day of measurements: MetricKit on iOS; on-device only) --------------------------
export {AstryxDailyMetrics} from './dailyMetrics/dailyMetrics';
export type {
  AstryxDailyMetricsApi,
  DailyMetrics,
  DailyMetricsReason,
  DailyMetricsResult,
} from './dailyMetrics/dailyMetrics';

// ---- Appearance override (the app's own light / dark choice, kept natively and applied before the first frame) -----------
export {AstryxAppearance} from './appearanceOverride/appearanceOverride';
export type {
  AppearanceOverride,
  AppearanceOverrideOptions,
  AppearanceOverrideReason,
  AppearanceOverrideResult,
  AstryxAppearanceApi,
} from './appearanceOverride/appearanceOverride';

// ---- Screen-capture block (Android FLAG_SECURE held for a restricted body; a no-op on iOS) -------------------------------
export {
  AstryxScreenCapture,
  usePreventCapture,
} from './screenCapture/screenCapture';
export type {
  AstryxScreenCaptureApi,
  ScreenCaptureFeature,
} from './screenCapture/screenCapture';

// ---- Image markup (draw on a PNG or JPEG, a new file in its own format; iOS) ------------------------------------------------
export {AstryxImageMarkup, markupImage} from './imageMarkup/imageMarkup';
export type {
  AstryxImageMarkupApi,
  ImageMarkupFeature,
  ImageMarkupReason,
  ImageMarkupRequest,
  ImageMarkupResult,
  MarkedUpImage,
} from './imageMarkup/imageMarkup';

// ---- Views for direct use ------------------------------------------------------------------------------------------------
export {isSymbolViewAvailable, SymbolView} from './symbols/SymbolView';
export type {
  SymbolEffect,
  SymbolEffectKind,
  SymbolViewProps,
  SymbolWeight,
} from './symbols/SymbolView';
export {
  isMaterialViewAvailable,
  MaterialView,
  supportsMaterialVariant,
} from './material/MaterialView';
export {
  GlassContainerView,
  isGlassContainerViewAvailable,
} from './material/GlassContainerView';
export type {GlassContainerViewProps} from './material/GlassContainerView';
export {
  isNativeScrollEdgeViewAvailable,
  NativeScrollEdgeView,
  supportsScrollEdgeEffects,
} from './material/NativeScrollEdgeView';
export type {
  NativeScrollEdgeViewProps,
  ScrollEdge,
  ScrollEdgeEffect,
} from './material/NativeScrollEdgeView';
export {
  isNativeGlassViewAvailable,
  isLiquidGlassAvailable,
  NativeGlassView,
} from './material/NativeGlassView';
export type {
  NativeGlassShape,
  NativeGlassViewProps,
} from './material/NativeGlassView';
export type {AccessibilityProps} from './accessibility';
export type {
  MaterialIntensity,
  MaterialVariant,
  MaterialViewProps,
} from './material/MaterialView';
export type {
  NativeButtonProps,
  NativeColorScheme,
  NativeKeyboardType,
  NativeTextFieldHandle,
  NativeTextFieldProps,
} from './controls/types';
export type {
  DragSnapAxis,
  DragSnapEdges,
  DragSnapLockedAxis,
  DragSnapMetrics,
  DragSnapState,
  NativeDragSnapHandle,
  NativeDragSnapProps,
  NativeSwipeRowHandle,
  NativeSwipeRowProps,
  NativeZoomPagerHandle,
  NativeZoomPagerProps,
  SwipeRowMetrics,
  SwipeRowSide,
  SwipeRowSnap,
  ZoomDismissDirections,
  ZoomPagerMetrics,
  ZoomPoint,
  ZoomSize,
  ZoomState,
} from './gestures/types';
export type {NativeVideoViewHandle, NativeVideoViewProps} from './media/types';
export {isNativeIconViewAvailable, NativeIconView} from './icons/IconView';
export type {NativeIconViewProps} from './icons/IconView';
export {AstryxIcons} from './icons/icons';
export type {
  AstryxIconsApi,
  IconsReason,
  PrefetchIconsRequest,
  PrefetchIconsResult,
} from './icons/icons';
export {
  isNativeDragItemViewAvailable,
  isNativeDropZoneViewAvailable,
  NativeDragItemView,
  NativeDropZoneView,
} from './dragDrop/DragDrop';
export type {
  DragEndInfo,
  DragOperationName,
  DropLocationInfo,
  DropPerformInfo,
  NativeDragItemViewProps,
  NativeDropZoneViewProps,
} from './dragDrop/DragDrop';
export {
  isNativeSelectableTextViewAvailable,
  NativeSelectableTextView,
} from './selectableText/SelectableTextView';
export type {
  NativeSelectableTextViewHandle,
  NativeSelectableTextViewProps,
  SelectableTextErrorReason,
  SelectableTextLinkInfo,
} from './selectableText/SelectableTextView';
export type {
  SelectableTextBlock,
  SelectableTextBlockRole,
  SelectableTextContent,
  SelectableTextRun,
  SelectableTextSelection,
  SelectedBlockRange,
} from './selectableText/content';
export {
  AstryxVectorInfo,
  isNativeVectorViewAvailable,
  NativeVectorView,
  VECTOR_MAX_NESTING,
} from './vector';
export type {
  AstryxVectorInfoApi,
  NativeVectorViewProps,
  VectorScene,
  VectorSceneGroup,
  VectorSceneNode,
  VectorScenePaint,
  VectorSceneShape,
  VectorSceneStop,
  VectorViewErrorReason,
} from './vector';
export type {
  AuthSessionPkce,
  AuthSessionRequest,
  NativeWebViewFailure,
  NativeWebViewHandle,
  NativeWebViewProps,
  NativeWebViewSource,
  WebContentError,
  WebContentErrorReason,
  WebContentHeightEvent,
  WebContentSource,
  WebHtmlSource,
  WebLoadEvent,
  WebLoadStartEvent,
  WebMessageEvent,
  WebNavigationBlockedEvent,
  WebNavigationBlockedReason,
  WebOpenExternalEvent,
  WebProgressEvent,
  WebSessionCookie,
  WebSessionOptions,
  WebSessionProp,
  WebViewFeature,
} from './web/types';
export type {
  AstryxWebSessionsApi,
  AstryxWebViewInfoApi,
  WebSessionCreateOptions,
  WebSessionCreateResult,
  WebSessionRemoveResult,
  WebSessionsReason,
} from './web/types';

// ---- Components ----------------------------------------------------------------------------------------------------------
export type {
  CameraCapabilities,
  CameraCaptureReason,
  CameraCodesScannedEvent,
  CameraFacing,
  CameraFlash,
  CameraMode,
  CameraPhoto,
  CameraReason,
  CameraRecordingStop,
  CameraRecordReason,
  CameraSimulationOptions,
  CameraStatus,
  CameraStatusChangeEvent,
  CameraTapToFocusEvent,
  CameraVideo,
  CameraViewHandle,
  CameraViewProps,
  CameraZoomChangeEvent,
  RecordVideoOptions,
  RecordVideoResult,
  TakePhotoOptions,
  TakePhotoResult,
} from './camera/types';
export {
  CODE_TYPES,
  codeBounds,
  codesFromEvent,
  createCodeDetector,
} from './camera/codes';
export type {
  CodeDetectorOptions,
  CodePoint,
  CodeType,
  ScannedCode,
  ScanRegion,
  SimulatedCode,
} from './camera/codes';
export type {
  AstryxBarcodeApi,
  BarcodeReason,
  DecodeImageRequest,
  DecodeImageResult,
  ImageCode,
} from './camera/types';
export type {
  AstryxAudioRecorderApi,
  AudioRecorderFailure,
  AudioRecorderPermission,
  AudioRecorderPermissionResult,
  AudioRecorderReason,
  AudioRecording,
  AudioRecordingChangeReason,
  AudioRecordingFile,
  AudioRecordingFormat,
  AudioRecordingLevel,
  AudioRecordingOptions,
  AudioRecordingPreset,
  AudioRecordingResult,
  AudioRecordingStartResult,
  AudioRecordingState,
  AudioRecordingStatus,
  AudioRecordingStopResult,
} from './microphone/types';
export type {
  AstryxPdfModuleApi,
  PdfAbortSignal,
  PdfDocumentReason,
  PdfFindNavigatorResult,
  PdfFindOptions,
  PdfFindReason,
  PdfFindResult,
  PdfFindState,
  PdfPageChangeEvent,
  PdfPagePicture,
  PdfRenderPageFailure,
  PdfRenderPageOptions,
  PdfRenderPageReason,
  PdfRenderPageResult,
  PdfSource,
  PdfViewHandle,
  PdfViewProps,
  PdfViewReason,
} from './pdf/types';
export type {
  AstryxPhotoLibraryApi,
  ExportedPhoto,
  ExportPhotosOptions,
  ExportPhotosResult,
  ListPhotosOptions,
  PhotoAbortSignal,
  PhotoAccess,
  PhotoAccessResult,
  PhotoAccessState,
  PhotoAsset,
  PhotoExport,
  PhotoExportItemFailure,
  PhotoExportItemReason,
  PhotoExportProgressEvent,
  PhotoLibraryChangeEvent,
  PhotoLibraryReason,
  PhotoMediaType,
  PhotoPage,
  PhotoPageResult,
  PhotoThumbnailProps,
  PhotoThumbnailReason,
} from './photos/types';

// ---- Objects for direct use ----------------------------------------------------------------------------------------------
export {
  AstryxPermissions,
  PERMISSION_NAMES,
  useCameraPermission,
  useMicrophonePermission,
  usePermission,
} from './permissions/permissions';
export type {
  AstryxPermissionsApi,
  CameraPermissionHook,
  MicrophonePermissionHook,
  PermissionChange,
  PermissionHook,
  PermissionInfo,
  PermissionName,
  PermissionResult,
  PermissionsReason,
  PermissionStatus,
} from './permissions/permissions';

// ---- Deprecated (the names before the consolidated API review; every alias is removed in 0.2.0) ---------------------------
export {useRootTagDeprecated as useRootTag} from './rootTag';
export type {CameraError, CameraErrorCode} from './camera/types';
export type {
  ImageDecodeResult,
  ImageDecodeUnavailableReason,
} from './camera/types';
export type {PdfViewErrorReason} from './pdf/types';
export {isNativeGestureOwnerAvailable} from './GestureOwnerView';
export {isNativeGestureRootAvailable} from './GestureRootView';
export {isNativeTouchShieldAvailable} from './TouchShieldView';
export {isNativeSystemMenuAvailable} from './menu/NativeSystemMenu';
export {isNativePresentationAvailable} from './presentation/NativePresentationHost';
