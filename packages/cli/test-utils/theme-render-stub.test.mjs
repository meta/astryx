// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file needPictures: which theme editor results skip a picture case off CI
 * and fail it on CI, and which run it.
 * @input results that took pictures, took none for want of a usable browser,
 *   or name another problem
 * @output Proof that a picture case skips off CI, and fails on CI with the
 *   reason, only when no usable browser took its picture
 * @position Tests for test-utils/theme-render-stub.mjs's needPictures, and
 *   a check that each reason it reads is still written where it is made
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {
  NO_USABLE_BROWSER,
  TAKEN_BY_ANOTHER,
  needPictures,
} from './theme-render-stub.mjs';

/** The CLI package, whose files write the reasons needPictures reads. */
const CLI = path.join(import.meta.dirname, '..');

const BORDER =
  'the size change the added border makes on badge was not measured';
const ADVICE =
  'Install Playwright with its browser (pnpm add playwright, then npx playwright install chromium), or check that /usr/bin/chromium starts on this machine. The HTML preview needs neither.';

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

  it('runs a case that took its picture', () => {
    const ctx = context();
    expect(() =>
      needPictures({data: {pictures: ['themes/t/preview.png']}}, ctx),
    ).not.toThrow();
  });
});

// A reworded reason in the file that writes it would make needPictures miss
// it, and a picture case would fail off CI where it should skip.
describe('the reasons needPictures reads', () => {
  it.each([...NO_USABLE_BROWSER, TAKEN_BY_ANOTHER])(
    'are written, in order on one line, by $file: $pieces',
    ({file, pieces}) => {
      const lines = fs.readFileSync(path.join(CLI, file), 'utf8').split('\n');
      const writes = lines.some(line => {
        let at = 0;
        return pieces.every(piece => {
          const found = line.indexOf(piece, at);
          at = found + piece.length;
          return found >= 0;
        });
      });
      expect(writes, `${file} no longer writes ${JSON.stringify(pieces)}`).toBe(
        true,
      );
    },
  );
});
