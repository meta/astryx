// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Text a picture draws over the text beside it (top nav items given a
 * width narrower than their labels, so each label runs into the next) is
 * measured in the page by the browser that takes the picture and named in
 * show's result: a note and an open problem for each picture that draws
 * it, the sample page and a sheet each on their own.
 */

import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import {themeEditNew, themeEditSet, themeEditShow} from './theme-edit.mjs';
import {
  makeLinkedFixture,
  removeLinkedFixture,
} from '../../test-utils/linked-fixture.mjs';
import {FIXTURE_PACKAGES} from '../../test-utils/base-theme-fixture.mjs';
import {installRealBaseThemes} from '../../test-utils/real-base-themes.mjs';
import {
  needPictures,
  realRenders,
} from '../../test-utils/theme-render-stub.mjs';

// Its assertions read what the browser measures on the drawn sheets.
realRenders(true);

const T = 300_000;
/** @type {string} */
let cwd;
/** Why neutral could not be installed here, or ''. */
let unbuilt = '';
beforeAll(async () => {
  cwd = makeLinkedFixture('astryx-theme-text-over-', FIXTURE_PACKAGES);
  unbuilt = await installRealBaseThemes(cwd, ['neutral']);
}, T);
afterAll(() => {
  if (cwd) removeLinkedFixture(cwd);
});

describe('text the pictures draw over the text beside it', () => {
  it(
    'top nav labels that run into each other are a note and a problem',
    async ctx => {
      if (unbuilt) return;
      await themeEditNew('h', {cwd, like: 'neutral'});
      await themeEditSet('h', 'mode', 'light-only', {cwd});
      await themeEditSet('h', 'width', '32px', {cwd, on: 'top-nav-item'});
      const shown = /** @type {any} */ (
        await themeEditShow('h', {cwd, section: 'navigation', png: true})
      );
      needPictures(shown, ctx);
      const r = shown.data;
      expect(r.pictures).toContain('themes/h/sheet-navigation-1.png');
      expect(
        /** @type {Array<{problem: string}>} */ (r.openProblems).some(p =>
          /^top-nav-item labels drawn over the text beside them in the sheet's pictures/.test(
            p.problem,
          ),
        ),
      ).toBe(true);
      expect(
        /** @type {string[]} */ (r.notes).some(n =>
          /draws \d+ top-nav-item labels? over the text beside/.test(n),
        ),
      ).toBe(true);
    },
    T,
  );

  it(
    'names each picture that draws it, the sample page and the sheet apart',
    async ctx => {
      if (unbuilt) return;
      const shown = /** @type {any} */ (
        await themeEditShow('h', {cwd, section: 'navigation', png: true})
      );
      needPictures(shown, ctx);
      const r = shown.data;
      const over = /** @type {string[]} */ (r.notes).filter(n =>
        /over the text beside/.test(n),
      );
      const page = over.find(n => /themes\/h\/preview\.png/.test(n));
      const sheet = over.find(n =>
        /themes\/h\/sheet-navigation-1\.png/.test(n),
      );
      expect(page).toBeDefined();
      expect(sheet).toBeDefined();
      expect(page).not.toBe(sheet);
      expect(sheet).toMatch(/"Projects"/);
    },
    T,
  );
});
