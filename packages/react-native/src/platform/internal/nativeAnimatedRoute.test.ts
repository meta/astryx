// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * React Native's animated route, read once from its own feature flag (platform/internal/nativeAnimatedRoute): the
 * default (off) under Jest, the flag's value when React's private interface has it, and off when that module is missing.
 */
const INTERFACE =
  'react-native/Libraries/ReactPrivate/ReactNativePrivateInterface';

afterEach(() => {
  jest.resetModules();
  jest.dontMock(INTERFACE);
});

function readRoute(): boolean {
  let value = false;
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const route =
      require('./nativeAnimatedRoute') as typeof import('./nativeAnimatedRoute');
    value = route.nativeAnimationsReadFabricEvents();
  });
  return value;
}

it('is off with React Native’s default flags', () => {
  expect(readRoute()).toBe(false);
});

it('follows cxxNativeAnimatedEnabled when React’s private interface has it, read once', () => {
  const flag = jest.fn(() => true);
  jest.doMock(INTERFACE, () => ({
    ReactNativeFeatureFlags: {cxxNativeAnimatedEnabled: flag},
  }));
  let first = false;
  let second = false;
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const route =
      require('./nativeAnimatedRoute') as typeof import('./nativeAnimatedRoute');
    first = route.nativeAnimationsReadFabricEvents();
    second = route.nativeAnimationsReadFabricEvents();
  });
  expect([first, second]).toEqual([true, true]);
  expect(flag).toHaveBeenCalledTimes(1);
});

it('is off when the module or the getter is missing', () => {
  jest.doMock(INTERFACE, () => {
    throw new Error('missing');
  });
  expect(readRoute()).toBe(false);
  jest.resetModules();
  jest.doMock(INTERFACE, () => ({}));
  expect(readRoute()).toBe(false);
});
