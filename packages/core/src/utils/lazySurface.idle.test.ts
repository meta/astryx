// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file lazySurface.idle.test.ts
 * @input lazyLoadWhenIdle with a loaded or a loading page, with and without
 *   requestIdleCallback, cancelled before the page loads or before idle time
 * @output Tests that the load starts only after the page has loaded and the
 *   browser is idle, falls back to a timer without requestIdleCallback, and
 *   never starts after a cancel
 * @position Unit test of utils/lazySurface's idle load
 */

import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {lazyLoadWhenIdle} from './lazySurface';

type IdleCallback = (deadline: IdleDeadline) => void;

const idle = {
  callbacks: new Map<number, IdleCallback>(),
  nextHandle: 1,
};

function installRequestIdleCallback() {
  const request = vi.fn(
    (callback: IdleCallback, _options?: IdleRequestOptions) => {
      const handle = idle.nextHandle++;
      idle.callbacks.set(handle, callback);
      return handle;
    },
  );
  const cancel = vi.fn((handle: number) => {
    idle.callbacks.delete(handle);
  });
  vi.stubGlobal('requestIdleCallback', request);
  vi.stubGlobal('cancelIdleCallback', cancel);
  return {request, cancel};
}

function runIdleCallbacks() {
  const pending = [...idle.callbacks.values()];
  idle.callbacks.clear();
  pending.forEach(callback =>
    callback({didTimeout: false, timeRemaining: () => 50}),
  );
}

function setReadyState(state: DocumentReadyState) {
  Object.defineProperty(document, 'readyState', {
    configurable: true,
    get: () => state,
  });
}

describe('lazyLoadWhenIdle', () => {
  beforeEach(() => {
    idle.callbacks.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    // jsdom's own readyState getter is on Document.prototype.
    delete (document as {readyState?: unknown}).readyState;
  });

  it('starts the load in idle time once the page has loaded', () => {
    const {request} = installRequestIdleCallback();
    setReadyState('complete');
    const load = vi.fn();

    lazyLoadWhenIdle(load);

    expect(load).not.toHaveBeenCalled();
    expect(request).toHaveBeenCalledTimes(1);
    expect(request.mock.calls[0][1]).toEqual({timeout: 5000});
    runIdleCallbacks();
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('starts the load on a short timer without requestIdleCallback', () => {
    vi.useFakeTimers();
    vi.stubGlobal('requestIdleCallback', undefined);
    setReadyState('complete');
    const load = vi.fn();

    lazyLoadWhenIdle(load);

    expect(load).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('waits for the page to load before it asks for idle time', () => {
    const {request} = installRequestIdleCallback();
    setReadyState('loading');
    const load = vi.fn();

    lazyLoadWhenIdle(load);
    runIdleCallbacks();

    expect(request).not.toHaveBeenCalled();
    expect(load).not.toHaveBeenCalled();
    window.dispatchEvent(new Event('load'));
    expect(request).toHaveBeenCalledTimes(1);
    runIdleCallbacks();
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('never starts the load when cancelled before the page loads', () => {
    const {request} = installRequestIdleCallback();
    setReadyState('loading');
    const load = vi.fn();

    const cancel = lazyLoadWhenIdle(load);
    cancel();
    window.dispatchEvent(new Event('load'));
    runIdleCallbacks();

    expect(request).not.toHaveBeenCalled();
    expect(load).not.toHaveBeenCalled();
  });

  it('never starts the load when cancelled before idle time', () => {
    const {cancel: cancelIdle} = installRequestIdleCallback();
    setReadyState('complete');
    const load = vi.fn();

    const cancel = lazyLoadWhenIdle(load);
    cancel();
    runIdleCallbacks();

    expect(cancelIdle).toHaveBeenCalledTimes(1);
    expect(load).not.toHaveBeenCalled();
  });

  it('never starts the timer load when cancelled before it fires', () => {
    vi.useFakeTimers();
    vi.stubGlobal('requestIdleCallback', undefined);
    setReadyState('complete');
    const load = vi.fn();

    const cancel = lazyLoadWhenIdle(load);
    cancel();
    vi.advanceTimersByTime(10);

    expect(load).not.toHaveBeenCalled();
  });
});
