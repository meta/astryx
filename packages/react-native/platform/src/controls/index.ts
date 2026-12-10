// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `@astryxdesign/react-native/controls`: the native controls (`NativeButton`, `NativeTextField`, `NativeSlider`, `NativeSegmentedControl`, `NativePasteControl`), the
 * date pickers (`AstryxDatePicker` and the Android picker fields; the iOS UIDatePicker view the library's date-picker
 * sheet hosts) and the native-driver gesture primitives (`SwipeRowView`, `DragSnapView`, `ZoomPagerView`, `PanZoomView`, `PinchScaleView`). Installing
 * this package is the opt-in that adds Material 3 on Android; its types live in core (`@astryxdesign/react-native`), and the library
 * reaches it through `AstryxPlatform.capability('controls')`.
 *
 * Joining here when they merge: drag and drop (`AstryxDragSource` / `AstryxDropTarget`) and the vector view.
 */
export {isNativeButtonAvailable, NativeButton} from './NativeButton';
export {isNativeSliderAvailable, NativeSlider} from './NativeSlider';
export {
  isNativePasteControlAvailable,
  NativePasteControl,
} from './NativePasteControl';
export {
  isNativeSegmentedControlAvailable,
  NativeSegmentedControl,
} from './NativeSegmentedControl';
export {isNativeTextFieldAvailable, NativeTextField} from './NativeTextInput';
export {
  AstryxDatePicker,
  datePickerView,
  isDatePickerViewAvailable,
} from './datePicker';
export {
  AndroidDatePicker,
  AndroidDateRangePicker,
  isAndroidDatePickerAvailable,
} from './AndroidDatePicker';
export {isSwipeRowViewAvailable, SwipeRowView} from './NativeSwipeRow';
export {DragSnapView, isDragSnapViewAvailable} from './NativeDragSnap';
export {isZoomPagerViewAvailable, ZoomPagerView} from './NativeZoomPager';
export {isPanZoomViewAvailable, PanZoomView} from './NativePanZoom';
export {isPinchScaleViewAvailable, PinchScaleView} from './NativePinchScale';
// The entry's types, as the other capability entries re-export theirs (they are declared in core and on the root entry).
export type {
  ControlsCapabilityModule,
  NativeButtonProps,
  NativeSliderProps,
  NativePasteControlProps,
  NativePasteDisplayMode,
  NativePasteType,
  NativePasteValue,
  NativeSegment,
  NativeSegmentedControlProps,
  NativeColorScheme,
  NativeKeyboardType,
  NativeTextFieldHandle,
  NativeTextFieldProps,
} from '../index';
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
} from '../index';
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
} from '../index';
export type {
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
} from '../index';
export type {
  PanZoomAnimateOptions,
  PanZoomAnimationEndEvent,
  PanZoomCamera,
  PanZoomCameraChangeEvent,
  PanZoomCameraChangeReason,
  PanZoomCameraValues,
  PanZoomEasing,
  PanZoomTapEvent,
  PanZoomViewHandle,
  PanZoomViewProps,
  PinchScaleBeginEvent,
  PinchScaleEndEvent,
  PinchScaleValues,
  PinchScaleViewProps,
} from '../index';
// ---- Drag and drop (joins here when it merges) ----
// ---- Vector drawing (joins here when it merges) ----

// The whole entry, checked against core's `ControlsCapabilityModule` (what `AstryxPlatform.capability('controls')` answers).
import {isNativeButtonAvailable, NativeButton} from './NativeButton';
import {isNativeSliderAvailable, NativeSlider} from './NativeSlider';
import {
  isNativePasteControlAvailable,
  NativePasteControl,
} from './NativePasteControl';
import {
  isNativeSegmentedControlAvailable,
  NativeSegmentedControl,
} from './NativeSegmentedControl';
import {isNativeTextFieldAvailable, NativeTextField} from './NativeTextInput';
import {
  AstryxDatePicker,
  datePickerView,
  isDatePickerViewAvailable,
} from './datePicker';
import {
  AndroidDatePicker,
  AndroidDateRangePicker,
  isAndroidDatePickerAvailable,
} from './AndroidDatePicker';
import {isSwipeRowViewAvailable, SwipeRowView} from './NativeSwipeRow';
import {DragSnapView, isDragSnapViewAvailable} from './NativeDragSnap';
import {isZoomPagerViewAvailable, ZoomPagerView} from './NativeZoomPager';
import {isPanZoomViewAvailable, PanZoomView} from './NativePanZoom';
import {isPinchScaleViewAvailable, PinchScaleView} from './NativePinchScale';
import type {ControlsCapabilityModule} from '../index';

export default {
  NativeButton,
  isNativeButtonAvailable,
  NativeSlider,
  isNativeSliderAvailable,
  NativePasteControl,
  isNativePasteControlAvailable,
  NativeSegmentedControl,
  isNativeSegmentedControlAvailable,
  NativeTextField,
  isNativeTextFieldAvailable,
  AstryxDatePicker,
  datePickerView,
  isDatePickerViewAvailable,
  AndroidDatePicker,
  AndroidDateRangePicker,
  isAndroidDatePickerAvailable,
  SwipeRowView,
  isSwipeRowViewAvailable,
  DragSnapView,
  isDragSnapViewAvailable,
  ZoomPagerView,
  isZoomPagerViewAvailable,
  PanZoomView,
  isPanZoomViewAvailable,
  PinchScaleView,
  isPinchScaleViewAvailable,
} satisfies ControlsCapabilityModule;
