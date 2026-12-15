// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Registers the date family's sheet composition (`IOSDatePicker`: the drawn BottomSheet over the platform's UIDatePicker
 * view) with the native-control table (`hosts/controls`). The date inputs import this module, so a tree that renders
 * one has the sheet; a tree without a date input never bundles it (Metro bundles every static import whole: this is
 * what keeps one Button from carrying BottomSheet, Field and the rest of the sheet).
 */
import {registerDatePickerSheet} from '../controls';
import {createIOSDatePicker, createIOSDateRangePicker} from './IOSDatePicker';

registerDatePickerSheet(view => ({
  single: createIOSDatePicker(view),
  range: createIOSDateRangePicker(view),
}));
