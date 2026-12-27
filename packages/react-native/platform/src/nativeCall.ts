// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The one way the wrappers call a TurboModule method (the spec evolution rules' JavaScript half, README): the module
 * may be absent (`no-module`), the method may be missing on an older binary (`unsupported`), the call may throw
 * (`error`), and the native result is read defensively — a `reason` the wrapper does not know maps to `error`, a
 * missing `message` is left out. Shared by every module wrapper so there is one behaviour to test.
 */
import {
  ASTRYX_COMMON_REASONS,
  fail,
  type AstryxCommonReason,
  type AstryxFailure,
} from './result';

const common = (
  reason: AstryxCommonReason,
  message?: string,
): AstryxFailure<never> => fail<never>(reason, message);

/** A native result as it arrives: an object the wrapper reads key by key, or nothing. */
export type RawResult = Readonly<Record<string, unknown>> | null | undefined;

/** `value` when it is a string, else ''. */
export const str = (value: unknown): string =>
  typeof value === 'string' ? value : '';

/** `value` when it is a finite number, else `fallback`. */
export const num = (value: unknown, fallback = 0): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback;

/** `value` when it is an array, else an empty list. */
export const list = (value: unknown): readonly unknown[] =>
  Array.isArray(value) ? (value as unknown[]) : [];

/** Whether a call's outcome is already a failure the wrapper produced (absent module, missing method, a throw). */
export function failed(raw: unknown): raw is AstryxFailure<never> {
  return (
    typeof raw === 'object' &&
    raw !== null &&
    (raw as {ok?: unknown}).ok === false
  );
}

/**
 * The failure a native result describes: `reason` kept when `reasons` lists it or it is a common reason (every module
 * may answer `not-allowed`, `unsupported` or `cancelled`: src/result.ts), else `error`; `message` kept when the native
 * side sent one.
 */
export function failureFrom<R extends string>(
  raw: RawResult,
  reasons: ReadonlySet<string>,
): AstryxFailure<R> {
  const reason = str(raw?.reason);
  return fail<R>(
    (reasons.has(reason) || ASTRYX_COMMON_REASONS.has(reason)
      ? reason
      : 'error') as R,
    str(raw?.message),
  );
}

/**
 * Calls `method` on `module` with one request object (rule R4), guarding the module, the method and a throw.
 * Resolves the raw native result for the wrapper to read, or a failure (`no-module`, `unsupported`, `error`).
 */
export async function callNative<M extends object>(
  module: M | null | undefined,
  method: string,
  request: object,
): Promise<RawResult | AstryxFailure<never>> {
  if (module === null || module === undefined) {
    return common('no-module');
  }
  const fn = (module as Record<string, unknown>)[method];
  if (typeof fn !== 'function') {
    return common('unsupported', `This binary has no ${method}`);
  }
  try {
    return ((await (fn as (request: object) => Promise<RawResult>).call(
      module,
      request,
    )) ?? null) as RawResult;
  } catch (error) {
    return common(
      'error',
      error instanceof Error ? error.message : String(error),
    );
  }
}

/** Whether `module` has `method` (an optional method of a later version, rule R3). */
export function hasMethod(
  module: object | null | undefined,
  method: string,
): boolean {
  return (
    module !== null &&
    module !== undefined &&
    typeof (module as Record<string, unknown>)[method] === 'function'
  );
}
