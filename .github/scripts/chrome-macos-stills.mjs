#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file chrome-macos-stills.mjs
 * @input The dispatch's cell list (CELLS, JSON), a built Storybook and its
 *   story index, and the Playwright install of the checkout under test
 * @output `cells`: the checked cells with their keys; `capture`: one PNG per
 *   cell from branded Chrome (Playwright's `chrome` channel), after the cell's
 *   scripted steps when it has them and only when its expectFocus target then
 *   has focus, and the Chrome version; `report`: a Markdown and JSON record of the head, the base, macOS,
 *   Chrome and each cell's result; `stillsKey`: the dispatch's dedupe key
 * @position The helper of .github/workflows/chrome-macos-stills.yml, taken
 *   from the workflow's own ref, not from the pull request under test, so a
 *   head that predates it still runs.
 */

import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

/** The report's first line: what the stills are, and what they are not. */
export const TITLE = 'Branded Chrome on macOS (Playwright chrome channel)';

/** A value with every object's keys in sorted order, so equal values serialize alike. */
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map(key => [key, canonical(value[key])]),
    );
  }
  return value;
}

/**
 * The dedupe key of a dispatch: the same key means the same stills. It covers
 * every input that changes a capture (the pull request, its head, the base as
 * given, the cells and whether they publish) and the blob of this workflow
 * and of this script, so a change to either captures again. Cells that parse
 * as JSON key by their value: not their spacing, and not their key order.
 * @param {{pr: string, headSha: string, baseSha: string, cells: string,
 *   publish: boolean | string, workflowBlob: string, scriptBlob: string}} input
 * @returns {string} sha256, hex
 */
export function stillsKey({
  pr,
  headSha,
  baseSha,
  cells,
  publish,
  workflowBlob,
  scriptBlob,
}) {
  let cellValue = cells;
  try {
    cellValue = canonical(JSON.parse(cells));
  } catch {
    // A cell list that does not parse fails its own check later; it keys as given.
  }
  const fields = [
    String(pr),
    String(headSha),
    String(baseSha ?? ''),
    cellValue,
    String(publish) === 'true',
    String(workflowBlob),
    String(scriptBlob),
  ];
  return createHash('sha256').update(JSON.stringify(fields)).digest('hex');
}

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
/** A coarse cell captures as under a finger: touch input and a mobile viewport, so `(pointer: coarse)` matches. */
const POINTERS = new Set(['fine', 'coarse']);
/** Stills capture under reduced motion, which stops or slows the animations that honour it; `full` keeps motion a look depends on, such as a scroll-driven tilt. */
const MOTIONS = new Set(['reduce', 'full']);

/** Scripted steps per cell: data from the dispatch input, checked against these lists; never script text. */
export const MAX_STEPS = 12;
const STEP_KINDS = [
  'press',
  'click',
  'hover',
  'focus',
  'waitForFocus',
  'pointerDown',
];
const KEYS = new Set([
  'Tab',
  'Enter',
  'Escape',
  'Space',
  'Backspace',
  'Delete',
  'Home',
  'End',
  'PageUp',
  'PageDown',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  ...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',
]);
const MODIFIERS = new Set(['Shift', 'Control', 'Alt', 'Meta']);
const ROLES = new Set([
  'button',
  'checkbox',
  'combobox',
  'dialog',
  'grid',
  'gridcell',
  'link',
  'listbox',
  'menu',
  'menuitem',
  'menuitemcheckbox',
  'menuitemradio',
  'option',
  'radio',
  'row',
  'searchbox',
  'slider',
  'spinbutton',
  'switch',
  'tab',
  'tablist',
  'tabpanel',
  'textbox',
  'tooltip',
  'tree',
  'treeitem',
]);
const STATE = /^[a-z0-9]{1,24}$/;
const TEST_ID = /^[A-Za-z0-9_-]{1,64}$/;
// Printable text without control characters (C0, DEL and C1), for an accessible name or label.
const NAME = /^[^\u0000-\u001f\u007f-\u009f]{1,80}$/;

