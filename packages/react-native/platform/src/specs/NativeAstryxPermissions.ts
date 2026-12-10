// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the permissions TurboModule (ios/permissions/AstryxPermissions.mm: AVCaptureDevice authorization;
 * android/…/permissions/AstryxPermissionsModule.kt: the runtime permission and its "don't ask again" state). The
 * wrapper is `AstryxPermissions` in src/permissions/permissions.ts; mounting a view never asks.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-09.
 * Stability: exploration.
 *
 * `name` is a permission of the closed set the wrapper documents (today `camera`); an unknown name answers
 * `status: 'error'` with `reason: 'unknown-permission'`. `status` (for `ok`) is one of:
 * - `granted`;
 * - `undetermined`: never asked (iOS `notDetermined`; Android: not granted and not yet refused);
 * - `denied`: refused, and the app may ask again (Android: refused once, `shouldShowRequestPermissionRationale`);
 * - `blocked`: refused for good — only Settings can change it (iOS `denied` or `restricted`; Android "don't ask again").
 * `hasHardware` says whether the device has the hardware the permission is for (a camera): false on the iOS
 * Simulator and an emulator without one, where the camera view runs its simulated camera without asking.
 * `request` shows the system prompt only for `undetermined` (and Android `denied`); otherwise it resolves the current
 * status without a prompt. Neither rejects: failures are `status: 'error'` with `reason` and `message`.
 *
 * What it carries: The first release (`get`, `request`; `camera`). Every method is optional (R3), takes one request
 * object (R4) and resolves an object with `reason` and `message` (R5).
 *
 * Version history: 1 — initial.
 */
import {TurboModuleRegistry} from 'react-native';
import type {TurboModule} from 'react-native';

export type PermissionRequest = {
  /** The permission: `camera`. */
  name: string;
};

export type PermissionResult = {
  /** `ok` or `error`. */
  status: string;
  /** For `ok`: `granted`, `undetermined`, `denied` or `blocked`. */
  state: string;
  /** Whether the device has the hardware the permission is for. */
  hasHardware: boolean;
  /**
   * For `error`: `unknown-permission`, `busy` (a prompt is already showing), `no-activity` (Android), `not-declared`
   * (the app never declared the permission: iOS `NSCameraUsageDescription`, Android `android.permission.CAMERA`; no
   * prompt, since the system would terminate or refuse; 0.1, no bump: an answer where a crash or `blocked` was),
   * `not-allowed` (a Preview project whose camera capability the host blocked or whose consent was declined; it also
   * carries `hasHardware`, which the wrapper reads only on `ok`) or `error`.
   */
  reason: string;
  message: string;
};

export interface Spec extends TurboModule {
  /** Spec evolution rules (README): this module's behaviour revision (see the history above). */
  getConstants(): {version: number};
  /** The permission's current state; never prompts. */
  get?(request: PermissionRequest): Promise<PermissionResult>;
  /** Asks the person where the system allows it (see above), then resolves the state. */
  request?(request: PermissionRequest): Promise<PermissionResult>;
}

/** This module's behaviour revision, `getConstants().version`: the latest entry of the version history above (contracts.json reads it). */
export const REVISION = 1;

export default TurboModuleRegistry.get<Spec>('AstryxPermissions');
