// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Appearance across the bridge: `colorScheme` is `light`, `dark` or `system` (or omitted: told nothing), and the wire
 * value stays '' for anything but `light`/`dark`; `useNativeAppearance` takes the provider's values with a per-container
 * override and processes the accent. Render-model facts; what UIKit and Material draw with them is simulator evidence.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {
  DEFAULT_PLATFORM_APPEARANCE,
  PlatformAppearanceProvider,
  toWireColorScheme,
  useNativeAppearance,
  usePlatformAppearance,
} from './appearance';
import type {NativeAppearance, PlatformAppearance} from './appearance';

test('the wire colour scheme: light/dark as is; system, the older empty string, unspecified and nothing are the container default', () => {
  expect(toWireColorScheme('light')).toBe('light');
  expect(toWireColorScheme('dark')).toBe('dark');
  expect(toWireColorScheme('system')).toBe('');
  expect(toWireColorScheme('')).toBe('');
  expect(toWireColorScheme('unspecified')).toBe('');
  expect(toWireColorScheme(undefined)).toBe('');
  expect(DEFAULT_PLATFORM_APPEARANCE.colorScheme).toBeUndefined();
});

test('useNativeAppearance reads the provider (system → "" on the wire) and lets a container override the scheme', () => {
  const seen: Array<{native: NativeAppearance; provided: PlatformAppearance}> =
    [];
  function Probe({scheme}: {scheme?: string}) {
    seen.push({
      native: useNativeAppearance(scheme, undefined),
      provided: usePlatformAppearance(),
    });
    return null;
  }
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      <PlatformAppearanceProvider
        value={{colorScheme: 'system', themeName: 'astryx', radius: 8}}>
        <Probe />
        <Probe scheme="dark" />
      </PlatformAppearanceProvider>,
    );
  });
  expect(seen[0]!.provided.colorScheme).toBe('system');
  expect(seen[0]!.native).toEqual({
    colorScheme: '',
    themeName: 'astryx',
    radius: 8,
  });
  expect(seen[1]!.native).toEqual({
    colorScheme: 'dark',
    themeName: 'astryx',
    radius: 8,
  });
  act(() => tree.unmount());
});
