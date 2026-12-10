// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The platform's warning seam (src/warnings.ts): once per key, development only, printed as given; `/testing` reads
 * and resets it; the deprecated provider names go through it.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {AstryxNativeProvider, AstryxNativeRoot} from './deprecated';
import {
  recordedWarnings,
  resetPlatformForTesting,
  resetWarnings,
} from './testing/index';
import {hasWarned, warnOnce} from './warnings';

let warn: jest.SpyInstance;
beforeEach(() => {
  warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => {
  resetPlatformForTesting();
  jest.restoreAllMocks();
});

test('warnOnce says a message once per key, as given, and answers whether it warned now', () => {
  expect(warnOnce('a', 'first')).toBe(true);
  expect(warnOnce('a', 'first again')).toBe(false);
  expect(warnOnce('b', 'second')).toBe(true);
  expect(warn.mock.calls.map(call => call[0])).toEqual(['first', 'second']);
  expect(hasWarned('a')).toBe(true);
  expect(hasWarned('c')).toBe(false);
  expect(recordedWarnings()).toEqual([
    {key: 'a', message: 'first'},
    {key: 'b', message: 'second'},
  ]);
});

test('resetWarnings lets a key warn again; restore() resets it too', () => {
  warnOnce('a', 'first');
  resetWarnings();
  expect(hasWarned('a')).toBe(false);
  expect(recordedWarnings()).toEqual([]);
  expect(warnOnce('a', 'first')).toBe(true);
  resetPlatformForTesting();
  expect(hasWarned('a')).toBe(false);
});

test('the deprecated provider names warn once for the pair, through the seam', () => {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      <AstryxNativeProvider>
        <AstryxNativeRoot>{null}</AstryxNativeRoot>
      </AstryxNativeProvider>,
    );
  });
  expect(warn).toHaveBeenCalledTimes(1);
  expect(String(warn.mock.calls[0]?.[0])).toMatch(
    /is deprecated: AstryxAppRoot wires the platform's native hosts itself/,
  );
  expect(recordedWarnings().map(entry => entry.key)).toEqual([
    'deprecated:native-provider',
  ]);
  act(() => tree.unmount());
});
