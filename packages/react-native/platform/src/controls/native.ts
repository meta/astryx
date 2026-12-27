// Copyright (c) Meta Platforms, Inc. and affiliates.

// The controls package's native handles everywhere without them (web, Jest without a binary): none. The iOS and
// Android files pick the codegen specs.
import type {ControlsHandles} from './handles';

export const native: ControlsHandles = {
  NativeButton: null,
  NativeSlider: null,
  NativeSliderCommands: null,
  NativePasteControl: null,
  NativeSegmentedControl: null,
  NativeSegmentedControlCommands: null,
  NativeTextField: null,
  NativeTextFieldCommands: null,
  DatePickerView: null,
  datePicker: null,
  SwipeRow: null,
  SwipeRowCommands: null,
  DragSnap: null,
  DragSnapCommands: null,
  ZoomPager: null,
  ZoomPagerCommands: null,
  PanZoomView: null,
  PanZoomViewCommands: null,
  PinchScaleView: null,
};
