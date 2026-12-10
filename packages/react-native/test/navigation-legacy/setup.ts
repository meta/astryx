// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Navigation-tier Jest setup. React Navigation's Jest guidance: mock react-native-safe-area-context with the mock the
 * package ships (fixed metrics, no native events); the navigators themselves (native stack, native bottom tabs) render
 * for real in the test renderer as react-native-screens host components. Any console.error or console.warn fails the test.
 * The library's built-in icons are vector glyphs drawn by the platform's vector view: the plain testing view stands in
 * (platform/src/testing/plainVectorView.tsx), else every Icon draws nothing and warns once.
 */
import {installPlainVectorViewForTesting} from '../../platform/src/testing/index';

jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

installPlainVectorViewForTesting();

const logged: string[] = [];
const original = {error: console.error, warn: console.warn};

beforeEach(() => {
  logged.length = 0;
  console.error = (...args: unknown[]) => {
    logged.push(args.map(String).join(' '));
  };
  console.warn = (...args: unknown[]) => {
    logged.push(args.map(String).join(' '));
  };
});

afterEach(() => {
  console.error = original.error;
  console.warn = original.warn;
  if (logged.length > 0)
    throw new Error(`Unexpected console output:\n${logged.join('\n')}`);
});
