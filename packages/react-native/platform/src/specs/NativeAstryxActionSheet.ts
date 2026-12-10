// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the action sheet TurboModule (ios/actionSheet/AstryxActionSheet.mm: UIAlertController in the
 * `.actionSheet` style). Words in, the chosen action's index out (-1: cancelled). iOS only: Android has no action sheet,
 * so the library draws Material's dialog or sheet there.
 *
 * Version history: 1 — initial.
 * Owner: @astryxdesign/react-native. Platforms: iOS. Since: 2026-11-06. Stability:
 * exploration.
 */
import {TurboModuleRegistry} from 'react-native';
import type {TurboModule} from 'react-native';

/** `present`'s request (version 2): `show`'s arguments as one object, plus the calling surface. */
export type ActionSheetRequest = {
  title: string;
  message: string;
  actions: ReadonlyArray<string>;
  destructive: ReadonlyArray<number>;
  cancelLabel: string;
  /**
   * The calling surface's root tag (React Native's RootTagContext; version 2): the picker presents from that surface's
   * view controller or activity instead of the top-most one. Absent or unknown: the top-most, as in version 1.
   */
  rootTag?: number;
};

export type ActionSheetResult = {
  /** The chosen action's index; -1 when cancelled or not shown. */
  index: number;
  /** '' when an action was chosen; `cancelled`, `no-window` (nothing to present from), `busy` (a sheet is up) or `error`. */
  reason: string;
  message: string;
};

export interface Spec extends TurboModule {
  /**
   * Spec evolution rules (README): `version` is this module's behaviour revision (see the history above). JavaScript
   * reads it through moduleVersion() (src/modules.ts), which answers null for a binary built before it existed.
   */
  getConstants(): {version: number};
  isSupported(): boolean;
  /** `title` and `message` may be empty (left out of the sheet); `destructive` lists the indices drawn in red. */
  show(
    title: string,
    message: string,
    actions: ReadonlyArray<string>,
    destructive: ReadonlyArray<number>,
    cancelLabel: string,
  ): Promise<number>;
  /** Version 2: shows the sheet from the request's surface; never rejects. */
  present?(request: ActionSheetRequest): Promise<ActionSheetResult>;
}

/** This module's behaviour revision, `getConstants().version`: the latest entry of the version history above (contracts.json reads it). */
export const REVISION = 1;

export default TurboModuleRegistry.get<Spec>('AstryxActionSheet');
