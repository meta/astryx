// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file needPictures: which theme editor results and picture results skip a
 * picture case off CI and fail it on CI, and which run it.
 * @input results that took pictures, took none for want of a usable browser,
 *   or name another problem
 * @output Proof that a picture case skips off CI, and fails on CI with the
 *   reason, only when no usable browser took its picture
 * @position Tests for test-utils/theme-render-stub.mjs's needPictures
 */

import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {needPictures} from './theme-render-stub.mjs';

const BORDER =
  'the size change the added border makes on badge was not measured';
const ADVICE =
  'Install Playwright with its browser (pnpm add playwright, then npx playwright install chromium), or check that /usr/bin/chromium starts on this machine. The HTML preview needs neither.';
const NO_BROWSER =
  'No browser was found to take the picture. Install Playwright with its browser (pnpm add playwright, then npx playwright install chromium), or install Google Chrome or Chromium. The HTML preview needs neither.';

/**
 * A theme editor result with no pictures.
 * @param {{pictureProblem?: string | null, notes?: string[]}} data
 */
const result = data => ({data: {pictures: [], notes: [], ...data}});

/** A test context whose skip records that it was called. */
const context = () => ({skip: vi.fn()});

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('needPictures off CI', () => {
  beforeEach(() => {
    vi.stubEnv('CI', '');
  });

  it.each([
    [
      'no browser was found',
      result({
        pictureProblem:
          'No picture was taken: No browser was found to take the picture. Install Google Chrome or Chromium.',
      }),
    ],
    [
      'a measurement found no browser',
      result({
        notes: [`${BORDER}: No browser was found to take the picture.`],
      }),
    ],
    [
      'a measurement found a browser that could not start',
      result({
        notes: [
          `${BORDER}: /usr/bin/chromium could not take it: error while loading shared libraries: libnss3.so. ${ADVICE}`,
        ],
      }),
    ],
    [
      'a measurement found a browser that did not finish',
      result({
        notes: [
          `${BORDER}: /usr/bin/chromium did not finish within 20 seconds, so it was stopped. ${ADVICE}`,
        ],
      }),
    ],
    [
      'a measurement found no temp folder for a browser',
      result({
        notes: [
          `${BORDER}: no browser was started: the system temp folder cannot be written (EACCES)`,
        ],
      }),
    ],
    ['a screenshot found no browser', {ok: false, reason: NO_BROWSER}],
    [
      'a screenshot found a browser that could not start',
      {
        ok: false,
        reason: `/usr/bin/chromium could not take it: error while loading shared libraries: libnss3.so. ${ADVICE}`,
      },
    ],
  ])('skips when %s, and says why', (_, r) => {
    const ctx = context();
    needPictures(r, ctx);
    expect(ctx.skip).toHaveBeenCalledOnce();
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringMatching(/^skipped: /),
    );
  });

  it.each([
    ['a picture was taken', {data: {pictures: ['themes/t/preview.png']}}],
    [
      'a measurement names a part the sheet does not draw',
      result({notes: [`${BORDER}: badge is not drawn on the sheet`]}),
    ],
    [
      'a second browser took the picture',
      result({
        notes: [
          "the picture was taken with /usr/bin/chromium; playwright's own browser could not take it: Executable doesn't exist",
        ],
      }),
    ],
    ['the size was measured', result({notes: ['badge grows by 2px in width']})],
    ['a screenshot took its picture', {ok: true, file: 'p.png'}],
  ])('runs the case when %s', (_, r) => {
    const ctx = context();
    needPictures(r, ctx);
    expect(ctx.skip).not.toHaveBeenCalled();
  });
});

describe('needPictures on CI', () => {
  beforeEach(() => {
    vi.stubEnv('CI', '1');
  });

  it('fails a case whose browser could not start, with the reason', () => {
    const ctx = context();
    expect(() =>
      needPictures(
        result({
          notes: [
            `${BORDER}: /usr/bin/chromium could not take it: error while loading shared libraries: libnss3.so. ${ADVICE}`,
          ],
        }),
        ctx,
      ),
    ).toThrow(
      /^No picture on CI, where picture cases run: .*could not take it: error while loading shared libraries/,
    );
    expect(ctx.skip).not.toHaveBeenCalled();
  });

  it('fails a case whose screenshot found no browser, with the reason', () => {
    const ctx = context();
    expect(() => needPictures({ok: false, reason: NO_BROWSER}, ctx)).toThrow(
      /^No picture on CI, where picture cases run: No browser was found to take the picture/,
    );
    expect(ctx.skip).not.toHaveBeenCalled();
  });

  it('runs a case that took its picture', () => {
    const ctx = context();
    expect(() =>
      needPictures({data: {pictures: ['themes/t/preview.png']}}, ctx),
    ).not.toThrow();
  });
});
