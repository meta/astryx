// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The result vocabulary (src/result.ts) and the shared native call (src/nativeCall.ts): one shape every wrapper
 * answers with, cancellation as the one non-error failure, and the guards an absent module, a missing method, a throw
 * and an unknown native token get.
 */
import {
  callNative,
  failed,
  failureFrom,
  hasMethod,
  list,
  num,
  str,
} from './nativeCall';
import {fail, isCancelled, isFailure, ok} from './result';

describe('AstryxResult helpers', () => {
  it('ok() carries the data with ok: true; fail() carries the reason and leaves an empty message out', () => {
    expect(ok({value: 'x'})).toEqual({ok: true, value: 'x'});
    expect(ok()).toEqual({ok: true});
    expect(fail('no-module')).toEqual({ok: false, reason: 'no-module'});
    expect(fail('error', '')).toEqual({ok: false, reason: 'error'});
    expect(fail<'locked'>('locked', 'Locked')).toEqual({
      ok: false,
      reason: 'locked',
      message: 'Locked',
    });
  });

  it('isCancelled is true only for reason cancelled; isFailure narrows the union', () => {
    expect(isCancelled(fail('cancelled'))).toBe(true);
    expect(isCancelled(fail('error'))).toBe(false);
    expect(isCancelled(ok({}))).toBe(false);
    const result = Math.random() < 2 ? ok({value: 1}) : fail('error');
    expect(isFailure(result)).toBe(false);
    if (!isFailure(result)) {
      expect(result.value).toBe(1);
    }
  });
});

describe('callNative', () => {
  it('answers no-module, unsupported (with the method named) and error without rejecting', async () => {
    await expect(callNative(null, 'getItem', {})).resolves.toEqual({
      ok: false,
      reason: 'no-module',
    });
    await expect(callNative({}, 'getItem', {})).resolves.toEqual({
      ok: false,
      reason: 'unsupported',
      message: 'This binary has no getItem',
    });
    await expect(
      callNative(
        {getItem: () => Promise.reject(new Error('boom'))},
        'getItem',
        {},
      ),
    ).resolves.toEqual({ok: false, reason: 'error', message: 'boom'});
    await expect(
      callNative({getItem: () => Promise.resolve(undefined)}, 'getItem', {}),
    ).resolves.toBeNull();
  });

  it('passes one request object and returns the raw native result for the wrapper to read', async () => {
    const getItem = jest.fn((request: object) =>
      Promise.resolve({status: 'found', value: 'v', request}),
    );
    const raw = await callNative({getItem}, 'getItem', {key: 'k'});
    expect(getItem).toHaveBeenCalledWith({key: 'k'});
    expect(failed(raw)).toBe(false);
    expect(str((raw as Record<string, unknown>).value)).toBe('v');
  });

  it('failureFrom keeps a known reason and maps an unknown one to error; the readers coerce defensively', () => {
    const reasons = new Set(['locked', 'error']);
    expect(failureFrom({reason: 'locked', message: 'Locked'}, reasons)).toEqual(
      {ok: false, reason: 'locked', message: 'Locked'},
    );
    expect(failureFrom({reason: 'a-new-token'}, reasons)).toEqual({
      ok: false,
      reason: 'error',
    });
    expect(failureFrom(null, reasons)).toEqual({ok: false, reason: 'error'});
    // The common reasons pass without being listed per module: `not-allowed` is the project policy's answer anywhere.
    expect(
      failureFrom({reason: 'not-allowed', message: 'camera blocked'}, reasons),
    ).toEqual({ok: false, reason: 'not-allowed', message: 'camera blocked'});
    expect(failureFrom({reason: 'cancelled'}, reasons)).toEqual({
      ok: false,
      reason: 'cancelled',
    });
    expect(str(3)).toBe('');
    expect(num('3')).toBe(0);
    expect(num(Number.NaN, -1)).toBe(-1);
    expect(list('x')).toEqual([]);
    expect(hasMethod({a: () => 1}, 'a')).toBe(true);
    expect(hasMethod({a: 1}, 'a')).toBe(false);
    expect(hasMethod(null, 'a')).toBe(false);
  });
});
