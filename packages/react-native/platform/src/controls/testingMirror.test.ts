// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Core's `/testing` mirrors this package's date picker module spec by hand (core cannot import a capability package);
 * both ways here, so the mirror cannot drift from `specs/NativeAstryxDatePicker.ts`.
 */
import type {DatePickerModuleSpec} from '../testing/index';
import type {Spec} from '../specs/controls/NativeAstryxDatePicker';

const specAsMirror: DatePickerModuleSpec = {} as Spec;
const mirrorAsSpec: Spec = {} as DatePickerModuleSpec;

test("core's DatePickerModuleSpec is this package's spec, both ways (a type-level check)", () => {
  expect([specAsMirror, mirrorAsSpec]).toHaveLength(2);
});
