// Copyright (c) Meta Platforms, Inc. and affiliates.

// Root-barrel exports of src/platform (rn-library.md section 3.4): what an app uses. The seams a host implements
// (hosts, engines, gesture owners, inspector internals) are in ./seam, reached through the
// `@astryxdesign/react-native/host` subpath (internal); the root barrel still re-exports the older ones, deprecated, for
// one build. A seam name exported here too is public at the root (R7 lets it be imported there). Everything else is
// library-internal (scripts/platform-entry-internal.json lists what the deprecated `./platform` entry still carries).
export {InsetsProvider, useChromeInsets, useInsets} from './insets';
export type {Insets4, InsetsProviderProps} from './insets';
export {MIN_TOUCH_TARGET, PRESS_SLOP} from './constants';
// Android back consumers (router-free): overlays and app code register; a router reads it for `backEnabled`.
export {BackRegistry, useBackHandler} from './backRegistry';
// Where a floating control sits (a glass IconButton over content): the bar inset and the display-corner-concentric inset.
export {
  concentricInset,
  DISPLAY_CORNER_RADIUS_DP,
  FLOATING_CONTROL_DP,
  floatingBarInset,
  useFloatingInsets,
} from './floatingInsets';
export type {FloatingInsets} from './floatingInsets';
// The platform preferences an app configures and the hooks it calls the platform through (src/platform/capabilities;
// the components call the platform layer's objects and views directly).
export {
  AstryxCapabilitiesProvider,
  CAPABILITY_NAMES,
  CHROME_GLASS_TINT_ALPHA,
  chromeGlassTint,
  COPY_CONFIRMATION_MS,
  FILE_PICKER_SOURCES,
  GlassGroup,
  GlassSurface,
  HAPTIC_MOMENTS,
  MaterialBackdrop,
  MaterialGroup,
  MaterialSurface,
  PLATFORM_STATUS_NAMES,
  PlatformSymbol,
  SYMBOL_NAMES,
  useCapabilities,
  useCapabilityStatus,
  useClipboard,
  useCopy,
  useAuthSession,
  useFilePicker,
  usePlatformStatus,
  useComponentRevision,
  useGlassPaint,
  useSurfaceMaterial,
  useWebViewSupports,
} from './capabilities';
export type {
  AstryxCapabilitiesProviderProps,
  AuthSession,
  AuthSessionPkce,
  AuthSessionRequest,
  AuthSessionResult,
  AuthSessionUnavailableReason,
  CapabilitiesState,
  CapabilityName,
  CapabilityStatus,
  Clipboard,
  CopyAction,
  CopyFailure,
  CopyStatus,
  FilePicker,
  FilePickerMedia,
  FilePickerSource,
  GlassGroupProps,
  GlassOpaqueReason,
  GlassPaint,
  GlassPaintOptions,
  GlassPaintState,
  GlassSurfaceProps,
  HapticMoment,
  IconSource,
  IconSourcePreference,
  MaterialBackdropProps,
  MaterialIntensity,
  MaterialGroupProps,
  MaterialSurfaceProps,
  MaterialVariant,
  PickedFile,
  PlatformStatus,
  PlatformStatusName,
  UseComponentRevisionOptions,
  PlatformSymbolName,
  PlatformSymbolProps,
  SurfaceMaterial,
  NativeWebViewFailure,
  NativeWebViewSource,
  WebContentError,
  WebContentErrorReason,
  WebContentSource,
  WebSessionCookie,
  WebSessionOptions,
  WebViewFeature,
  WebNavigationBlockedReason,
} from './capabilities';
// Native control presentation an app chooses (`presentation` on inline controls, the provider's `nativePresentation`).
export {NATIVE_CONTROL_NAMES} from './presentation';
export type {
  ControlPresentation,
  NativeControlName,
  NativePresentationPreference,
} from './presentation';
// Media playback an app uses (platform/media): a headless player over the platform's `AstryxAudio` and `VideoView`.
export {
  PLAYBACK_RATES,
  formatPlaybackTime,
  useAudioPlayer,
  useVideoPlayer,
} from './media';
export type {
  MediaPauseReason,
  AudioPlayerOptions,
  AudioSource,
  MediaPlayerOptions,
  MediaSource,
  MediaState,
  MediaStatus,
  MediaPlayerControls,
  PictureInPictureState,
  VideoPlayerControls,
  VideoViewBinding,
} from './media';
// The one app root (platform/AppRoot): native slot → host services → AstryxProvider → insets → layers → navigation slot.
export {AstryxAppRoot} from './AppRoot';
export type {AstryxAppRootProps, AstryxAppRootSlot} from './AppRoot';
// Host services (platform/hostServices): logging, flags, analytics, links, sharing and performance marks a host fills.
export {
  DEFAULT_HOST_SERVICES,
  HostServicesProvider,
  mergeHostServices,
  useHostServices,
} from './hostServices';
export type {
  HostAnalytics,
  HostAnalyticsParams,
  HostFlags,
  HostLinks,
  HostLogData,
  HostLogger,
  HostPerformance,
  HostServices,
  HostServicesInput,
  HostServicesProviderProps,
  HostShare,
  HostShareContent,
  HostShareResult,
} from './hostServices';
// Performance marks (platform/performance): standard User Timing entries `astryx.<area>.<metric>` the library and the
// router emit while an app records them (`AstryxPerformance.start()` or `usePerformanceMarks()`).
export {
  ASTRYX_PERFORMANCE_AREAS,
  ASTRYX_PERFORMANCE_METRICS,
  AstryxPerformance,
} from './performance/marks';
export type {
  AstryxPerformanceArea,
  AstryxPerformanceDetail,
  AstryxPerformanceDetailValue,
  AstryxPerformanceDump,
  AstryxPerformanceEntry,
  AstryxPerformanceMetric,
  AstryxPerformanceOptions,
  AstryxPerformanceRuntime,
} from './performance/marks';
export {usePerformanceMarks} from './performance/usePerformanceMarks';
export type {PerformanceMarksState} from './performance/usePerformanceMarks';
// The chrome scroll source (platform/chromeScroll): one per screen, router-free.
export {
  CHROME_SCROLL_SLOP,
  ChromeScrollProvider,
  chromeScrollEvent,
  createChromeScroll,
  hideOnScroll,
  scrollTargetId,
  useChromeScroll,
  useChromeScrollSource,
  useChromeScrollState,
  useProvidedChromeScroll,
} from './chromeScroll';
export type {
  ChromeScroll,
  ChromeScrollDirection,
  ChromeScrollMeasurable,
  ChromeScrollProps,
  ChromeScrollProviderProps,
  ChromeScrollSourceProps,
  ChromeScrollState,
  ChromeScrollViewport,
  UseChromeScrollOptions,
} from './chromeScroll';
// One nav chrome description for both render paths (platform/chromeConfig).
export {
  chromeToSystemBars,
  defineChrome,
  systemBarItem,
  systemBarMenu,
} from './chromeConfig';
export type {
  ChromeConfig,
  ChromeHeaderConfig,
  ChromeHeaderSearch,
  ChromeTabBarConfig,
  ResolvedChromeConfig,
  SystemBarIcon,
  SystemBarItem,
  SystemBarMenu,
  SystemBarMenuRow,
  SystemBars,
  SystemBarsScreen,
} from './chromeConfig';
// The software keyboard (platform/keyboard).
export {
  useKeyboardCurve,
  useKeyboardFrame,
  useKeyboardInset,
  useKeyboardOverlap,
} from './keyboard';
export type {KeyboardFrame, KeyboardOverlapMode} from './keyboard';
export {createHaptics, useHaptics} from './haptics';
export type {CreateHapticsOptions, Haptics} from './haptics';
// The component inspector an app opts into (src/platform/inspect; docs/showcase/inspector.md).
export {InspectProvider, useInspectRegistry, useIsInspecting} from './inspect';
export type {
  InspectProviderProps,
  InspectRegistry,
  InspectSnapshotItem,
} from './inspect';

