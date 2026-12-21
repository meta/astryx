// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The controls package's native handles: registered with core's handle registry under `controls` (so core's
 * `/testing` `setNativeForTesting` / `mockPlatform` reach them) and read back with any testing override laid over them.
 */
import type {HostComponent} from 'react-native';
import {capabilityHandles, registerCapabilityHandles} from '../host';
import {native} from './native';
import type {NativeDragSnapCommands} from './NativeDragSnap';
import type {NativeSegmentedControlCommands} from './NativeSegmentedControl';
import type {NativeSwipeRowCommands} from './NativeSwipeRow';
import type {NativeTextFieldCommands} from './NativeTextInput';
import type {NativeZoomPagerCommands} from './NativeZoomPager';
import type {NativeProps as DatePickerNativeProps} from '../specs/controls/AstryxDatePickerNativeComponent';
import type {NativeProps as DragSnapNativeProps} from '../specs/controls/AstryxDragSnapNativeComponent';
import type {NativeProps as NativeButtonProps} from '../specs/controls/AstryxNativeButtonNativeComponent';
import type {NativeProps as NativeSliderHostProps} from '../specs/controls/AstryxNativeSliderNativeComponent';
import type {NativeSliderCommands} from './NativeSlider';
import type {NativeProps as NativePasteControlHostProps} from '../specs/controls/AstryxPasteControlNativeComponent';
import type {NativeProps as NativeSegmentedControlProps} from '../specs/controls/AstryxSegmentedControlNativeComponent';
import type {NativeProps as NativeTextFieldProps} from '../specs/controls/AstryxNativeTextFieldNativeComponent';
import type {NativeProps as SwipeRowNativeProps} from '../specs/controls/AstryxSwipeRowNativeComponent';
import type {NativeProps as ZoomPagerNativeProps} from '../specs/controls/AstryxZoomPagerNativeComponent';
import type {NativeProps as PanZoomViewNativeProps} from '../specs/controls/AstryxPanZoomViewNativeComponent';
import type {NativePanZoomViewCommands} from './NativePanZoom';
import type {NativeProps as PinchScaleViewNativeProps} from '../specs/controls/AstryxPinchScaleViewNativeComponent';
import type {Spec as DatePickerSpec} from '../specs/controls/NativeAstryxDatePicker';

export interface ControlsHandles {
  /** The native Button (iOS UIButton.Configuration; Android MaterialButton). */
  readonly NativeButton: HostComponent<NativeButtonProps> | null;
  /** The native slider (iOS UISlider) and its restore command. */
  readonly NativeSlider?: HostComponent<NativeSliderHostProps> | null;
  readonly NativeSliderCommands?: NativeSliderCommands | null;
  /** The system paste control (iOS 16+ UIPasteControl). */
  readonly NativePasteControl?: HostComponent<NativePasteControlHostProps> | null;
  /** The native segmented control (iOS UISegmentedControl; none on Android). */
  readonly NativeSegmentedControl?: HostComponent<NativeSegmentedControlProps> | null;
  readonly NativeSegmentedControlCommands?: NativeSegmentedControlCommands | null;
  /** The native TextInput box (iOS UITextField; Android TextInputLayout) and its focus/blur commands. */
  readonly NativeTextField: HostComponent<NativeTextFieldProps> | null;
  readonly NativeTextFieldCommands: NativeTextFieldCommands | null;
  /** The UIDatePicker view. @platform ios */
  readonly DatePickerView: HostComponent<DatePickerNativeProps> | null;
  /** The Material picker dialogs TurboModule. @platform android */
  readonly datePicker: DatePickerSpec | null;
  /** The gesture primitives and their commands. */
  readonly SwipeRow?: HostComponent<SwipeRowNativeProps> | null;
  readonly SwipeRowCommands?: NativeSwipeRowCommands | null;
  readonly DragSnap?: HostComponent<DragSnapNativeProps> | null;
  readonly DragSnapCommands?: NativeDragSnapCommands | null;
  readonly ZoomPager?: HostComponent<ZoomPagerNativeProps> | null;
  readonly ZoomPagerCommands?: NativeZoomPagerCommands | null;
  /** The pan and zoom surface and its camera commands. */
  readonly PanZoomView?: HostComponent<PanZoomViewNativeProps> | null;
  readonly PanZoomViewCommands?: NativePanZoomViewCommands | null;
  /** The pinch source around a scroll view. */
  readonly PinchScaleView?: HostComponent<PinchScaleViewNativeProps> | null;
}

registerCapabilityHandles(
  'controls',
  native as unknown as Readonly<Record<string, unknown>>,
);

/** This package's handles, with core's testing override laid over them. */
export function controlsHandles(): ControlsHandles {
  return capabilityHandles<ControlsHandles>('controls');
}
