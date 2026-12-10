// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the Android date picker TurboModule (android/…/AstryxDatePickerModule.kt): Material 3's
 * MaterialDatePicker (single date and date range) and MaterialTimePicker, shown as dialog fragments over the current
 * activity. Requests and results carry ISO wall-clock strings, never epoch values: the module converts to and from the
 * pickers' UTC-midnight selection itself, so a date never shifts a day. iOS has no module (UIDatePicker is a view).
 *
 * Version history: 1 — initial.
 * Owner: @astryxdesign/react-native. Platforms: Android. Since: 2026-11-06. Stability:
 * exploration.
 */
import {TurboModuleRegistry} from 'react-native';
import type {TurboModule} from 'react-native';

export type DateRequest = {
  /** `YYYY-MM-DD` or '' (no selection). */
  value: string;
  min: string;
  max: string;
  /** The dialog title (the field label). */
  title: string;
  /** 0 = Sunday … 6 = Saturday; any other value (the wrapper sends -1 for "unset") keeps the locale's first weekday. */
  firstDayOfWeek: number;
  /** The dialog's buttons; '' keeps Material's own words (OK / Cancel). */
  positiveLabel: string;
  negativeLabel: string;
  /**
   * The calling surface's root tag (React Native's RootTagContext; version 2): the picker presents from that surface's
   * view controller or activity instead of the top-most one. Absent or unknown: the top-most, as in version 1.
   */
  rootTag?: number;
};

export type RangeRequest = {
  start: string;
  end: string;
  min: string;
  max: string;
  title: string;
  firstDayOfWeek: number;
  positiveLabel: string;
  negativeLabel: string;
  /**
   * The calling surface's root tag (React Native's RootTagContext; version 2): the picker presents from that surface's
   * view controller or activity instead of the top-most one. Absent or unknown: the top-most, as in version 1.
   */
  rootTag?: number;
};

export type TimeRequest = {
  /** `HH:MM` or '' (the dialog opens at the current time). */
  value: string;
  title: string;
  /** `h12`, `h23`, or '' for the device setting. */
  hourCycle: string;
  positiveLabel: string;
  negativeLabel: string;
  /**
   * The calling surface's root tag (React Native's RootTagContext; version 2): the picker presents from that surface's
   * view controller or activity instead of the top-most one. Absent or unknown: the top-most, as in version 1.
   */
  rootTag?: number;
};

export type PickerResult = {
  /** `set`, `dismissed` or `unavailable` (no activity, or one already showing). */
  action: string;
  /** The picked ISO value (a range's start). */
  value: string;
  /** A range's end. */
  end: string;
};

export interface Spec extends TurboModule {
  /**
   * Spec evolution rules (README): `version` is this module's behaviour revision (see the history above). JavaScript
   * reads it through moduleVersion() (src/modules.ts), which answers null for a binary built before it existed.
   */
  getConstants(): {version: number};
  isAvailable(): boolean;
  openDate(request: DateRequest): Promise<PickerResult>;
  openDateRange(request: RangeRequest): Promise<PickerResult>;
  openTime(request: TimeRequest): Promise<PickerResult>;
}

/** This module's behaviour revision, `getConstants().version`: the latest entry of the version history above (contracts.json reads it). */
export const REVISION = 1;

export default TurboModuleRegistry.get<Spec>('AstryxDatePicker');
