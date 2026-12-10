// Copyright (c) Meta Platforms, Inc. and affiliates.

/** Test helpers: an Astryx value read through the library's real provider, and a platform switch. */
import React from 'react';
import {Platform} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {
  AstryxProvider,
  gothicTheme,
  neutralTheme,
  useAstryx,
} from '../../src/index';
import type {Astryx, FontRegistry} from '../../src/index';

/** Neutral's family, registered as the doc site registers it, so the registry walk finds a face. */
export const FIGTREE: FontRegistry = {
  Figtree: {
    400: 'Figtree-Regular',
    500: 'Figtree-Medium',
    600: 'Figtree-SemiBold',
    700: 'Figtree-Bold',
  },
};

export function astryxFor({
  theme = 'neutral',
  mode = 'light',
  textScale,
  fonts = FIGTREE,
}: {
  theme?: 'neutral' | 'gothic';
  mode?: 'light' | 'dark';
  textScale?: number;
  fonts?: FontRegistry;
} = {}): Astryx {
  let value: Astryx | undefined;
  function Read() {
    value = useAstryx();
    return null;
  }
  let tree: renderer.ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(
      <AstryxProvider
        theme={theme === 'gothic' ? gothicTheme : neutralTheme}
        mode={mode}
        fonts={fonts}
        {...(textScale !== undefined ? {textScaleOverride: textScale} : null)}>
        <Read />
      </AstryxProvider>,
    );
  });
  act(() => tree?.unmount());
  if (!value) throw new Error('no Astryx value');
  return value;
}

/** Runs `body` with `Platform.OS` (and `Platform.Version`) answering for another platform. */
export function onPlatform<T>(
  os: 'ios' | 'android',
  version: string | number,
  body: () => T,
): T {
  const restoreOS = jest.replaceProperty(Platform, 'OS', os);
  const versionSpy = jest
    .spyOn(Platform, 'Version', 'get')
    .mockReturnValue(version as never);
  try {
    return body();
  } finally {
    versionSpy.mockRestore();
    restoreOS.restore();
  }
}