/**
 * A target, checked: {role, name?} | {testId} | {label}; a focus check (expectFocus, baseExpectFocus) also takes
 * {body: true}, which means no element has focus.
 */
function parseTarget(target, where, {allowBody = false} = {}) {
  if (!target || typeof target !== 'object' || Array.isArray(target))
    throw new Error(`${where}: target must be an object`);
  const keys = Object.keys(target).sort().join(',');
  if (keys === 'body') {
    if (target.body !== true) throw new Error(`${where}: body must be true`);
    if (!allowBody)
      throw new Error(
        `${where}: {body: true} is only a focus check target (expectFocus, baseExpectFocus)`,
      );
    return {body: true};
  }
  if (keys === 'role' || keys === 'name,role') {
    if (!ROLES.has(target.role))
      throw new Error(`${where}: role must be one of ${[...ROLES].join(', ')}`);
    if (target.name !== undefined && !NAME.test(String(target.name)))
      throw new Error(`${where}: name must be 1-80 printable characters`);
    return target.name === undefined
      ? {role: target.role}
      : {role: target.role, name: String(target.name)};
  }
  if (keys === 'testId') {
    if (!TEST_ID.test(String(target.testId)))
      throw new Error(`${where}: testId must be 1-64 letters, digits, _ or -`);
    return {testId: String(target.testId)};
  }
  if (keys === 'label') {
    if (!NAME.test(String(target.label)))
      throw new Error(`${where}: label must be 1-80 printable characters`);
    return {label: String(target.label)};
  }
  throw new Error(
    `${where}: target must be {role, name?}, {testId} or {label}${allowBody ? ', or {body: true}' : ''}`,
  );
}

function parseModifiers(list, where) {
  if (list === undefined) return [];
  if (
    !Array.isArray(list) ||
    list.some(m => !MODIFIERS.has(m)) ||
    new Set(list).size !== list.length
  )
    throw new Error(
      `${where}: modifiers must be distinct values from ${[...MODIFIERS].join(', ')}`,
    );
  return [...list];
}

