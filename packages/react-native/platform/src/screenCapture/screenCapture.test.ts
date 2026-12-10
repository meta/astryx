// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxScreenCapture: ref-counted holds over the Android module (synchronous hold / release), idempotent releases, the
// feature probe, and the no-op shape where the module is absent or the platform is iOS.
import {Platform} from 'react-native';
import type {Spec} from '../specs/NativeAstryxScreenCapture';
import {
  AstryxScreenCapture,
  setScreenCaptureModuleForTesting,
} from './screenCapture';

function fakeModule(isSupported = true): {
  spec: Spec;
  calls: string[];
  holds: () => number;
} {
  let holds = 0;
  const calls: string[] = [];
  const result = (status = 'ok') => ({
    status,
    reason: '',
    message: '',
    holds,
    applied: true,
  });
  const spec: Spec = {
    getConstants: () => ({version: 1, isSupported}),
    hold: () => {
      calls.push('hold');
      holds += 1;
      return result();
    },
    release: () => {
      calls.push('release');
      holds = Math.max(0, holds - 1);
      return result();
    },
  };
  return {spec, calls, holds: () => holds};
}

const os = Platform.OS;
function onAndroid() {
  Object.defineProperty(Platform, 'OS', {value: 'android', configurable: true});
}

afterEach(() => {
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
  setScreenCaptureModuleForTesting(undefined);
  jest.restoreAllMocks();
});

test('holds and releases through the module, ref-counted, with idempotent releases', () => {
  onAndroid();
  const fake = fakeModule();
  setScreenCaptureModuleForTesting(fake.spec);
  expect(AstryxScreenCapture.isAvailable()).toBe(true);
  expect(AstryxScreenCapture.version()).toBe(1);
  expect(AstryxScreenCapture.supports('preventCapture')).toBe(true);
  const releaseA = AstryxScreenCapture.preventCapture();
  const releaseB = AstryxScreenCapture.preventCapture();
  expect(fake.calls).toEqual(['hold', 'hold']);
  expect(fake.holds()).toBe(2);
  expect(AstryxScreenCapture.holdCount()).toBe(2);
  releaseA();
  releaseA(); // idempotent: a release past its own hold is nothing
  expect(fake.calls).toEqual(['hold', 'hold', 'release']);
  expect(fake.holds()).toBe(1);
  expect(AstryxScreenCapture.holdCount()).toBe(1);
  releaseB();
  expect(fake.holds()).toBe(0);
  expect(AstryxScreenCapture.holdCount()).toBe(0);
});

test('a module that says isSupported false, or an older binary without the methods, is unsupported and holds nothing natively', () => {
  onAndroid();
  const unsupported = fakeModule(false);
  setScreenCaptureModuleForTesting(unsupported.spec);
  expect(AstryxScreenCapture.supports('preventCapture')).toBe(false);
  const release = AstryxScreenCapture.preventCapture();
  expect(unsupported.calls).toEqual([]);
  expect(AstryxScreenCapture.holdCount()).toBe(1);
  release();
  expect(AstryxScreenCapture.holdCount()).toBe(0);
  const old: Spec = {getConstants: () => ({version: 1})};
  setScreenCaptureModuleForTesting(old);
  expect(AstryxScreenCapture.isAvailable()).toBe(true);
  expect(AstryxScreenCapture.supports('preventCapture')).toBe(false);
});

test('on iOS the API is a no-op: supports false, a release that does nothing, even with a module handle', () => {
  Object.defineProperty(Platform, 'OS', {value: 'ios', configurable: true});
  const fake = fakeModule();
  setScreenCaptureModuleForTesting(fake.spec);
  expect(AstryxScreenCapture.supports('preventCapture')).toBe(false);
  const release = AstryxScreenCapture.preventCapture();
  expect(fake.calls).toEqual([]);
  release();
  expect(AstryxScreenCapture.holdCount()).toBe(0);
});

test('without the module: unavailable, unsupported, a harmless release', () => {
  onAndroid();
  setScreenCaptureModuleForTesting(null);
  expect(AstryxScreenCapture.isAvailable()).toBe(false);
  expect(AstryxScreenCapture.version()).toBeNull();
  expect(AstryxScreenCapture.supports('preventCapture')).toBe(false);
  expect(() => AstryxScreenCapture.preventCapture()()).not.toThrow();
});

test('a native failure is logged, never thrown, and the hold stays counted on the JavaScript side', () => {
  onAndroid();
  const fake = fakeModule();
  fake.spec.hold = () => ({
    status: 'error',
    reason: 'no-window',
    message: 'no resumed activity',
    holds: 1,
    applied: false,
  });
  setScreenCaptureModuleForTesting(fake.spec);
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  const release = AstryxScreenCapture.preventCapture();
  expect(warn).toHaveBeenCalledWith(expect.stringContaining('no-window'));
  expect(AstryxScreenCapture.holdCount()).toBe(1);
  release();
  expect(fake.calls).toEqual(['release']);
});
