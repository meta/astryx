// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the frame recorder (ios/testing/AstryxFrameRecorder.mm): a test-only module the behaviour contract
 * cases drive to see what moves between two settled frames. While armed, a display link records once per frame the
 * frontmost navigation bar's frame and the frames of the views named by accessibility identifier (a `testID`), as the
 * screen shows them (presentation layers: UIKit's own animations included), in window points. `stop` ends the recording
 * and resolves the samples as a JSON array: `[{t, navBar: Rect | null, frames: {[id]: Rect | null}}]` (`t`: ms since
 * `start`; `Rect`: `{x, y, width, height}`). The JavaScript side is `recordFrames(ids, during)` in
 * src/testing/frameRecorder.ts.
 *
 * Debug builds only: a Release binary has no such module (the whole class is inside `#if DEBUG`), so the handle below
 * is null there. `isRecordingAvailable` is for an emulator that has the module but cannot record (it answers `start` with
 * `error`/`unavailable`). A recording stops itself after 60 s (a caller that never calls `stop`); `stop` then
 * answers `error`/`timed-out`. The window measured is the key window (a namespaced runtime's, while it is key). Never served to a namespaced runtime (the project policy's module table does not list it).
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS (Android: none yet; a Choreographer twin when a case needs it).
 * Since: 2026-11-11. Stability: dev-only.
 *
 * Version history: 1 — initial.
 */
import {TurboModuleRegistry} from 'react-native';
import type {TurboModule} from 'react-native';

export type FrameRecorderStartRequest = {
  /** Accessibility identifiers (`testID`s) of the views to record, besides the navigation bar. */
  ids: ReadonlyArray<string>;
};

export type FrameRecorderResult = {
  /** `ok` or `error`. */
  status: string;
  /**
   * For `error`: `unavailable` (an emulator that cannot record), `busy` (already recording), `not-recording` (`stop` without `start`) or,
   * from `stop`, `timed-out` (the recording ran past its time bound and stopped itself; `samples` holds what it saw).
   */
  reason: string;
  message: string;
};

export type FrameRecorderStopRequest = {
  /** Reserved; pass `{}`. */
  detail?: boolean;
};

export type FrameRecorderStopResult = {
  status: string;
  reason: string;
  message: string;
  /** The samples as a JSON array (see the file comment); `[]` for an `error`. */
  samples: string;
};

export interface Spec extends TurboModule {
  getConstants(): {
    version: number;
    /** The recorder can record (always true in the iOS Debug module; an emulator may answer false). */
    isRecordingAvailable: boolean;
  };
  /** Arms the recorder (optional: it postdates the frozen first-release lists, rule R3). */
  start?(request: FrameRecorderStartRequest): Promise<FrameRecorderResult>;
  /** Disarms it and resolves what it recorded. */
  stop?(request: FrameRecorderStopRequest): Promise<FrameRecorderStopResult>;
}

/** This module's behaviour revision, `getConstants().version`: the latest entry of the version history above (contracts.json reads it). */
export const REVISION = 1;

export default TurboModuleRegistry.get<Spec>('AstryxFrameRecorder');