/** A cell's steps, checked; each is {kind, key?, target?, modifiers}. */
function parseSteps(steps, where) {
  if (!Array.isArray(steps) || steps.length === 0)
    throw new Error(`${where}: steps must be a non-empty array`);
  if (steps.length > MAX_STEPS)
    throw new Error(
      `${where}: steps has ${steps.length} entries; at most ${MAX_STEPS}`,
    );
  // A step after a held press would release it (click) or move focus away (focus, press), so the press comes last.
  const pressAt = steps.findIndex(
    st => st && typeof st === 'object' && 'pointerDown' in st,
  );
  if (pressAt !== -1 && pressAt !== steps.length - 1)
    throw new Error(
      `${where} step ${pressAt + 2}: no step may follow pointerDown (it would release the press or move focus)`,
    );
  return steps.map((step, i) => {
    const at = `${where} step ${i + 1}`;
    if (!step || typeof step !== 'object' || Array.isArray(step))
      throw new Error(`${at} is not an object`);
    const kinds = STEP_KINDS.filter(k => k in step);
    if (kinds.length !== 1)
      throw new Error(
        `${at} must have exactly one of ${STEP_KINDS.join(', ')}`,
      );
    const [kind] = kinds;
    const allowed =
      kind === 'press' || kind === 'click' ? [kind, 'modifiers'] : [kind];
    const extra = Object.keys(step).filter(k => !allowed.includes(k));
    if (extra.length)
      throw new Error(`${at} has an unknown field: ${extra[0]}`);
    const modifiers = parseModifiers(step.modifiers, at);
    if (kind === 'press') {
      if (!KEYS.has(step.press))
        throw new Error(
          `${at}: press must be a named key (Tab, Enter, Escape, Space, arrows, Home, End, PageUp, PageDown, Backspace, Delete) or one letter (a-z, A-Z) or digit`,
        );
      return {kind, key: step.press, modifiers};
    }
    return {kind, target: parseTarget(step[kind], at), modifiers};
  });
}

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
      k =>
        ![
          'story',
          'viewport',
          'theme',
          'mode',
          'dir',
          'pointer',
          'motion',
          'state',
          'steps',
          'expectFocus',
          'baseExpectFocus',
        ].includes(k),
    );
    if (extra.length)
      throw new Error(`${where} has an unknown field: ${extra[0]}`);
    if (!STORY.test(String(cell.story)))
      throw new Error(
        `${where}: story must be a story ID like core-button--primary. It may differ from Storybook's ID only in hyphens before the first "--" (core-segmented-control--default finds core-segmentedcontrol--default); an exact ID wins, and an ID that matches more than one story fails`,
      );
    const vp = VIEWPORT.exec(String(cell.viewport));
    const [width, height] = vp ? [Number(vp[1]), Number(vp[2])] : [0, 0];
    if (!vp || width < 320 || height < 320 || width > 2560 || height > 2560)
      throw new Error(`${where}: viewport must be WIDTHxHEIGHT, each 320-2560`);
    for (const [field, allowed] of [
      ['theme', THEMES],
      ['mode', MODES],
      ['dir', DIRS],
      ['pointer', POINTERS],
      ['motion', MOTIONS],
    ])
      if (cell[field] !== undefined && !allowed.has(cell[field]))
        throw new Error(
          `${where}: ${field} must be one of ${[...allowed].join(', ')}`,
        );
    const scripted = ['state', 'steps', 'expectFocus'].filter(
      k => cell[k] !== undefined,
    );
    if (scripted.length && scripted.length !== 3)
      throw new Error(
        `${where}: steps need a state name and an expectFocus target as well`,
      );
    if (
      scripted.length &&
      (typeof cell.state !== 'string' || !STATE.test(cell.state))
    )
      throw new Error(
        `${where}: state must be a string of 1-24 lowercase letters or digits`,
      );
    // A state named like a theme, mode, direction, `coarse` or `full` would share that variant's key.
    if (
      scripted.length &&
      (THEMES.has(cell.state) ||
        MODES.has(cell.state) ||
        DIRS.has(cell.state) ||
        cell.state === 'coarse' ||
        cell.state === 'full')
    )
      throw new Error(
        `${where}: state ${cell.state} names a theme, mode or direction, or a pointer or motion that reaches a key; pick another name`,
      );
    const steps = scripted.length ? parseSteps(cell.steps, where) : undefined;
    // Click, hover and pointerDown go through the mouse, so a coarse cell would show mouse behaviour.
    const mouseStep = steps?.find(st =>
      ['click', 'hover', 'pointerDown'].includes(st.kind),
    );
    if (cell.pointer === 'coarse' && mouseStep)
      throw new Error(
        `${where}: a coarse cell's steps may only press keys or focus; ${mouseStep.kind} uses the mouse`,
      );
    const expectFocus = scripted.length
      ? parseTarget(cell.expectFocus, `${where} expectFocus`, {allowBody: true})
      : undefined;
    // baseExpectFocus changes only the base side's focus check: steps, story and variants stay the same on both
    // sides, so a before/after pair compares one scenario.
    if (cell.baseExpectFocus !== undefined && !scripted.length)
      throw new Error(
        `${where}: baseExpectFocus only goes with steps, a state and expectFocus`,
      );
    const baseExpectFocus =
      cell.baseExpectFocus === undefined
        ? undefined
        : parseTarget(cell.baseExpectFocus, `${where} baseExpectFocus`, {
            allowBody: true,
          });
    const key = [
      cell.story,
      `${width}x${height}`,
      cell.theme,
      cell.mode,
      cell.dir,
      // The default, fine pointer adds nothing, so existing keys stay the same.
      cell.pointer === 'coarse' ? 'coarse' : undefined,
      cell.motion === 'full' ? 'full' : undefined,
      cell.state,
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
      ...(cell.pointer === 'coarse' ? {pointer: 'coarse'} : {}),
      ...(cell.motion === 'full' ? {motion: 'full'} : {}),
      ...(steps ? {state: cell.state, steps, expectFocus} : {}),
      ...(baseExpectFocus ? {baseExpectFocus} : {}),
    };
  });
}

