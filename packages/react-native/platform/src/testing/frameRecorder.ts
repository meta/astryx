// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `recordFrames(ids, during)`: what the screen showed on every frame while `during` ran (a pan, a snap, a transition),
 * for checks that must hold "at every frame", not only once things settle. It arms the native
 * recorder (ios/testing/AstryxFrameRecorder.mm, Debug builds only), awaits `during`, waits `settleMs` for animations to
 * end, and resolves the samples: per frame the frontmost navigation bar's frame and the frames of the views with those
 * `testID`s, in window points, as drawn (UIKit's own animations included).
 *
 * Where it cannot record — no module (Android, Jest, a Release binary: the module is Debug-only), a recorder already armed —
 * it throws `unsupported-step: recordFrames (…)`, so the check fails as a runner gap, never passes with nothing
 * checked.
 */
import {frameRecorderModule as nativeModule} from './module';
import type {Spec} from '../specs/NativeAstryxFrameRecorder';

let override: Spec | null | undefined;
const handle = (): Spec | null =>
  override !== undefined ? override : nativeModule;

/** Tests: replaces the native handle (`undefined` restores it; `null` = no module). */
export function setFrameRecorderModuleForTesting(
  module: Spec | null | undefined,
): void {
  override = module;
}

export type FrameRect = {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
};

export type FrameSample = {
  /** Milliseconds since the recording started. */
  readonly t: number;
  /** The frontmost navigation bar's frame, or null when none shows. */
  readonly navBar: FrameRect | null;
  /** Each requested `testID`'s frame, or null on a frame where no such view was on screen. */
  readonly frames: Readonly<Record<string, FrameRect | null>>;
};

export type RecordFramesOptions = {
  /** How long to keep recording after `during` resolves, for animations it started to finish (default 500 ms). */
  readonly settleMs?: number;
  /** How long `during` may take before the recording is stopped and the call fails (default 30 000 ms; a time bound). */
  readonly timeoutMs?: number;
};

/** Whether this binary can record frames (iOS Debug build with the module linked). */
export function isFrameRecorderAvailable(): boolean {
  const module = handle();
  if (
    !module ||
    typeof module.start !== 'function' ||
    typeof module.stop !== 'function'
  ) {
    return false;
  }
  try {
    return module.getConstants().isRecordingAvailable === true;
  } catch {
    return false;
  }
}

function unsupported(detail: string): Error {
  return new Error(`unsupported-step: recordFrames (${detail})`);
}

/** Records every frame while `during` runs (plus `settleMs`); see the file comment. */
export async function recordFrames(
  ids: readonly string[],
  during: () => Promise<unknown>,
  options: RecordFramesOptions = {},
): Promise<FrameSample[]> {
  const module = handle();
  if (
    !module ||
    typeof module.start !== 'function' ||
    typeof module.stop !== 'function'
  ) {
    throw unsupported('no frame recorder module in this binary');
  }
  const started = await module.start({ids: [...ids]});
  if (started.status !== 'ok') {
    throw unsupported(`${started.reason}: ${started.message}`);
  }
  let failure: unknown = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutMs = options.timeoutMs ?? 30000;
  try {
    await Promise.race([
      during(),
      new Promise((_, reject) => {
        timer = setTimeout(
          () =>
            reject(
              new Error(
                `recordFrames: the action did not settle within ${timeoutMs} ms`,
              ),
            ),
          timeoutMs,
        );
      }),
    ]);
    clearTimeout(timer);
    await new Promise<void>(resolve =>
      setTimeout(() => resolve(), options.settleMs ?? 500),
    );
  } catch (error) {
    clearTimeout(timer);
    failure = error;
  }
  const stopped = await module.stop({});
  if (failure !== null) {
    throw failure;
  }
  // `timed-out`: the action outlived the recorder's own time bound (a hung step); a real failure, not a runner gap.
  if (stopped.status !== 'ok' && stopped.reason === 'timed-out') {
    throw new Error(`recordFrames: ${stopped.message}`);
  }
  if (stopped.status !== 'ok') {
    throw unsupported(`${stopped.reason}: ${stopped.message}`);
  }
  const samples = JSON.parse(stopped.samples) as unknown;
  if (!Array.isArray(samples)) {
    throw new Error(
      `recordFrames: the recorder returned ${typeof samples}, not an array`,
    );
  }
  return samples as FrameSample[];
}
