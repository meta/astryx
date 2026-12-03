#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file chrome-macos-stills.mjs
 * @input The dispatch's cell list (CELLS, JSON), a built Storybook and its
 *   story index, and the Playwright install of the checkout under test
 * @output `cells`: the checked cells with their keys; `capture`: one PNG per
 *   cell from branded Chrome (Playwright's `chrome` channel) and the Chrome
 *   version; `report`: a Markdown and JSON record of the head, the base, macOS,
 *   Chrome and each cell's result
 * @position The helper of .github/workflows/chrome-macos-stills.yml, taken
 *   from the workflow's own ref, not from the pull request under test, so a
 *   head that predates it still runs.
 */

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import {createRequire} from 'node:module';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

/** The report's first line: what the stills are, and what they are not. */
export const TITLE = 'Branded Chrome on macOS (Playwright chrome channel)';

/** The most cells one dispatch captures. */
export const MAX_CELLS = 24;

/** A cell key: the only names the stills, and their published paths, use. */
export const CELL_KEY = /^[a-z0-9-]+--[a-z0-9-]+(?:__[a-z0-9]+)+$/;

const STORY = /^[a-z0-9-]+--[a-z0-9-]+$/;
const VIEWPORT = /^(\d{3,4})x(\d{3,4})$/;
const THEMES = new Set([
  'none',
  'neutral',
  'stone',
  'butter',
  'chocolate',
  'gothic',
  'matcha',
  'probe',
  'y2k',
]);
const MODES = new Set(['light', 'dark']);
const DIRS = new Set(['ltr', 'rtl']);

/**
 * The cells of the dispatch input, checked, each with its key; throws, naming
 * the first problem, on anything else.
 * @param {string} text a JSON array of {story, viewport, theme?, mode?, dir?}
 */
export function parseCells(text) {
  let list;
  try {
    list = JSON.parse(String(text ?? ''));
  } catch {
    throw new Error('cells must be a JSON array');
  }
  if (!Array.isArray(list) || list.length === 0)
    throw new Error('cells must be a non-empty JSON array');
  if (list.length > MAX_CELLS)
    throw new Error(`cells has ${list.length} entries; at most ${MAX_CELLS}`);
  const seen = new Set();
  return list.map((cell, i) => {
    const where = `cell ${i + 1}`;
    if (!cell || typeof cell !== 'object' || Array.isArray(cell))
      throw new Error(`${where} is not an object`);
    const extra = Object.keys(cell).filter(
      k => !['story', 'viewport', 'theme', 'mode', 'dir'].includes(k),
    );
    if (extra.length)
      throw new Error(`${where} has an unknown field: ${extra[0]}`);
    if (!STORY.test(String(cell.story)))
      throw new Error(
        `${where}: story must be a story id like core-button--primary`,
      );
    const vp = VIEWPORT.exec(String(cell.viewport));
    const [width, height] = vp ? [Number(vp[1]), Number(vp[2])] : [0, 0];
    if (!vp || width < 320 || height < 320 || width > 2560 || height > 2560)
      throw new Error(`${where}: viewport must be WIDTHxHEIGHT, each 320-2560`);
    for (const [field, allowed] of [
      ['theme', THEMES],
      ['mode', MODES],
      ['dir', DIRS],
    ])
      if (cell[field] !== undefined && !allowed.has(cell[field]))
        throw new Error(
          `${where}: ${field} must be one of ${[...allowed].join(', ')}`,
        );
    const key = [
      cell.story,
      `${width}x${height}`,
      cell.theme,
      cell.mode,
      cell.dir,
    ]
      .filter(Boolean)
      .join('__');
    if (!CELL_KEY.test(key))
      throw new Error(`${where}: its key ${key} is not a safe name`);
    if (seen.has(key)) throw new Error(`${where} repeats ${key}`);
    seen.add(key);
    return {
      key,
      story: cell.story,
      width,
      height,
      theme: cell.theme,
      mode: cell.mode,
      dir: cell.dir,
    };
  });
}

/** Resolves the dispatch ID against the stories in this Storybook build. */
export function resolveStory(id, storyIds) {
  if (storyIds.has(id)) return id;
  // Storybook IDs can omit the word breaks in a component name.
  const compact = value => {
    const separator = value.indexOf('--');
    return (
      value.slice(0, separator).replaceAll('-', '') + value.slice(separator)
    );
  };
  const requested = compact(id);
  const matches = [...storyIds].filter(story => compact(story) === requested);
  if (matches.length === 1) return matches[0];
  throw new Error(
    matches.length > 1
      ? `Ambiguous Storybook story "${id}"; use an exact ID: ${matches.join(', ')}`
      : `Storybook story "${id}" is not in this build's index.json`,
  );
}

/** The story URL (path and query) for one cell. */
export function storyPath(cell) {
  const globals = [
    cell.theme && `astryxTheme:${cell.theme}`,
    cell.mode && `colorMode:${cell.mode}`,
    cell.dir && `direction:${cell.dir}`,
  ].filter(Boolean);
  const query = new URLSearchParams({id: cell.story, viewMode: 'story'});
  if (globals.length) query.set('globals', globals.join(';'));
  return `/iframe.html?${query}`;
}

const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};

