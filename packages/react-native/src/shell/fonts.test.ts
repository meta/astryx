// Copyright (c) Meta Platforms, Inc. and affiliates.

import {Platform} from 'react-native';

import {
  fontRegistryFromShell,
  registerShellFonts,
  resetShellFonts,
  shellFontFaces,
  shellFontRegistry,
  type ShellFontManifest,
} from './fonts';

const MANIFEST: ShellFontManifest = {
  version: 1,
  faces: [
    {
      file: 'Figtree-Regular',
      family: 'Figtree',
      style: 'normal',
      weight: 400,
      postScriptName: 'Figtree-Regular',
      variable: false,
    },
    {
      file: 'Figtree-Bold',
      family: 'Figtree',
      style: 'normal',
      weight: 700,
      postScriptName: 'Figtree-Bold',
      variable: false,
    },
    {
      file: 'Fraunces-Italic',
      family: 'Fraunces',
      style: 'italic',
      weight: 400,
      postScriptName: 'Fraunces-Italic',
      variable: false,
    },
    {
      file: 'FixtureVar',
      family: 'Fixture Var',
      style: 'normal',
      weight: 300,
      postScriptName: 'FixtureVar-Light',
      variable: true,
    },
    {
      file: 'FixtureVar',
      family: 'Fixture Var',
      style: 'normal',
      weight: 700,
      postScriptName: 'FixtureVar-Bold',
      variable: true,
    },
  ],
};

afterEach(() => resetShellFonts());

describe('the shell font registry', () => {
  it('names a face the way the platform loads it: iOS by PostScript name, Android by file stem; italics stay out of the registry', () => {
    expect(fontRegistryFromShell(MANIFEST, 'ios')).toEqual({
      Figtree: {400: 'Figtree-Regular', 700: 'Figtree-Bold'},
      'Fixture Var': {300: 'FixtureVar-Light', 700: 'FixtureVar-Bold'},
    });
    expect(fontRegistryFromShell(MANIFEST, 'android')).toEqual({
      Figtree: {400: 'Figtree-Regular', 700: 'Figtree-Bold'},
      'Fixture Var': {300: 'FixtureVar', 700: 'FixtureVar'},
    });
  });

  it('is undefined until the pre-entry registers a manifest, then one stable object for the running platform', () => {
    expect(shellFontRegistry()).toBeUndefined();
    expect(shellFontFaces()).toBeUndefined();
    registerShellFonts(MANIFEST);
    const first = shellFontRegistry();
    expect(first).toEqual(fontRegistryFromShell(MANIFEST, Platform.OS));
    expect(shellFontRegistry()).toBe(first);
    expect(shellFontFaces()).toHaveLength(5);
    registerShellFonts({version: 1, faces: []});
    expect(shellFontRegistry()).toEqual({});
  });

  it('refuses a manifest of another version or shape at registration, not at the first render', () => {
    expect(() =>
      registerShellFonts({
        version: 2,
        faces: [],
      } as unknown as ShellFontManifest),
    ).toThrow(/version 2 is not 1/);
    expect(() =>
      registerShellFonts({version: 1} as unknown as ShellFontManifest),
    ).toThrow(/no faces array/);
    expect(() =>
      registerShellFonts({
        version: 1,
        faces: [{file: 'x'}],
      } as unknown as ShellFontManifest),
    ).toThrow(/face 0 is not/);
    expect(shellFontRegistry()).toBeUndefined();
  });
});
