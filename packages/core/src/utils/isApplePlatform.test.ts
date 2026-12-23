// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file isApplePlatform.test.ts
 * @input Uses vitest, isApplePlatform, isAndroidPlatform
 * @output Unit tests for isApplePlatform and isAndroidPlatform
 * @position Testing; validates isApplePlatform.ts implementation
 */

import {describe, it, expect, vi, afterEach} from 'vitest';
import {isAndroidPlatform, isApplePlatform} from './isApplePlatform';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('isApplePlatform', () => {
  it('trusts a client-hints platform that names one', () => {
    vi.stubGlobal('navigator', {
      userAgentData: {platform: 'macOS'},
      platform: 'Win32',
    });
    expect(isApplePlatform()).toBe(true);

    vi.stubGlobal('navigator', {
      userAgentData: {platform: 'Windows'},
      platform: 'MacIntel',
    });
    expect(isApplePlatform()).toBe(false);
  });

  it.each([
    ['blank', ''],
    ['whitespace', '   '],
    ['the spec Unknown sentinel', 'Unknown'],
    ['unknown in any case', 'UNKNOWN'],
    ['a non-string', null],
  ])('falls through to navigator.platform on %s', (_label, platform) => {
    vi.stubGlobal('navigator', {
      userAgentData: {platform},
      platform: 'MacIntel',
    });
    expect(isApplePlatform()).toBe(true);

    vi.stubGlobal('navigator', {userAgentData: {platform}, platform: 'Win32'});
    expect(isApplePlatform()).toBe(false);
  });

  it('falls back to navigator.platform when client hints are absent', () => {
    vi.stubGlobal('navigator', {platform: 'iPhone'});
    expect(isApplePlatform()).toBe(true);

    vi.stubGlobal('navigator', {platform: 'Linux x86_64'});
    expect(isApplePlatform()).toBe(false);
  });

  it('answers false when there is no navigator at all', () => {
    vi.stubGlobal('navigator', undefined);
    expect(isApplePlatform()).toBe(false);
  });
});

describe('isAndroidPlatform', () => {
  it('trusts a client-hints platform that names one', () => {
    vi.stubGlobal('navigator', {
      userAgentData: {platform: 'Android'},
      userAgent: 'Mozilla/5.0 (X11; Linux x86_64)',
    });
    expect(isAndroidPlatform()).toBe(true);

    vi.stubGlobal('navigator', {
      userAgentData: {platform: 'Linux'},
      userAgent: 'Mozilla/5.0 (Linux; Android 16)',
    });
    expect(isAndroidPlatform()).toBe(false);
  });

  it('falls back to the user agent string when client hints name nothing', () => {
    vi.stubGlobal('navigator', {
      userAgentData: {platform: ''},
      platform: 'Linux armv8l',
      userAgent: 'Mozilla/5.0 (Linux; Android 16; SM-S931U) Chrome/134',
    });
    expect(isAndroidPlatform()).toBe(true);

    vi.stubGlobal('navigator', {
      platform: 'iPhone',
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X)',
    });
    expect(isAndroidPlatform()).toBe(false);
  });

  it('is false without a navigator', () => {
    vi.stubGlobal('navigator', undefined);
    expect(isAndroidPlatform()).toBe(false);
  });
});