function serve(root) {
  const base = path.resolve(root);
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const file = path.resolve(base, `.${decodeURIComponent(url.pathname)}`);
    if (!file.startsWith(base + path.sep) && file !== base)
      return res.writeHead(403).end();
    const target =
      fs.existsSync(file) && fs.statSync(file).isDirectory()
        ? path.join(file, 'index.html')
        : file;
    if (!fs.existsSync(target)) return res.writeHead(404).end();
    res.writeHead(200, {
      'content-type': TYPES[path.extname(target)] ?? 'application/octet-stream',
    });
    fs.createReadStream(target).pipe(res);
  });
  return new Promise(resolve =>
    server.listen(0, '127.0.0.1', () => resolve(server)),
  );
}

/** Branded Chrome, not Playwright's bundled Chromium. */
export function launchOptions() {
  return {channel: 'chrome'};
}

/** Screenshots every cell from one built Storybook; returns per-cell results and the Chrome version. */
async function capture({dist, cells, out}) {
  const {entries} = JSON.parse(
    fs.readFileSync(path.join(dist, 'index.json'), 'utf8'),
  );
  const storyIds = new Set(
    Object.keys(entries).filter(id => entries[id].type === 'story'),
  );
  const {chromium} = createRequire(path.join(process.cwd(), 'package.json'))(
    'playwright',
  );
  fs.mkdirSync(out, {recursive: true});
  const server = await serve(dist);
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch(launchOptions());
  const results = [];
  try {
    for (const cell of cells) {
      let page;
      try {
        const story = resolveStory(cell.story, storyIds);
        page = await browser.newPage({
          viewport: {width: cell.width, height: cell.height},
          reducedMotion: 'reduce',
        });
        await page.goto(origin + storyPath({...cell, story}), {
          waitUntil: 'networkidle',
          timeout: 60_000,
        });
        await page.waitForSelector('#storybook-root > *', {timeout: 30_000});
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(300);
        await page.screenshot({path: path.join(out, `${cell.key}.png`)});
        results.push({
          key: cell.key,
          result: 'captured',
          ...(story !== cell.story && {story}),
        });
      } catch (error) {
        results.push({
          key: cell.key,
          result: 'failed',
          reason: String(error.message ?? error).split('\n')[0],
        });
      } finally {
        await page?.close();
      }
    }
    return {chrome: browser.version(), results};
  } finally {
    await browser.close();
    server.close();
  }
}

/** Markdown for the job summary and the artifact. */
export function renderReport({headSha, baseSha, macos, chrome, head, base}) {
  const rows = head.map(h => {
    const b = base.find(x => x.key === h.key);
    return `| \`${h.key}\` | ${h.result} | ${b?.result ?? 'not run'} |`;
  });
  return [
    `## ${TITLE}`,
    '',
    `- Head: \`${headSha}\``,
    `- Base: \`${baseSha}\``,
    `- macOS: ${macos}`,
    `- Chrome: ${chrome}`,
    '',
    '| Cell | Head | Base |',
    '|---|---|---|',
    ...rows,
    '',
  ].join('\n');
}

async function main(argv) {
  const [command] = argv;
  const flag = name => {
    const i = argv.indexOf(`--${name}`);
    return i === -1 ? null : argv[i + 1];
  };
  if (command === 'cells') {
    const cells = parseCells(process.env.CELLS);
    fs.writeFileSync(flag('out'), JSON.stringify(cells, null, 2));
    console.log(`${cells.length} cells: ${cells.map(c => c.key).join(', ')}`);
    return 0;
  }
  if (command === 'capture') {
    const cells = JSON.parse(fs.readFileSync(flag('cells'), 'utf8'));
    const got = await capture({dist: flag('dist'), cells, out: flag('out')});
    fs.writeFileSync(
      path.join(flag('out'), 'capture.json'),
      JSON.stringify(got, null, 2),
    );
    console.log(
      `Chrome ${got.chrome}: ${got.results.filter(r => r.result === 'captured').length}/${cells.length} captured`,
    );
    return 0;
  }
  if (command === 'report') {
    // A base that did not build or capture reads as no results: its cells show "not run".
    const read = dir => {
      try {
        return JSON.parse(
          fs.readFileSync(path.join(dir, 'capture.json'), 'utf8'),
        );
      } catch {
        return {chrome: null, results: []};
      }
    };
    const head = read(flag('head'));
    const base = read(flag('base'));
    const macos = execFileSync('sw_vers', ['-productVersion'], {
      encoding: 'utf8',
    }).trim();
    const report = {
      headSha: process.env.HEAD_SHA,
      baseSha: process.env.BASE_SHA,
      macos,
      chrome: head.chrome,
      head: head.results,
      base: base.results,
    };
    const out = flag('out');
    fs.mkdirSync(out, {recursive: true});
    fs.writeFileSync(
      path.join(out, 'report.json'),
      JSON.stringify(report, null, 2),
    );
    const md = renderReport(report);
    fs.writeFileSync(path.join(out, 'report.md'), md);
    if (process.env.GITHUB_STEP_SUMMARY)
      fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
    console.log(md);
    // Every head cell must be captured; a base cell may be missing (a new story).
    return head.results.every(r => r.result === 'captured') ? 0 : 1;
  }
  console.error('usage: chrome-macos-stills.mjs cells|capture|report ...');
  return 2;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main(process.argv.slice(2)).then(
    code => process.exit(code),
    error => {
      console.error(`::error::${error.message}`);
      process.exit(1);
    },
  );
}
