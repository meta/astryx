// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * **Astryx packages only; lockstep, not semver.** `@astryxdesign/react-native/host` is the one non-app
 * entry: what the Astryx library (`@astryxdesign/react-native`'s `platform/hosts`) and the platform's capabilities
 * (`src/<capability>/`: camera, media, web, pdf, controls, preview) need beyond the public API. **Not for apps** (they use
 * `.`); these names change with the library's and the packages' needs — recorded in the CHANGELOG, without the
 * deprecation horizon the public entries promise. `scripts/check-platform-capabilities.mjs` fails when anything else
 * imports it.
 *
 * - Composition plumbing for the library: appearance, press slop, picker value helpers, the gesture-owner strategy, the
 *   Android haptic tables, swipe-row snaps, media state constants.
 * - The spec evolution rules' JavaScript half: `moduleVersion`, `hasModuleVersion` and the native-call helpers.
 * - The handle registry: a capability registers its native modules and views under its name
 *   (`registerCapabilityHandles`), reads them back with core's testing override laid over them (`capabilityHandles`),
 *   and registers the caches and module seams `/testing` resets and scripts (`registerTestingReset`,
 *   `registerTestingSeam`), so one `setNativeForTesting` / `mockPlatform` in core's `/testing` reaches every package.
 * - The native view names (probes) and the simulated camera's constants the camera package draws with.
 */
export {DEFAULT_PLATFORM_APPEARANCE, useNativeAppearance} from './appearance';
export {fallbackQueries as accessibilitySettingsFallbackQueries} from './accessibilitySettings/accessibilitySettings';
export type {NativeAppearance} from './appearance';
export {warnTokenCannotReach} from './theme/tokenReach';
export type {
  TokenReachWarning,
  WarnTokenCannotReachOptions,
} from './theme/tokenReach';
export {hasWarned, warnOnce} from './warnings';
export {PRESS_SLOP} from './controls/constants';
export {
  isInside as isPickerValueInside,
  startingValue as pickerStartingValue,
} from './datePicker/values';
export {GestureOwnerStrategyContext} from './GestureOwnerView';
export type {GestureOwnerStrategy} from './GestureOwnerView';
export {
  ANDROID_HAPTIC_CHAIN,
  ANDROID_HAPTIC_CONSTANTS,
} from './haptics/haptics';
export type {
  AndroidHapticConstant,
  AndroidHapticConstantName,
} from './haptics/haptics';
export {SWIPE_ROW_SNAP} from './gestures/types';
export {MEDIA_IDLE, MEDIA_UNAVAILABLE} from './media/types';
export {
  callNative,
  failed,
  failureFrom,
  hasMethod,
  list,
  num,
  str,
} from './nativeCall';
export type {RawResult} from './nativeCall';
export {hasModuleVersion, moduleVersion} from './modules';
export type {VersionedModule} from './modules';
export {
  capabilityHandles,
  handles,
  registerCapabilityHandles,
  registeredCapabilities,
  registerTestingReset,
  registerTestingSeam,
} from './nativeHandles';
export {
  CAMERA_VIEW_COMPONENT_NAME,
  DEFAULT_PHOTO_TIMEOUT_MS,
  SIMULATED_CAPABILITIES,
  SIMULATED_PHOTO_SIZE,
  simulatedScene,
} from './camera/simulated';
export {
  SIMULATED_CODE_DELAY_MS,
  SIMULATED_CODE_REPEAT_MS,
  simulatedCorners,
} from './camera/codes';
export {PDF_VIEW_COMPONENT_NAME} from './pdf/types';
export {PHOTO_THUMBNAIL_VIEW_COMPONENT_NAME} from './photos/types';
export {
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
  OVERLAY_WINDOW_HOST_COMPONENT_NAME,
  PREVIEW_HOST_COMPONENT_NAME,
} from './controls/names';
export {NATIVE_VIDEO_VIEW_NAME} from './media/types';
export {NATIVE_WEB_VIEW_NAME} from './web/types';
// ---- The library's seam names for the web view's props and handle (the same types as NativeWebViewProps/Handle) -----------
export type {WebEngineViewHandle, WebEngineViewProps} from './web/types';
export {canReadPermissions} from './permissions/permissions';
export {clearProjectDataInStorage} from './storage/storage';
// ---- Plumbing the library's system-menu host composes (moved here from `/testing`, which is mocks only) -----------------
export {toNativeMenu} from './menu/toNative';
export type {NativeMenuJSON, NativeMenuJSONElement} from './menu/toNative';
// ---- The platform layer's npm names (src/platform-packages.json), for tooling that follows a rename ---------------------
export {PLATFORM_PACKAGES, RESERVED_CAPABILITIES} from './capabilities';
export {absentViewFailure, useReportNoNativeView} from './absentView';
export {useRootTag} from './rootTag';
export type {AbsentViewProps} from './absentView';
// ---- The drawn sheets' sibling windows (the native modal host; internal) ---------------------------------------------
export {
  MODAL_HOST_NAME,
  isModalHostAvailable,
  lacksModalHost,
  modalWindowView,
} from './modal/ModalWindow';
export type {ModalWindowProps} from './modal/ModalWindow';
export {
  WINDOW_STATUS_BAR_NAME,
  WindowStatusBar,
  isWindowStatusBarAvailable,
  windowStatusBarProps,
} from './modal/WindowStatusBar';
export type {WindowStatusBarProps} from './modal/WindowStatusBar';
// ---- Navigation hosts: native names and the capability hint ------------------------------------------------------
export {
  HEADER_SLOT_NAME,
  /** @deprecated Use NAVIGATION_CAPABILITY_HINT. Removed in 0.8.0. */
  NAVIGATION_ANDROID_HINT,
  NAVIGATION_CAPABILITY_HINT,
  STACK_HOST_NAME,
  STACK_SCREEN_NAME,
  TAB_ACCESSORY_NAME,
  TAB_SCREEN_NAME,
  TABS_HOST_NAME,
} from './navigation/names';
