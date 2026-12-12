// Copyright (c) Meta Platforms, Inc. and affiliates.

// usePreventCapture: a hold for the component's life while active, released on unmount and when the condition turns off.
import React from 'react';
import {Platform} from 'react-native';
import {act, create} from 'react-test-renderer';
import type {Spec} from '../specs/NativeAstryxScreenCapture';
import {
  AstryxScreenCapture,
  setScreenCaptureModuleForTesting,
  usePreventCapture,
} from './screenCapture';

const os = Platform.OS;
let holds = 0;
const spec: Spec = {
  getConstants: () => ({version: 1, isSupported: true}),
  hold: () => ({
    status: 'ok',
    reason: '',
    message: '',
    holds: ++holds,
    applied: true,
  }),
  release: () => ({
    status: 'ok',
    reason: '',
    message: '',
    holds: --holds,
    applied: true,
  }),
};

beforeEach(() => {
  Object.defineProperty(Platform, 'OS', {value: 'android', configurable: true});
  holds = 0;
  setScreenCaptureModuleForTesting(spec);
});
afterEach(() => {
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
  setScreenCaptureModuleForTesting(undefined);
});

function Body({isActive}: {isActive?: boolean}) {
  usePreventCapture(isActive);
  return null;
}

test('holds while mounted and active, releases on unmount', () => {
  let tree!: ReturnType<typeof create>;
  act(() => {
    tree = create(<Body />);
  });
  expect(holds).toBe(1);
  expect(AstryxScreenCapture.holdCount()).toBe(1);
  act(() => tree.unmount());
  expect(holds).toBe(0);
  expect(AstryxScreenCapture.holdCount()).toBe(0);
});

test('follows isActive', () => {
  let tree!: ReturnType<typeof create>;
  act(() => {
    tree = create(<Body isActive={false} />);
  });
  expect(holds).toBe(0);
  act(() => tree.update(<Body isActive />));
  expect(holds).toBe(1);
  act(() => tree.update(<Body isActive={false} />));
  expect(holds).toBe(0);
  act(() => tree.unmount());
  expect(holds).toBe(0);
});