// The native platform's core (one package; platform/src/core.ts): the root barrel re-exports it. The library's
// own names above win where both declare one (AstryxNativeProvider, VideoView, WebView: decision P20's fold list).
export * from '../../platform/src/core';

// Promoted from the deprecated `./platform` entry (0.1.x): what apps built on it used, now public at the root.
// Pressing: the library's Pressable (React Native's, driven by the shared press controller), the controller for a custom
// press target (Text), and the press fills the components draw.
export {AnimatedPressable, Pressable} from './Pressable';
export type {PressableProps} from './Pressable';
export {textPressProps, usePressControl} from './pressController';
export type {
  ControlledPressProps,
  PressCancelReason,
  PressControl,
  PressHandlers,
  PressRect,
} from './pressController';
export {LONG_PRESS_MS} from './constants';
export {usePressFeedback} from './usePressFeedback';
export type {PressFeedback, PressFeedbackShape} from './usePressFeedback';
export {useRowPressFeedback} from './useRowPressFeedback';
export type {
  CornerRadii,
  RowPressableProps,
  RowPressFeedback,
} from './useRowPressFeedback';
// Motion and the system settings a layout follows (Reduce Motion, screen readers, large text).
export {useMotion} from './useMotion';
export type {Motion} from './useMotion';
export {
  STACK_AT_TEXT_SCALE,
  useAccessibilityServiceEnabled,
  useAssistiveTechnologyEnabled,
  useScreenReaderEnabled,
  useStackAtLargeText,
} from './useSystemSettings';
// Touch targets, shadows, and the top of a composer docked at the bottom (a floating control keeps above it).
export {useHitSlopLayout} from './hitTarget';
export {shadowStyle} from './shadowStyle';
export {
  BottomAccessoryProvider,
  useBottomAccessoryTop,
} from './bottomAccessory';
// The app root's system menu component (its `nativeHosts.systemMenuHost`, or a test's), null where menus stay drawn:
// a custom trigger the menu components cannot carry renders as its children with `SystemMenuProps` (`menu`,
// `trigger`, `onSelect`, `onUnavailable`, a `ref` for the `SystemMenuHandle`) and falls back to a drawn surface on null
// (platform README, System menu).
export {useSystemMenuHost} from './systemMenu';
// Drag ownership: the one declaration a component makes for a drag that starts on it (platform/dragOwner).
export {useDragOwner} from './dragOwner';
export type {
  DragOwner,
  DragOwnerFrameProps,
  DragOwnerOptions,
} from './dragOwner';
export {ownsFrom, useOwnerFrameComponent} from './gestureOwnerView';
export type {OwnerViewComponent} from './gestureOwnerView';
// The key of the touch a drag began with (`touchKey(startEvent)`): what an owned drag claims it by (`registry.claim(key, owner)`).
export {touchKey} from './gestureOwner';
export type {GestureDirection, GestureTouchKey} from './gestureOwner';
// The platform's drag-and-snap view and its rules (platform/gestures/dragSnap).
export {
  DRAG_SNAP_FREE,
  dragSnapBand,
  dragSnapRelease,
  useDragSnapAccessibility,
  useNativeDragSnap,
} from './gestures';
export type {
  DragSnapAccessibilityOptions,
  DragSnapAccessibilityProps,
  DragSnapRelease,
  DragSnapThresholdEvent,
} from './gestures';
// The platform's zoomable pager and the zoom and pager rules a drawn pager over it uses (platform/gestures/zoomPager).
export {
  dismissDragY,
  doubleTapZoom,
  pagerDrag,
  pagerRelease,
  pagerStripAt,
  panPageTurn,
  pinchAnchor,
  pinchZoom,
  useNativeZoomPager,
  verticalRelease,
  ZOOM_DECELERATION_RATES,
  zoomBounds,
  zoomGlideStart,
  zoomGlideStep,
  zoomPagerMode,
  zoomPan,
  zoomSettle,
} from './gestures';
export type {ZoomDismissAxis, ZoomGlideAxis} from './gestures';
