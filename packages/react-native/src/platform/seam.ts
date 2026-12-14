// Copyright (c) Meta Platforms, Inc. and affiliates.

// The seams a host composes with (`@astryxdesign/react-native/platform`): native hosts (presentation, system menu,
// action sheet), the library's platform composition (the haptic moment table, the symbol names, the native controls and
// their props, the platform's gesture views and media objects as the components read them), gesture owners,
// scroll-to-reveal, the calling surface and the inspector's internals. The platform package
// (@astryxdesign/react-native) is what they call; an app does not need them.
export {
  createGestureOwnerRegistry,
  dragDirection,
  GestureOwnerContext,
  GestureOwnerProvider,
  touchKey,
  useGestureOwner,
  useGestureOwnerRegistry,
} from './gestureOwner';
export type {
  GestureClaimant,
  GestureDirection,
  GestureOwner,
  GestureOwnerBinding,
  GestureOwnerRegistry,
  GestureTouchKey,
} from './gestureOwner';
export {
  DefaultOwnerView,
  GestureOwnerViewProvider,
  useOwnerViewComponent,
} from './gestureOwnerView';
export type {
  GestureOwns,
  OwnerViewComponent,
  OwnerViewProps,
} from './gestureOwnerView';
export {useDragOwner, useScrollGestureOwner} from './dragOwner';
export type {
  DragOwner,
  DragOwnerFrameProps,
  DragOwnerOptions,
  ScrollGestureOwner,
} from './dragOwner';
// The library's platform composition (capabilities/): the haptic moment table, the symbol names, the platform status probes,
// the web view as the components read it.
export {
  androidHapticChain,
  hapticEvent,
  hapticKindFor,
} from './capabilities/hapticMap';
export {HAPTIC_KINDS} from '../../platform/src/haptics/haptics';
export {iconSetScale, iconSetUris, prefetchIconSet} from './capabilities/icons';
export {iconSourceFor, usePlatformEnabled} from './capabilities/context';
export {webViewAvailable, useNativeWebView} from './capabilities/useWebView';
export {
  isPlatformStatusEnabled,
  platformStatus,
  probePlatform,
} from './capabilities/status';
export {
  MATERIAL_TRANSLUCENT_ALPHA,
  translucentFill,
} from './capabilities/MaterialSurface.styles';
export {
  platformSymbolFor,
  usePlatformSymbolName,
  useSymbolViewProps,
} from './capabilities/PlatformSymbol';
export {platformSymbolName} from './capabilities/symbolNames';
export type {
  AndroidHapticConstant,
  FilePickerEvents,
  FilePickerRequest,
  GlassShape,
  GlassViewProps,
  HapticEvent,
  HapticKind,
  HapticOutcome,
  HapticRequest,
  MaterialViewProps, // ScrollEdgeEffect is the platform's (exported at the root with NativeScrollEdgeView).
  ScrollEdgeProps,
  SurfacePaint,
  SymbolEffect,
  SymbolEffectKind,
  SymbolWeight,
  NativeWebViewHandle,
  NativeWebViewProps,
  WebEngineViewHandle,
  WebEngineViewProps,
  WebNavigationBlockedReason,
  WebViewFeature,
} from './capabilities';
// Native control presentation (src/platform/presentation): resolution and the props a native control receives.
export {
  DEFAULT_NATIVE_PRESENTATION,
  mergeNativePresentation,
  providerPresentation,
} from './presentation/state';
export {isNativeControlAvailable} from './hosts/controls';
export {
  resetPresentationWarnings,
  resolvePresentation,
  useNativeControl,
  useNativePresentationStatus,
  usePresentation,
} from './presentation/usePresentation';
export type {
  NativeButtonHostProps,
  NativeColorScheme,
  NativeControlComponents,
  NativeControlPropsMap,
  NativeControlStatus,
  NativeDatePickerProps,
  NativeDateRangePickerProps,
  NativeDateRangeValue,
  NativeKeyboardType,
  NativePickerFeedback,
  NativePickerFieldState,
  NativePickerMode,
  NativePickerStyle,
  NativePickerWords,
  NativePresentationState,
  NativeTextInputHandle,
  NativeTextInputProps,
  PresentationFallback,
  PresentationResolution,
  ResolvedPresentation,
  ResolvePresentationOptions,
  SeamPresentation,
} from './presentation';
// Media playback (src/platform/media): the platform's `AstryxAudio` and `NativeVideoView` as the players read them.
export {
  mediaPackage,
  nativeAudio,
  nativeVideoView,
  videoViewAvailable,
} from './media/native';
export {useMediaPlayer, useNativeAudio} from './media/useAudioPlayer';
export {useNativeVideoView} from './media/useVideoPlayer';
export type {
  NativeVideoViewHandle,
  NativeVideoViewProps,
  PictureInPictureState,
} from './media';
// Native interaction primitives (src/platform/gestures): the platform's gesture views, the swipe row first.
export {
  isNativeGestureAvailable,
  nativeDragSnapView,
  nativeSwipeRowView,
  nativeZoomPagerView,
} from './gestures/native';
export {SWIPE_ROW_SNAP} from '../../platform/src/gestures/types';
export {useNativeSwipeRow} from './gestures/useNativeSwipeRow';
export type {
  NativeGesturePrimitive,
  NativeSwipeRowHandle,
  NativeSwipeRowProps,
  SwipeRowMetrics,
  SwipeRowSide,
  SwipeRowSnap,
} from './gestures';
// Part 2, drag-and-snap (src/platform/gestures/dragSnap): the host and the rules both platforms implement.
export {
  DRAG_SNAP_FREE,
  DRAG_SNAP_UNBOUNDED,
  dragSnapBand,
  dragSnapHandoff,
  dragSnapRelease,
  dragSnapRubber,
  useDragSnapAccessibility,
  useNativeDragSnap,
} from './gestures/dragSnap';
export type {
  DragSnapAccessibilityOptions,
  DragSnapAccessibilityProps,
} from './gestures';
export type {
  DragSnapAxis,
  DragSnapEdges,
  DragSnapLockedAxis,
  DragSnapMetrics,
  DragSnapRelease,
  DragSnapState,
  DragSnapThresholdEvent,
  NativeDragSnapHandle,
  NativeDragSnapProps,
} from './gestures';
// Part 4, drag and drop (src/platform/gestures/dragDrop): the hosts and the rules the native views, the drawn drag and the lists share.
export {
  autoScrollStep,
  DRAG_AUTO_SCROLL_EDGE,
  DRAG_AUTO_SCROLL_MAX_STEP,
  DRAG_LIFT_DELAY_MS,
  DRAG_LIFT_SLOP,
  insertionIndex,
  landingIndex,
  useNativeDragDrop,
  zoneAccepts,
} from './gestures/dragDrop';
export type {
  DragEnd,
  DragOperation,
  DropLocation,
  DropOperation,
  DropPerform,
  NativeDragDrop,
  NativeDragItemProps,
  NativeDropZoneProps,
} from './gestures';
// Part 3, the zoomable pager (src/platform/gestures/zoomPager): the host and the rules both platforms and the drawn pager share.
export {
  dismissAxisOf,
  dismissDragX,
  dismissDragY,
  dismissProgressOf,
  dismissRelease,
  doubleTapZoom,
  pagerDrag,
  pagerRelease,
  pagerStripAt,
  panPageTurn,
  pinchAnchor,
  pinchZoom,
  useNativeZoomPager,
  useZoomPagerDoubleTapCenters,
  useZoomPagerGlide,
  useZoomPagerTwoFingerPan,
  verticalRelease,
  ZOOM_DECELERATION_RATES,
  ZOOM_GLIDE_SPRING,
  ZOOM_GLIDE_STOP,
  ZOOM_PAGER_GLIDE_REVISION,
  zoomBounds,
  zoomClamp,
  zoomGlideStart,
  zoomGlideStep,
  zoomPagerMode,
  zoomPan,
  zoomRubber,
  zoomSettle,
} from './gestures/zoomPager';
export type {
  NativeZoomPagerHandle,
  NativeZoomPagerProps,
  ZoomDismissAxis,
  ZoomGlideAxis,
  ZoomDismissDirections,
  ZoomPagerMetrics,
  ZoomPoint,
  ZoomSize,
  ZoomState,
} from './gestures';
// The calling surface (platform/surface): the root tag a native host presents over.
export {useSurfaceRootTag} from './surface';
// Keyboard geometry and scroll-to-reveal (scroll owners install a RevealScroller so anchored pickers rise above it).
export {
  dockedFrame,
  keyboardFrame,
  keyboardLayoutAnimation,
  KeyboardOverlapModeProvider,
  nativeSheetKeyboardOverlapMode,
  NO_KEYBOARD,
  useKeyboardOverlapMode,
} from './keyboard';
export type {KeyboardOverlapModeProviderProps} from './keyboard';
export {
  REVEAL_MARGIN,
  revealShift,
  RevealScrollerProvider,
  useRevealScroller,
  useRevealScrollerContext,
} from './keyboardReveal';
export type {RevealScroller, RevealScrollerOwner} from './keyboardReveal';
// Native hosts.
export {
  ActionSheetHostContext,
  ActionSheetProvider,
  useActionSheetHost,
} from './actionSheet';
export type {ActionSheetDescription, ActionSheetHost} from './actionSheet';
export {SystemMenuProvider, useSystemMenuHost} from './systemMenu';
export type {
  SystemMenuAction,
  SystemMenuDescription,
  SystemMenuElement,
  SystemMenuGroup,
  SystemMenuHandle,
  SystemMenuHost,
  SystemMenuLoading,
  SystemMenuProps,
} from './systemMenu';
export {
  PresentationHostContext,
  PresentationHostProvider,
  selectPresentation,
  usePresentationHost,
} from './presentationHost';
export type {
  DismissReason,
  PresentationChoice,
  PresentationHost,
  PresentationHostProps,
  PresentationKind,
  SheetOptions,
} from './presentationHost';
// The inspector's internals: the registry, measurement and the Astryx Preview bridge.
export {
  carryInspect,
  createInspectRegistry,
  INSPECT_NO_HOST,
  inspectProps,
  inspectTag,
  withInspectRef,
} from './inspect/registry';
export {
  INSPECT_BRIDGE_MODULE,
  INSPECT_BRIDGE_VERSION,
  INSPECT_HOST_GLOBAL,
  parseInspectBridgeMessage,
} from './inspect/previewBridge';
export {InspectSuppress, useInspectable} from './inspect/InspectProvider';
export {
  isHostHidden,
  isInUnfocusedScreen,
  isOnScreen,
  measureInspectables,
} from './inspect/measure';
export type {
  HiddenCache,
  InspectBounds,
  InspectBridgeMessage,
  MeasureOptions,
  InspectHost,
  InspectPropValue,
  InspectRegistration,
  InspectTarget,
} from './inspect';

// ---- The platform's native hosts (W1: the library depends on @astryxdesign/react-native) ----------------
// AstryxAppRoot renders NativeHostsProvider by default; a tree on AstryxProvider alone adds it. The Astryx vocabulary —
// moments, icon names, the date-picker sheet — stays on this side (hosts/controls.tsx); the platform's API is neutral.
// The first build's names (AstryxNativeProvider, AstryxNativeRoot, createAstryxNativeRoot) stay for one build.
export {NativeHostsProvider} from './hosts/NativeHostsProvider';
export type {NativeHostsProviderProps} from './hosts/NativeHostsProvider';
export {
  astryxSystemMenuHost,
  createAstryxSystemMenuHost,
  SF_SYMBOL_DEFAULTS,
} from './hosts/systemMenuHost';
export {NativeGestureOwnerProvider} from './hosts/NativeGestureOwnerProvider';
export {NativePresentationProvider} from './hosts/NativePresentationProvider';
export {PlatformAppearanceBridge} from './hosts/appearance';
export {
  controlsPackage,
  DATE_PICKER_CONTROLS,
  datePickerVersion,
  isDatePickerAvailable,
  nativeControl,
} from './hosts/controls';