/** A Playwright locator for a checked target. */
export function locate(page, target) {
  if (target.role)
    return page.getByRole(
      target.role,
      target.name === undefined ? {} : {name: target.name, exact: true},
    );
  if (target.testId) return page.getByTestId(target.testId);
  return page.getByLabel(target.label, {exact: true});
}

const describeTarget = t =>
  t.role
    ? `${t.role}${t.name === undefined ? '' : ` "${t.name}"`}`
    : t.body
      ? 'the page body (nothing focused)'
      : t.testId
        ? `testId ${t.testId}`
        : `label "${t.label}"`;

/**
 * Runs a cell's steps on a page, then checks that its expectFocus target has focus. Throws, naming the step or the
 * focus that did not match, so a bad step fails the cell instead of capturing the wrong state.
 */
export async function runSteps(
  page,
  cell,
  {timeout = 5_000, side = 'head'} = {},
) {
  for (const [i, step] of cell.steps.entries()) {
    const label = `step ${i + 1} (${step.kind}${step.key ? ` ${[...step.modifiers, step.key].join('+')}` : ` ${describeTarget(step.target)}`})`;
    try {
      if (step.kind === 'press') {
        await page.keyboard.press([...step.modifiers, step.key].join('+'));
        continue;
      }
      const target = locate(page, step.target).first();
      if (step.kind === 'click')
        await target.click({modifiers: step.modifiers, timeout});
      else if (step.kind === 'hover') await target.hover({timeout});
      else if (step.kind === 'focus') await target.focus({timeout});
      else if (step.kind === 'pointerDown') {
        // A held press: hover scrolls the target into view and checks that it receives the pointer, then the button
        // goes down and stays down until the capture's teardown, so the still shows :active paint.
        await target.hover({timeout});
        await page.mouse.down();
      } else {
        const handle = await target.elementHandle({timeout});
        await page.waitForFunction(
          el => el === el.ownerDocument.activeElement,
          handle,
          {timeout},
        );
      }
    } catch (error) {
      throw new Error(
        `${label} failed: ${String(error.message ?? error).split('\n')[0]}`,
      );
    }
  }
  await assertFocus(page, cell, {timeout, side});
}

/** The focus target a side checks: baseExpectFocus on the base when the cell has one, else expectFocus. */
export function focusTarget(cell, side = 'head') {
  return side === 'base' && cell.baseExpectFocus
    ? cell.baseExpectFocus
    : cell.expectFocus;
}

/** Throws, naming both elements, unless the side's focus target has focus now ({body: true}: nothing focused). */
export async function assertFocus(
  page,
  cell,
  {timeout = 5_000, side = 'head'} = {},
) {
  const target = focusTarget(cell, side);
  const focused = target.body
    ? await page.evaluate(
        () =>
          !document.activeElement || document.activeElement === document.body,
      )
    : await locate(page, target)
        .first()
        .evaluate(el => el === el.ownerDocument.activeElement, null, {timeout})
        .catch(() => false);
  if (!focused) {
    const actual = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return 'the page body';
      const name =
        el.getAttribute('aria-label') ||
        (el.textContent || '').trim().slice(0, 40);
      return `${el.tagName.toLowerCase()}${el.getAttribute('role') ? ` role=${el.getAttribute('role')}` : ''}${name ? ` "${name}"` : ''}`;
    });
    throw new Error(
      `expected focus on ${describeTarget(target)}, but focus is on ${actual}`,
    );
  }
}

/**
 * Lets the page settle before the still, then checks focus again for a cell with steps, so focus that moves while the
 * page settles fails the cell instead of being captured.
 */
