// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file toastViewportRetry.test.ts
 * @input Failed-import errors as Chromium, Firefox, Safari and a script-tag
 *   bundler report them
 * @output Tests that only a native module error with a URL gives a retry URL,
 *   and that each retry URL is new to the module map
 * @position Unit test of Toast/toastViewportRetry.ts
 */

import {describe, expect, it} from 'vitest';
import {failedModuleUrl, retryUrl} from './toastViewportRetry';

describe('toastViewportRetry', () => {
  it('reads the URL from Chromium and Firefox errors only', () => {
    const url = 'https://example.com/assets/ToastViewport-a1b2.js';
    expect(
      failedModuleUrl(
        new TypeError(`Failed to fetch dynamically imported module: ${url}`),
      ),
    ).toBe(url);
    expect(
      failedModuleUrl(
        new TypeError(`error loading dynamically imported module: ${url}`),
      ),
    ).toBe(url);
    expect(
      failedModuleUrl(new TypeError('Importing a module script failed.')),
    ).toBeNull();
    expect(
      failedModuleUrl(new Error(`Loading chunk 123 failed.\n(error: ${url})`)),
    ).toBeNull();
  });

  it('gives each retry a query the module map has not seen, keeping the path', () => {
    const url = 'https://example.com/assets/ToastViewport-a1b2.js?v=1';
    expect(retryUrl(url, 2)).toBe(
      'https://example.com/assets/ToastViewport-a1b2.js?v=1&astryx-retry=2',
    );
    expect(retryUrl(url, 3)).not.toBe(retryUrl(url, 2));
  });
});
