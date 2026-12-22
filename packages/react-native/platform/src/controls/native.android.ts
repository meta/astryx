// Copyright (c) Meta Platforms, Inc. and affiliates.

// The controls package's native handles on Android: the controls, the Material picker dialogs and the gesture primitives.
import NativeButton from '../specs/controls/AstryxNativeButtonNativeComponent';
import NativeTextField, {
  Commands as NativeTextFieldCommands,
} from '../specs/controls/AstryxNativeTextFieldNativeComponent';
import SwipeRow, {
  Commands as SwipeRowCommands,
} from '../specs/controls/AstryxSwipeRowNativeComponent';
import DragSnap, {
  Commands as DragSnapCommands,
} from '../specs/controls/AstryxDragSnapNativeComponent';
import ZoomPager, {
  Commands as ZoomPagerCommands,
} from '../specs/controls/AstryxZoomPagerNativeComponent';
import PanZoomView, {
  Commands as PanZoomViewCommands,
} from '../specs/controls/AstryxPanZoomViewNativeComponent';
import PinchScaleView from '../specs/controls/AstryxPinchScaleViewNativeComponent';
import datePicker from '../specs/controls/NativeAstryxDatePicker';
import type {ControlsHandles} from './handles';

export const native: ControlsHandles = {
  NativeButton,
  NativeSlider: null,
  NativeSliderCommands: null,
  NativePasteControl: null,
  NativeSegmentedControl: null,
  NativeSegmentedControlCommands: null,
  NativeTextField,
  NativeTextFieldCommands,
  DatePickerView: null,
  datePicker: datePicker ?? null,
  SwipeRow,
  SwipeRowCommands,
  DragSnap,
  DragSnapCommands,
  ZoomPager,
  ZoomPagerCommands,
  PanZoomView,
  PanZoomViewCommands,
  PinchScaleView,
};