export async function settle(page, cell, {ms = 300, side = 'head'} = {}) {
  await page.waitForTimeout(ms);
  if (cell.steps) await assertFocus(page, cell, {side});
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

/**
 * Waits until the story has rendered something with a box: the first element below #storybook-root with a non-empty
 * bounding box. Storybook's theme wrapper under the root can be `display: contents`, which has no box of its own, so
 * the check does not depend on the wrapper. The still is the whole viewport, so no element's box decides what is captured.
 */
export async function waitForStoryBox(page, {timeout = 30_000} = {}) {
  await page.waitForFunction(storyHasBox, null, {timeout});
}

/** Whether the story has rendered an element with a box below #storybook-root. It runs in the page. */
export function storyHasBox() {
  const root = document.querySelector('#storybook-root');
  if (!root) return false;
  for (const el of root.querySelectorAll('*')) {
    const box = el.getBoundingClientRect();
    if (box.width > 0 && box.height > 0) return true;
  }
  return false;
}

/** Branded Chrome, not Playwright's bundled Chromium. */
export function launchOptions() {
  return {channel: 'chrome'};
}

/** Screenshots every cell from one built Storybook; returns per-cell results and the Chrome version. */
async function capture({dist, cells, out, side = 'head'}) {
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
        const coarse = cell.pointer === 'coarse';
        page = await browser.newPage({
          viewport: {width: cell.width, height: cell.height},
          reducedMotion: cell.motion === 'full' ? 'no-preference' : 'reduce',
          hasTouch: coarse,
          isMobile: coarse,
        });
        await page.goto(origin + storyPath({...cell, story}), {
          waitUntil: 'networkidle',
          timeout: 60_000,
        });
        await waitForStoryBox(page);
        await page.evaluate(() => document.fonts.ready);
        if (cell.steps) await runSteps(page, cell, {side});
        await settle(page, cell, {side});
        // A coarse still is never a mouse still by mistake: check before the image is written.
        const pointerCoarse = await page.evaluate(
          () => matchMedia('(pointer: coarse)').matches,
        );
        if (coarse && !pointerCoarse)
          throw new Error('the page did not report (pointer: coarse)');
        await page.screenshot({path: path.join(out, `${cell.key}.png`)});
        results.push({
          key: cell.key,
          result: 'captured',
          pointerCoarse,
          ...(story !== cell.story && {story}),
        });
      } catch (error) {
        results.push({
          key: cell.key,
          result: 'failed',
          reason: String(error.message ?? error).split('\n')[0],
        });
      } finally {
        // Release a held press before the page closes (no page when the story id did not resolve).
        if (page && cell.steps?.some(st => st.kind === 'pointerDown'))
          await page.mouse.up().catch(() => {});
        await page?.close();
      }
    }
    return {chrome: browser.version(), results};
  } finally {
    await browser.close();
    server.close();
  }
}

/**
 * The head cells that fail the job: every head cell must be captured (and, with steps, reach its expected focus). No
 * head result at all counts as a failure, so a green run always means every cell was captured. A base cell may be
 * missing (a story the pull request adds), so base results never fail the job.
 */
export function headFailures(head) {
  if (!head?.length)
    return [{key: 'every cell', reason: 'no head capture ran'}];
  return head
    .filter(r => r.result !== 'captured')
    .map(r => ({key: r.key, reason: r.reason ?? r.result}));
}

/** Markdown for the job summary and the artifact. */
function failureLines(head) {
  const failed = headFailures(head);
  if (!failed.length) return [];
  return [
    `**${failed.length} head cell${failed.length === 1 ? '' : 's'} failed, so this run fails:**`,
    '',
    ...failed.map(f => `- \`${f.key}\`: ${f.reason}`),
    '',
  ];
}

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
    ...failureLines(head),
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
    const side = flag('side') ?? 'head';
    if (side !== 'head' && side !== 'base')
      throw new Error('--side must be head or base');
    const got = await capture({
      dist: flag('dist'),
      cells,
      out: flag('out'),
      side,
    });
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
    let macos = 'unknown';
    try {
      macos = execFileSync('sw_vers', ['-productVersion'], {
        encoding: 'utf8',
      }).trim();
    } catch {
      // Not macOS (a test run): the report still records every cell.
    }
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
    return headFailures(head.results).length ? 1 : 0;
  }
  console.error('usage: chrome-macos-stills.mjs cells|capture|report ...');
  return 2;
}

if (
  process.argv[1] &&
  fs.existsSync(process.argv[1]) &&
  fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main(process.argv.slice(2)).then(
    code => process.exit(code),
    error => {
      console.error(`::error::${error.message}`);
      process.exit(1);
    },
  );
}
