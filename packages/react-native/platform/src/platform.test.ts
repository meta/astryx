// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `AstryxPlatform` (src/platform.ts): the one registration probe, read once per view name and remembered, overridden
 * and reset through the testing seams; the version helpers over a module's constants.
 */
import {Platform, UIManager} from 'react-native';
import {
  AstryxPlatform,
  resetPlatformRegistryForTesting,
  setViewRegisteredForTesting,
} from './platform';

const manager = UIManager as {hasViewManagerConfig: (name: string) => boolean};
const original = manager.hasViewManagerConfig;
afterEach(() => {
  manager.hasViewManagerConfig = original;
  resetPlatformRegistryForTesting();
});

describe('AstryxPlatform.isRegistered', () => {
  it('asks UIManager once per name and remembers the answer until reset', () => {
    const probe = jest.fn((name: string) => name === 'AstryxPdfView');
    manager.hasViewManagerConfig = probe;
    expect(AstryxPlatform.isRegistered('AstryxPdfView')).toBe(true);
    expect(AstryxPlatform.isRegistered('AstryxPdfView')).toBe(true);
    expect(AstryxPlatform.isRegistered('AstryxCameraView')).toBe(false);
    expect(probe).toHaveBeenCalledTimes(2);
    probe.mockImplementation(() => true);
    expect(AstryxPlatform.isRegistered('AstryxCameraView')).toBe(false);
    resetPlatformRegistryForTesting();
    expect(AstryxPlatform.isRegistered('AstryxCameraView')).toBe(true);
  });

  it('a testing override wins over UIManager, and clearing it asks UIManager again', () => {
    manager.hasViewManagerConfig = () => false;
    setViewRegisteredForTesting('AstryxWebView', true);
    expect(AstryxPlatform.isRegistered('AstryxWebView')).toBe(true);
    setViewRegisteredForTesting('AstryxWebView', undefined);
    expect(AstryxPlatform.isRegistered('AstryxWebView')).toBe(false);
  });

  it('is false where the registry is missing or throws, and off iOS and Android', () => {
    manager.hasViewManagerConfig = () => {
      throw new Error('no registry');
    };
    expect(AstryxPlatform.isRegistered('AstryxPdfView')).toBe(false);
    resetPlatformRegistryForTesting();
    manager.hasViewManagerConfig = () => true;
    const os = Platform.OS;
    Object.defineProperty(Platform, 'OS', {value: 'web', configurable: true});
    try {
      expect(AstryxPlatform.isRegistered('AstryxPdfView')).toBe(false);
    } finally {
      Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
    }
  });
});

describe('AstryxPlatform.version and has (deprecated plumbing, until 0.8.0; moduleVersion/hasModuleVersion on /host)', () => {
  it('reads getConstants().version defensively', () => {
    expect(AstryxPlatform.version(null)).toBeNull();
    expect(AstryxPlatform.version({})).toBeNull();
    expect(AstryxPlatform.version({getConstants: () => ({version: 3})})).toBe(
      3,
    );
    expect(AstryxPlatform.has({getConstants: () => ({version: 3})}, 2)).toBe(
      true,
    );
    expect(AstryxPlatform.has({getConstants: () => ({version: 1})}, 2)).toBe(
      false,
    );
    expect(AstryxPlatform.has(null, 1)).toBe(false);
  });
});
