// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Real-browser proof of the lowered-scheme fallback.
 * @input Core's built astryx.css and reset.css, the neutral theme from a real
 *   themeBuild, lowered by lightningcss for Chrome 100 and Safari 15; run
 *   with ASTRYX_LOWERED_SCHEME_BROWSER=1 and the engines named in
 *   ASTRYX_LOWERED_SCHEME_ENGINES (default chromium)
 * @output A themed surface keeps its fill when the page declares no scheme
 *   (theme on html, on a wrapper, in a portal), keeps its dark fill under
 *   reset.css for a dark reader, and matches the unlowered page
 * @position The browser half of lowered-scheme.test.mjs; the node project's
 *   global setup builds Core
 */

import * as fs from 'node:fs';
import {createRequire} from 'node:module';
import * as path from 'node:path';
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import {themeBuild} from './build.mjs';

const RUN = process.env.ASTRYX_LOWERED_SCHEME_BROWSER === '1';
const ENGINES = (process.env.ASTRYX_LOWERED_SCHEME_ENGINES ?? 'chromium')
  .split(',')
  .map(name => name.trim())
  .filter(Boolean);

const REPO_ROOT = path.resolve(import.meta.dirname, '../../../../..');
const THEME_DIR = path.join(REPO_ROOT, 'packages/themes/neutral');
const require = createRequire(
  path.join(REPO_ROOT, 'packages/build/package.json'),
);
const LOWERING_TARGETS = {chrome: 100 << 16, safari: 15 << 16};

const WHITE = 'rgb(255, 255, 255)';
const NEUTRAL_DARK_POPOVER = 'rgb(27, 27, 27)';
const SURFACE =
  '<div id="surface" style="background-color: var(--color-background-popover); width: 40px; height: 40px"></div>';

/** @type {{core: string, reset: string, theme: string}} */
let sources;
let tmpDir = '';

/**
 * @param {string} css
 * @param {boolean} lowered
 */
function prepare(css, lowered) {
  if (!lowered) return css;
  const {transform} = require('lightningcss');
  return transform({
    filename: 'page.css',
    code: Buffer.from(css),
    targets: LOWERING_TARGETS,
  }).code.toString();
}

/** The cases each engine renders: the page's markup, its CSS and the reader's scheme. */
const CASES = [
  {
    name: 'theme on html, no page scheme',
    html: `<html data-astryx-theme="neutral"><body><div>${SURFACE}</div></body></html>`,
    reset: false,
    scheme: 'light',
    expected: WHITE,
  },
  {
    name: 'theme on a wrapper, no page scheme',
    html: `<html><body><div data-astryx-theme="neutral">${SURFACE}</div></body></html>`,
    reset: false,
    scheme: 'light',
    expected: WHITE,
  },
  {
    name: 'a portal beside the app root, no page scheme',
    html: `<html data-astryx-theme="neutral"><body><div id="root"></div><div id="portal">${SURFACE}</div></body></html>`,
    reset: false,
    scheme: 'light',
    expected: WHITE,
  },
  {
    name: 'reset.css and a dark reader',
    html: `<html data-astryx-theme="neutral"><body><div>${SURFACE}</div></body></html>`,
    reset: true,
    scheme: 'dark',
    expected: NEUTRAL_DARK_POPOVER,
  },
];

beforeAll(async () => {
  if (!RUN) return;
  tmpDir = fs.mkdtempSync(path.join(THEME_DIR, '.tmp-lowered-scheme-'));
  const out = path.join(tmpDir, 'theme.css');
  await themeBuild(
    path.join('src', 'neutralTheme.ts'),
    {out},
    {cwd: THEME_DIR},
  );
  sources = {
    core: fs.readFileSync(
      path.join(REPO_ROOT, 'packages/core/dist/astryx.css'),
      'utf8',
    ),
    reset: fs.readFileSync(
      path.join(REPO_ROOT, 'packages/core/src/reset.css'),
      'utf8',
    ),
    theme: fs.readFileSync(out, 'utf8'),
  };
}, 240_000);

afterAll(() => {
  if (tmpDir) fs.rmSync(tmpDir, {recursive: true, force: true});
});

describe.skipIf(!RUN).each(ENGINES)('lowered light-dark() in %s', engine => {
  /** @type {import('playwright').Browser} */
  let browser;

  beforeAll(async () => {
    const playwright = await import('playwright');
    browser = await playwright[engine].launch();
  }, 120_000);

  afterAll(async () => {
    await browser?.close();
  });

  /**
   * @param {(typeof CASES)[number]} testCase
   * @param {boolean} lowered
   */
  async function fill(testCase, lowered) {
    const page = await browser.newPage();
    await page.emulateMedia({colorScheme: testCase.scheme});
    const css = prepare(
      [testCase.reset ? sources.reset : '', sources.core, sources.theme].join(
        '\n',
      ),
      lowered,
    );
    await page.setContent(
      testCase.html.replace(
        '<body>',
        `<head><style>${css}</style></head><body>`,
      ),
    );
    const value = await page.$eval(
      '#surface',
      element =>
        element.ownerDocument.defaultView?.getComputedStyle(element)
          .backgroundColor,
    );
    await page.close();
    return value;
  }

  for (const testCase of CASES) {
    it(`${testCase.name}: the surface keeps its fill`, async () => {
      expect(await fill(testCase, true)).toBe(testCase.expected);
    });

    it(`${testCase.name}: lowered and unlowered agree`, async () => {
      expect(await fill(testCase, true)).toBe(await fill(testCase, false));
    });
  }
});
