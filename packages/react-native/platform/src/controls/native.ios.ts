// Copyright (c) Meta Platforms, Inc. and affiliates.

// The controls package's native handles on iOS: the controls (Button, TextField, SegmentedControl), the UIDatePicker view and the gesture primitives.
import NativeButton from '../specs/controls/AstryxNativeButtonNativeComponent';
import NativeSlider, {
  Commands as NativeSliderCommands,
} from '../specs/controls/AstryxNativeSliderNativeComponent';
import NativeSegmentedControl, {
  Commands as NativeSegmentedControlCommands,
} from '../specs/controls/AstryxSegmentedControlNativeComponent';
import NativePasteControl from '../specs/controls/AstryxPasteControlNativeComponent';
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
import DatePickerView from '../specs/controls/AstryxDatePickerNativeComponent';
import type {ControlsHandles} from './handles';

export const native: ControlsHandles = {
  NativeButton,
  NativeSlider,
  NativeSliderCommands,
  NativeSegmentedControl,
  NativeSegmentedControlCommands,
  NativePasteControl,
  NativeTextField,
  NativeTextFieldCommands,
  DatePickerView,
  datePicker: null,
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
