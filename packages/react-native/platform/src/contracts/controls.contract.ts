// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The `./controls` contract: `AstryxDatePicker` (Android's dialogs) and the control views' probes. A dialog request
 * resolves an `AstryxResult` and never rejects; each probe is a boolean and each view a component.
 */
import type {ControlsCapabilityModule} from '../capabilities';
import {jestHarness} from './types';
import type {ContractHarness} from './types';
import {COMMON_REASONS, expectCapabilityShape, expectComponent} from './shared';

export function describeContract(
  api: ControlsCapabilityModule,
  harness: ContractHarness = jestHarness(),
): void {
  const {test, expect} = harness;
  const {AstryxDatePicker} = api;

  test('date picker: the capability shape', () =>
    expectCapabilityShape(harness, AstryxDatePicker));

  test('controls: every probe is a boolean and every view a component', () => {
    for (const probe of [
      api.isNativeButtonAvailable,
      api.isNativeTextFieldAvailable,
      api.isDatePickerViewAvailable,
      api.isAndroidDatePickerAvailable,
      api.isSwipeRowViewAvailable,
      api.isDragSnapViewAvailable,
      api.isZoomPagerViewAvailable,
    ]) {
      expect(typeof probe()).toBe('boolean');
    }
    for (const view of [
      api.NativeButton,
      api.NativeTextField,
      api.AndroidDatePicker,
      api.AndroidDateRangePicker,
      api.SwipeRowView,
      api.DragSnapView,
      api.ZoomPagerView,
    ]) {
      expectComponent(harness, view);
    }
    // The iOS picker view is the raw codegen component (a string at runtime) where the binary has it, null elsewhere;
    // the probe also asks the view registry, so a probe of true means a view, and no view means a probe of false.
    const pickerView = api.datePickerView();
    if (api.isDatePickerViewAvailable()) {
      expect(pickerView).not.toBeNull();
    }
    if (pickerView === null) {
      expect(api.isDatePickerViewAvailable()).toBe(false);
    } else {
      expectComponent(harness, pickerView);
    }
  });

  test('date picker: openDate resolves a value, or a reason from the closed set; never rejects', async () => {
    const result = await AstryxDatePicker.openDate({
      value: '2026-03-15',
      doneLabel: 'Done',
      cancelLabel: 'Cancel',
    });
    if (result.ok) {
      return expect(typeof result.value).toBe('string');
    }
    expect(['invalid-value', 'unavailable', ...COMMON_REASONS]).toContain(
      result.reason,
    );
  });
}
