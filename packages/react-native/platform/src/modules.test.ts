// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The spec evolution rules' JavaScript half (src/modules.ts and each engine's `version()`): a module that is absent,
 * older than versions or broken answers null, never throws; a versioned one answers its number. The three shapes are
 * the README's testing convention: `null` (absent), `{}` (present, first release), and an object with the method.
 */
import {
  createNativeActionSheet,
  setActionSheetModuleForTesting,
} from './actionSheet/NativeActionSheet';
import {AstryxClipboard, resetClipboardForTesting} from './clipboard/clipboard';
import {
  AstryxFilePicker,
  setFilePickerModuleForTesting,
} from './filePicker/filePicker';
import {AstryxHaptics, resetHapticsForTesting} from './haptics/haptics';
import {hasModuleVersion, moduleVersion} from './modules';
import {resetPlatformForTesting} from './testing';
import {setNativeForTesting} from './nativeHandles';

afterEach(() => resetPlatformForTesting());

describe('moduleVersion', () => {
  it('answers null for an absent, unversioned, throwing or non-numeric module', () => {
    expect(moduleVersion(null)).toBeNull();
    expect(moduleVersion(undefined)).toBeNull();
    expect(moduleVersion({})).toBeNull();
    expect(
      moduleVersion({
        getConstants: () => {
          throw new Error('old binary');
        },
      }),
    ).toBeNull();
    expect(moduleVersion({getConstants: () => ({version: 'two'})})).toBeNull();
    expect(moduleVersion({getConstants: () => null})).toBeNull();
  });

  it('answers the version, and hasModuleVersion compares it', () => {
    const module = {getConstants: () => ({version: 2})};
    expect(moduleVersion(module)).toBe(2);
    expect(hasModuleVersion(module, 2)).toBe(true);
    expect(hasModuleVersion(module, 3)).toBe(false);
    expect(hasModuleVersion({}, 1)).toBe(false);
  });
});

describe('engine version()', () => {
  const versioned = (version: number) => ({
    getConstants: () => ({version}),
    isSupported: () => true,
    play: jest.fn(),
    prepare: jest.fn(),
    setString: jest.fn(),
    getString: () => Promise.resolve(''),
  });
});
