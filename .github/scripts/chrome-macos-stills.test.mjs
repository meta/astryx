// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file chrome-macos-stills.test.mjs
 * @input .github/workflows/chrome-macos-stills.yml,
 *   .github/scripts/chrome-macos-stills.mjs and .github/scripts/publish-stills.mjs
 * @output Proof that the Chrome macOS stills start only on a dispatch, hold no
 *   permission by default, read the repository and nothing more in the job
 *   that runs pull-request code, run only the current head (a fork's only with
 *   ci:run), check the cells, and that only the publish job writes: for a
 *   same-repository pull request the API confirms, from main's code, to
 *   assets/pr-<n>, with paths built only from safe cell keys
 * @position Node coverage for the dispatch-only branded-Chrome stills workflow
 */

import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import yaml from 'yaml';
import {
  CELL_KEY,
  launchOptions,
  MAX_CELLS,
  MAX_STEPS,
  runSteps,
  assertFocus,
  focusTarget,
  settle,
  storyHasBox,
  waitForStoryBox,
  TITLE,
  parseCells,
  headFailures,
  renderReport,
  resolveStory,
  storyPath,
  stillsKey,
} from './chrome-macos-stills.mjs';
import {publishStills, stillsToPublish} from './publish-stills.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const workflow = yaml.parse(
  fs.readFileSync(
    path.join(root, '.github/workflows/chrome-macos-stills.yml'),
    'utf8',
  ),
);
const stills = workflow.jobs.stills;
const publish = workflow.jobs.publish;
const step = (job, name) => job.steps.find(s => s.name === name);
const SHA = 'a'.repeat(40);
// The smallest valid PNG: signature, IHDR, IDAT and IEND.
const PNG = Buffer.from(
  '89504e470d0a1a0a0000000d4948445200000001000000010806000000' +
    '1f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082',
  'hex',
);

/*
 * One real browser serves the file's browser tests: Playwright's Chrome channel, its bundled Chromium, or a system
 * Chromium (STILLS_TEST_CHROMIUM, /usr/bin/chromium-browser, /usr/bin/chromium) where the Playwright download is
 * unavailable. It starts once, before the tests and outside the per-test 30 s: on a loaded runner a browser start
 * can use most of that, and no test checks the start. Each launch attempt may take LAUNCH_ATTEMPT_MS, so a hung
 * launch moves on to the next browser; the hook's bound holds every attempt. When no browser starts, the browser
 * tests are skipped, loudly, never passed. STILLS_TEST_LAUNCH_DELAY_MS delays the start, so a test run can show
 * that a slow start fails no test.
 */
const LAUNCH_ATTEMPT_MS = 90_000;
const MAX_LAUNCH_ATTEMPTS = 5;
let sharedBrowser = null;
beforeAll(
  async () => {
    const delay = Number(process.env.STILLS_TEST_LAUNCH_DELAY_MS ?? 0);
    if (delay > 0) await new Promise(resolve => setTimeout(resolve, delay));
    let chromium = null;
    try {
      ({chromium} = await import('playwright'));
    } catch {
      // No Playwright: the browser tests are skipped.
    }
    const systemPaths = [
      process.env.STILLS_TEST_CHROMIUM,
      '/usr/bin/chromium-browser',
      '/usr/bin/chromium',
    ].filter(p => p && fs.existsSync(p));
    for (const options of chromium
      ? [
          launchOptions(),
          {},
          ...systemPaths.map(executablePath => ({executablePath})),
        ]
      : []) {
      try {
        sharedBrowser = await chromium.launch({
          ...options,
          timeout: LAUNCH_ATTEMPT_MS,
        });
        return;
      } catch {
        // Try the next browser.
      }
    }
  },
  MAX_LAUNCH_ATTEMPTS * LAUNCH_ATTEMPT_MS +
    Number(process.env.STILLS_TEST_LAUNCH_DELAY_MS ?? 0) +
    30_000,
);
afterAll(async () => {
  await sharedBrowser?.close();
});

/**
 * A test's view of the shared browser: each page opens in a browser context of its own, and close() closes this
 * test's contexts, never the browser. Without a browser the test is skipped, loudly, never passed.
 */
async function realBrowser(ctx, what) {
  if (!sharedBrowser) {
    console.warn(`skipped: no browser (${what})`);
    return ctx.skip('skipped: no browser');
  }
  const contexts = [];
  return {
    async newPage(options) {
      const context = await sharedBrowser.newContext(options);
      contexts.push(context);
      return context.newPage();
    },
    async close() {
      await Promise.all(contexts.map(context => context.close()));
    },
  };
}

describe('the workflow', () => {
  it('starts only on a dispatch and holds no permission by default', () => {
    expect(Object.keys(workflow.on)).toEqual(['workflow_dispatch']);
    expect(workflow.permissions).toEqual({});
  });

  it('reads the repository and nothing more in the job that runs pull-request code', () => {
    expect(stills.permissions).toEqual({contents: 'read'});
    expect(stills['runs-on']).toBe('macos-15');
    for (const s of stills.steps.filter(x =>
      x.uses?.startsWith('actions/checkout'),
    ))
      expect(s.with['persist-credentials']).toBe(false);
    expect(JSON.stringify(stills.steps)).not.toMatch(/secrets\./);
  });

  it('runs only the current head, a fork only with ci:run, and decides same-repository from the API', () => {
    const run = step(stills, "Check the pull request's head and label").run;
    expect(run).toContain('gh api "repos/$REPO/pulls/$PR"');
    expect(run).toContain('The head of #$PR moved');
    expect(run).toContain('has no ci:run label');
    expect(run).toMatch(/same_repo=\$\(\[ "\$head_repo" = "\$REPO" \]/);
    expect(stills.outputs.same_repo).toBe('${{ steps.pr.outputs.same_repo }}');
  });

  it("launches Playwright's chrome channel for every capture", () => {
    expect(launchOptions()).toEqual({channel: 'chrome'});
    const source = fs.readFileSync(
      path.join(root, '.github/scripts/chrome-macos-stills.mjs'),
      'utf8',
    );
    expect(source).toContain('chromium.launch(launchOptions())');
    expect(source.match(/chromium\.launch\(/g)).toHaveLength(1);
  });

  it('captures in branded Chrome at the head and the base', () => {
    expect(step(stills, 'Install branded Chrome').run).toBe(
      'npx playwright install chrome',
    );
    expect(step(stills, 'Capture the head').run).toContain(
      'capture --side head --dist "$RUNNER_TEMP/storybook-head"',
    );
    expect(step(stills, 'Capture the base').run).toContain(
      'capture --side base --dist .base/apps/storybook/dist',
    );
    expect(step(stills, 'Check out the base').with.ref).toBe(
      '${{ steps.pr.outputs.base_sha }}',
    );
  });

  it('writes only in the publish job, for a same-repository pull request, from main', () => {
    expect(publish.permissions).toEqual({contents: 'write'});
    expect(publish.if).toBe(
      "${{ !cancelled() && needs.stills.result == 'success' && inputs.publish && needs.stills.outputs.same_repo == 'true' }}",
    );
    const checkout = step(publish, 'Checkout trusted default-branch code');
    expect(checkout.with.ref).toBe('main');
    expect(checkout.with['persist-credentials']).toBe(false);
    const again = step(
      publish,
      'Check the pull request is from this repository',
    ).run;
    expect(again).toContain('gh api "repos/$REPO/pulls/$PR"');
    expect(again).toContain('is not from $REPO; nothing is published');
    // Nothing from the pull request's tree runs here: only the downloaded artifact is read.
    expect(
      publish.steps.filter(s => s.uses?.startsWith('actions/checkout')),
    ).toHaveLength(1);
  });

  const movedSha = 'b'.repeat(40);
  it.each([
    ['current head', `${SHA}|owner/repo`, 0, 0, 'publish=true\n', ''],
    [
      'moved head',
      `${movedSha}|owner/repo`,
      0,
      1,
      '',
      `::error::The head of #17 moved from ${SHA} to ${movedSha}; nothing was published; the captured stills are in this run's artifact; dispatch again with the current head.`,
    ],
    ['fork', `${SHA}|owner/fork`, 0, 1, '', '::error::'],
    ['invalid head', '|owner/repo', 0, 1, '', '::error::'],
    ['failed API call', `${SHA}|owner/repo`, 1, 1, '', ''],
  ])(
    'authorizes publishing only for a current same-repo head: %s',
    (_case, reply, apiStatus, status, output, annotation) => {
      const check = step(
        publish,
        'Check the pull request is from this repository',
      );
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stills-pr-'));
      const outputFile = path.join(dir, 'output');
      try {
        fs.writeFileSync(outputFile, '');
        const result = spawnSync(
          'bash',
          [
            '--noprofile',
            '--norc',
            '-eo',
            'pipefail',
            '-c',
            `gh() { printf '%s\\n' "$REPLY"; return "$API_STATUS"; }\n${check.run}`,
          ],
          {
            encoding: 'utf8',
            env: {
              PATH: process.env.PATH,
              PR: '17',
              REPO: 'owner/repo',
              HEAD_SHA: SHA,
              GITHUB_OUTPUT: outputFile,
              REPLY: reply,
              API_STATUS: String(apiStatus),
            },
          },
        );
        expect(result.status, result.stdout + result.stderr).toBe(status);
        expect(fs.readFileSync(outputFile, 'utf8')).toBe(output);
        if (annotation) expect(result.stdout).toContain(annotation);
        for (const name of ['Download the stills', 'Publish the stills'])
          expect(step(publish, name).if).toBe(
            `steps.${check.id}.outputs.publish == 'true'`,
          );
      } finally {
        fs.rmSync(dir, {recursive: true, force: true});
      }
    },
  );

  it('loads the publisher from only the files its sparse checkout takes', () => {
    const files = step(publish, 'Checkout trusted default-branch code')
      .with['sparse-checkout'].trim()
      .split('\n');
    expect(files).toEqual([
      '.github/scripts/publish-stills.mjs',
      '.github/scripts/chrome-macos-stills.mjs',
      '.github/scripts/lib/assets-branch.mjs',
    ]);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stills-sparse-'));
    for (const file of files) {
      fs.mkdirSync(path.dirname(path.join(dir, file)), {recursive: true});
      fs.copyFileSync(path.join(root, file), path.join(dir, file));
    }
    const result = spawnSync(
      process.execPath,
      [
        '--input-type=module',
        '-e',
        "await import('./.github/scripts/publish-stills.mjs')",
      ],
      {cwd: dir, encoding: 'utf8'},
    );
    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
  });

  it("shows only the first check's reason when it stops the run", () => {
    for (const name of ['Write the stills report', 'Upload the stills'])
      expect(step(stills, name).if).toBe(
        "always() && steps.pr.outcome == 'success'",
      );
  });
});

describe('parseCells', () => {
  const cell = extra =>
    JSON.stringify([
      {story: 'core-button--primary', viewport: '1280x800', ...extra},
    ]);

  it('keys a cell by its story, viewport, theme, mode and direction', () => {
    expect(
      parseCells(cell({theme: 'neutral', mode: 'dark', dir: 'rtl'}))[0].key,
    ).toBe('core-button--primary__1280x800__neutral__dark__rtl');
    expect(CELL_KEY.test(parseCells(cell({}))[0].key)).toBe(true);
  });

  it('refuses anything that could name a path, and anything unknown', () => {
    for (const bad of [
      [{story: '../core-button--primary', viewport: '1280x800'}],
      [{story: 'core/button--primary', viewport: '1280x800'}],
      [{story: 'core-button--primary', viewport: '100x100'}],
      [{story: 'core-button--primary', viewport: '1280x800', theme: 'evil'}],
      [{story: 'core-button--primary', viewport: '1280x800', file: 'x'}],
    ])
      expect(() => parseCells(JSON.stringify(bad))).toThrow();
    expect(() => parseCells('not json')).toThrow('JSON array');
    expect(() =>
      parseCells(JSON.stringify([{story: 'core/button', viewport: '400x400'}])),
    ).toThrow(
      /only in hyphens before the first "--".*an exact ID wins, and an ID that matches more than one story fails/,
    );
    expect(() =>
      parseCells(
        JSON.stringify(
          Array.from({length: MAX_CELLS + 1}, (_, i) => ({
            story: `a-b--c${i}`,
            viewport: '400x400',
          })),
        ),
      ),
    ).toThrow(`at most ${MAX_CELLS}`);
    expect(() =>
      parseCells(
        JSON.stringify([
          {story: 'a-b--c', viewport: '400x400'},
          {story: 'a-b--c', viewport: '400x400'},
        ]),
      ),
    ).toThrow('repeats');
  });

  it("opens the story with Storybook's own globals", () => {
    const [c] = parseCells(cell({theme: 'gothic', mode: 'dark', dir: 'rtl'}));
    const url = new URL(`http://x${storyPath(c)}`);
    expect(url.pathname).toBe('/iframe.html');
    expect(url.searchParams.get('id')).toBe('core-button--primary');
    expect(url.searchParams.get('globals')).toBe(
      'astryxTheme:gothic;colorMode:dark;direction:rtl',
    );
  });

  it('reports under a title that says what the stills are', () => {
    const md = renderReport({
      headSha: SHA,
      baseSha: SHA,
      macos: '15.6',
      chrome: '142.0',
      head: [{key: 'a-b--c__400x400', result: 'captured'}],
      base: [],
    });
    expect(md).toContain(`## ${TITLE}`);
    expect(md).toContain('| `a-b--c__400x400` | captured | not run |');
  });
});

describe('resolveStory', () => {
  const ids = new Set([
    'core-button--touch-targets',
    'core-segmentedcontrol--default',
    'core-textinput--default',
  ]);

  it.each([
    ['core-segmented-control--default', 'core-segmentedcontrol--default'],
    ['core-text-input--default', 'core-textinput--default'],
    ['core-button--touch-targets', 'core-button--touch-targets'],
  ])('resolves %s to %s', (requested, indexed) => {
    expect(resolveStory(requested, ids)).toBe(indexed);
  });

  it('prefers an exact ID and rejects a fallback with multiple matches', () => {
    const exact = 'core-text-input--default';
    const variants = new Set([...ids, exact]);
    expect(resolveStory(exact, variants)).toBe(exact);
    expect(() => resolveStory('core-text-in-put--default', variants)).toThrow(
      'Ambiguous Storybook story',
    );
  });

  it('does not substitute a different story variant', () => {
    expect(() => resolveStory('core-button--touchtargets', ids)).toThrow(
      'is not in this build',
    );
  });
});

describe('publish-stills', () => {
  const fixture = () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stills-'));
    fs.mkdirSync(path.join(dir, 'head'));
    fs.mkdirSync(path.join(dir, 'base'));
    fs.writeFileSync(
      path.join(dir, 'head', 'core-button--primary__1280x800.png'),
      PNG,
    );
    fs.writeFileSync(
      path.join(dir, 'base', 'core-button--primary__1280x800.png'),
      PNG,
    );
    fs.writeFileSync(path.join(dir, 'head', 'Evil.Name.png'), PNG);
    fs.writeFileSync(
      path.join(dir, 'head', 'core-x--y__400x400.png'),
      Buffer.from('not an image'),
    );
    return dir;
  };

  it('builds paths only from safe cell keys and publishes only files with a PNG or WebP signature', () => {
    const files = stillsToPublish(fixture(), SHA);
    expect(files.map(f => f.path)).toEqual([
      `stills/${SHA}/head/core-button--primary__1280x800.png`,
      `stills/${SHA}/base/core-button--primary__1280x800.png`,
    ]);
    expect(() => stillsToPublish(fixture(), 'main')).toThrow('not a head SHA');
  });

  it('writes only assets/pr-<n>, built from the validated PR number', async () => {
    const routes = [];
    const request = async (method, route, body) => {
      routes.push(`${method} ${route}`);
      const json = route.endsWith('/blobs')
        ? {sha: 'b'}
        : route.endsWith('/trees')
          ? {sha: 't'}
          : route.endsWith('/commits') && method === 'POST'
            ? {sha: 'c'}
            : {};
      return {status: method === 'GET' ? 404 : 201, json: async () => json};
    };
    const result = await publishStills({
      input: fixture(),
      pr: 42,
      headSha: SHA,
      repository: 'meta/astryx',
      request,
    });
    expect(routes).toContain(
      'GET /repos/meta/astryx/git/ref/heads/assets/pr-42',
    );
    expect(routes.filter(r => r.includes('/git/refs'))).toEqual([
      'POST /repos/meta/astryx/git/refs',
    ]);
    expect(result.imageBase).toBe(
      `https://raw.githubusercontent.com/meta/astryx/assets/pr-42/stills/${SHA}/`,
    );
    await expect(
      publishStills({
        input: fixture(),
        pr: 'x',
        headSha: SHA,
        repository: 'meta/astryx',
        request,
      }),
    ).rejects.toThrow('not a PR number');
  });
});

describe('scripted steps', () => {
  const base = {story: 'core-menu--default', viewport: '1280x800'};
  const open = {
    ...base,
    state: 'open',
    steps: [
      {focus: {role: 'button', name: 'Options'}},
      {press: 'Enter'},
      {waitForFocus: {role: 'menuitem', name: 'Copy'}},
    ],
    expectFocus: {role: 'menuitem', name: 'Copy'},
  };
  const parse = cells => parseCells(JSON.stringify(cells));

  it('checks the steps and names the state in the key', () => {
    const [cell] = parse([open]);
    expect(cell.key).toBe('core-menu--default__1280x800__open');
    expect(CELL_KEY.test(cell.key)).toBe(true);
    expect(cell.steps).toEqual([
      {kind: 'focus', target: {role: 'button', name: 'Options'}, modifiers: []},
      {kind: 'press', key: 'Enter', modifiers: []},
      {
        kind: 'waitForFocus',
        target: {role: 'menuitem', name: 'Copy'},
        modifiers: [],
      },
    ]);
    expect(cell.expectFocus).toEqual({role: 'menuitem', name: 'Copy'});
  });

  it('lets two states of one story sit side by side', () => {
    const closed = {
      ...open,
      state: 'closed',
      steps: [{focus: {testId: 'trigger'}}],
      expectFocus: {testId: 'trigger'},
    };
    expect(parse([base, open, closed]).map(c => c.key)).toEqual([
      'core-menu--default__1280x800',
      'core-menu--default__1280x800__open',
      'core-menu--default__1280x800__closed',
    ]);
  });

  it('takes press with modifiers, click with modifiers, hover and a label target', () => {
    const [cell] = parse([
      {
        ...base,
        state: 'range',
        steps: [
          {press: 'Tab', modifiers: ['Shift']},
          {click: {role: 'row', name: 'Row 3'}, modifiers: ['Shift']},
          {hover: {label: 'Delete row'}},
        ],
        expectFocus: {role: 'row', name: 'Row 3'},
      },
    ]);
    expect(
      cell.steps.map(s => [s.kind, s.key ?? s.target, s.modifiers]),
    ).toEqual([
      ['press', 'Tab', ['Shift']],
      ['click', {role: 'row', name: 'Row 3'}, ['Shift']],
      ['hover', {label: 'Delete row'}, []],
    ]);
  });

  it.each([
    ['steps without a state', {...open, state: undefined}, 'need a state name'],
    [
      'steps without expectFocus',
      {...open, expectFocus: undefined},
      'need a state name',
    ],
    ['a state with capitals', {...open, state: 'Open'}, 'state must be'],
    ['an unknown step', {...open, steps: [{type: 'x'}]}, 'exactly one of'],
    [
      'two kinds in one step',
      {...open, steps: [{press: 'Tab', focus: {testId: 'a'}}]},
      'exactly one of',
    ],
    ['an unknown key', {...open, steps: [{press: 'F12'}]}, 'press must be'],
    [
      'a key chord as text',
      {...open, steps: [{press: 'Shift+Tab'}]},
      'press must be',
    ],
    [
      'an unknown modifier',
      {...open, steps: [{press: 'Tab', modifiers: ['Hyper']}]},
      'modifiers must be',
    ],
    [
      'modifiers on hover',
      {...open, steps: [{hover: {testId: 'a'}, modifiers: ['Shift']}]},
      'unknown field: modifiers',
    ],
    [
      'an unknown role',
      {...open, steps: [{focus: {role: 'blink'}}]},
      'role must be',
    ],
    [
      'a CSS selector target',
      {...open, steps: [{click: {selector: '#x'}}]},
      'target must be',
    ],
    [
      'a script string as a target',
      {...open, steps: [{click: 'document.body.click()'}]},
      'target must be an object',
    ],
    [
      'a test id with a space',
      {...open, steps: [{focus: {testId: 'a b'}}]},
      'testId must be',
    ],
    [
      'a name with a newline',
      {...open, expectFocus: {role: 'button', name: 'a\nb'}},
      'name must be',
    ],
    [
      'a name with a C1 control character',
      {...open, expectFocus: {role: 'button', name: 'Ed\u0085it'}},
      'name must be',
    ],
    ['a state of 0', {...open, state: 0}, 'state must be a string'],
    ['a state of false', {...open, state: false}, 'state must be a string'],
    ['a state of null', {...open, state: null}, 'state must be a string'],
    [
      'a state named like a mode',
      {...open, state: 'dark'},
      'names a theme, mode or direction',
    ],
    [
      'a state named like a theme',
      {...open, state: 'neutral'},
      'names a theme, mode or direction',
    ],
    [
      'a state named like a direction',
      {...open, state: 'rtl'},
      'names a theme, mode or direction',
    ],
    [
      'a name over 80 characters',
      {...open, expectFocus: {label: 'x'.repeat(81)}},
      'label must be',
    ],
    [
      'too many steps',
      {...open, steps: Array(MAX_STEPS + 1).fill({press: 'Tab'})},
      `at most ${MAX_STEPS}`,
    ],
  ])('refuses %s', (_name, cell, message) => {
    expect(() => parse([cell])).toThrow(message);
  });

  /** A stub page that records the Playwright calls a cell's steps make. */
  function stubPage({
    focusedIs = () => true,
    activeIs = 'button role=button "Options"',
  } = {}) {
    const calls = [];
    const locator = desc => {
      const l = {
        first: () => l,
        click: async opts => calls.push(['click', desc, opts.modifiers]),
        hover: async () => calls.push(['hover', desc]),
        focus: async () => calls.push(['focus', desc]),
        elementHandle: async () => {
          calls.push(['handle', desc]);
          return desc;
        },
        evaluate: async () => focusedIs(desc),
      };
      return l;
    };
    const page = {
      getByRole: (role, opts) =>
        locator(
          `role:${role}${opts.name ? `:${opts.name}` : ''}${opts.exact ? ':exact' : ''}`,
        ),
      getByTestId: id => locator(`testId:${id}`),
      getByLabel: (label, opts) =>
        locator(`label:${label}${opts.exact ? ':exact' : ''}`),
      keyboard: {press: async key => calls.push(['press', key])},
      waitForFunction: async (_fn, handle) =>
        calls.push(['waitForFocus', handle]),
      evaluate: async () => activeIs,
    };
    return {page, calls};
  }

  it('turns each step into the matching Playwright call, by exact role name, test id or label', async () => {
    const [cell] = parse([
      {
        ...base,
        state: 'mixed',
        steps: [
          {focus: {role: 'button', name: 'Options'}},
          {press: 'Tab', modifiers: ['Shift']},
          {click: {testId: 'row-3'}, modifiers: ['Shift']},
          {hover: {label: 'Delete'}},
          {waitForFocus: {role: 'menuitem', name: 'Copy'}},
        ],
        expectFocus: {role: 'menuitem', name: 'Copy'},
      },
    ]);
    const {page, calls} = stubPage();
    await runSteps(page, cell);
    expect(calls).toEqual([
      ['focus', 'role:button:Options:exact'],
      ['press', 'Shift+Tab'],
      ['click', 'testId:row-3', ['Shift']],
      ['hover', 'label:Delete:exact'],
      ['handle', 'role:menuitem:Copy:exact'],
      ['waitForFocus', 'role:menuitem:Copy:exact'],
    ]);
  });

  it('fails the cell, naming both elements, when focus is not on the expected element', async () => {
    const [cell] = parse([open]);
    const {page} = stubPage({
      focusedIs: () => false,
      activeIs: 'button role=button "Options"',
    });
    await expect(runSteps(page, cell)).rejects.toThrow(
      'expected focus on menuitem "Copy", but focus is on button role=button "Options"',
    );
  });

  it('names the step that failed', async () => {
    const [cell] = parse([open]);
    const {page} = stubPage();
    page.keyboard.press = async () => {
      throw new Error('Target closed\nmore detail');
    };
    await expect(runSteps(page, cell)).rejects.toThrow(
      'step 2 (press Enter) failed: Target closed',
    );
  });
});

describe('waiting for the story', () => {
  it('finds no box while only a display: contents theme wrapper is there, and a box once the story renders; the still is the whole viewport', async ctx => {
    const browser = await realBrowser(ctx, 'story readiness test');
    try {
      const page = await browser.newPage({viewport: {width: 400, height: 300}});
      expect(await page.evaluate(storyHasBox)).toBe(false);
      await page.setContent(
        '<div id="storybook-root"><div class="theme" style="display: contents"></div></div>',
      );
      // Only the empty, box-less wrapper exists: the story has not rendered.
      expect(await page.evaluate(storyHasBox)).toBe(false);
      await page.evaluate(() => {
        const button = document.createElement('button');
        button.textContent = 'Story';
        document.querySelector('.theme').append(button);
      });
      expect(await page.evaluate(storyHasBox)).toBe(true);
      const png = await page.screenshot();
      expect(png.readUInt32BE(16)).toBe(400);
      expect(png.readUInt32BE(20)).toBe(300);
    } finally {
      await browser.close();
    }
  });

  it('blocks until the story has a box: waitForStoryBox waits on storyHasBox, 30 s by default, and fails when the wait does', async () => {
    const calls = [];
    const page = {
      async waitForFunction(fn, arg, options) {
        calls.push({fn, arg, options});
        if (options.timeout < 100) throw new Error('Timeout exceeded');
      },
    };
    await waitForStoryBox(page);
    await waitForStoryBox(page, {timeout: 2_000});
    expect(calls).toEqual([
      {fn: storyHasBox, arg: null, options: {timeout: 30_000}},
      {fn: storyHasBox, arg: null, options: {timeout: 2_000}},
    ]);
    await expect(waitForStoryBox(page, {timeout: 50})).rejects.toThrow(
      'Timeout exceeded',
    );
  });

  it('the capture waits with waitForStoryBox before its steps and its still', () => {
    const source = fs.readFileSync(
      path.join(root, '.github/scripts/chrome-macos-stills.mjs'),
      'utf8',
    );
    const wait = source.indexOf('await waitForStoryBox(page);');
    expect(wait).toBeGreaterThan(-1);
    expect(wait).toBeLessThan(
      source.indexOf('if (cell.steps) await runSteps(page, cell, {side});'),
    );
  });

  it('caps each capture step at 10 minutes so a stuck capture fails fast', () => {
    for (const name of ['Capture the head', 'Capture the base'])
      expect(step(stills, name)['timeout-minutes']).toBe(10);
  });
});

describe('a failed cell fails the run', () => {
  const script = path.join(root, '.github/scripts/chrome-macos-stills.mjs');
  function report(headResults) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stills-report-'));
    fs.mkdirSync(path.join(dir, 'head'));
    if (headResults)
      fs.writeFileSync(
        path.join(dir, 'head', 'capture.json'),
        JSON.stringify({chrome: '158', results: headResults}),
      );
    const run = spawnSync(
      process.execPath,
      [
        script,
        'report',
        '--head',
        path.join(dir, 'head'),
        '--base',
        path.join(dir, 'base'),
        '--out',
        path.join(dir, 'out'),
      ],
      {
        encoding: 'utf8',
        env: {
          ...process.env,
          GITHUB_STEP_SUMMARY: '',
          HEAD_SHA: SHA,
          BASE_SHA: SHA,
        },
      },
    );
    return {status: run.status, out: run.stdout};
  }
  const open = {
    key: 'core-dropdownmenu--default__1280x800__open',
    result: 'captured',
  };
  const wrong = {
    key: 'core-dropdownmenu--default__1280x800__wrongfocus',
    result: 'failed',
    reason:
      'expected focus on menuitem "Delete", but focus is on li role=menuitem "Edit"',
  };

  it('exits 1 when one head cell failed, naming it and its reason', () => {
    const {status, out} = report([open, wrong]);
    expect(status).toBe(1);
    expect(out).toContain('1 head cell failed, so this run fails');
    expect(out).toContain(`\`${wrong.key}\`: ${wrong.reason}`);
  });

  it('exits 0 only when every head cell was captured', () => {
    const {status, out} = report([open]);
    expect(status).toBe(0);
    expect(out).not.toContain('failed, so this run fails');
  });

  it('exits 1 when no head capture ran at all', () => {
    expect(report(null).status).toBe(1);
    expect(headFailures([])).toEqual([
      {key: 'every cell', reason: 'no head capture ran'},
    ]);
  });

  it('never fails on a base cell, which a new story may lack', () => {
    expect(headFailures([open])).toEqual([]);
  });
});

describe('focus is checked again just before the still', () => {
  const cell = parseCells(
    JSON.stringify([
      {
        story: 'core-menu--default',
        viewport: '1280x800',
        state: 'open',
        steps: [{focus: {role: 'button', name: 'A'}}],
        expectFocus: {role: 'button', name: 'A'},
      },
    ]),
  )[0];

  it('takes letters in either case as a key', () => {
    const [c] = parseCells(
      JSON.stringify([
        {
          story: 'core-menu--default',
          viewport: '1280x800',
          state: 'typed',
          steps: [{press: 'A'}, {press: 'a', modifiers: ['Shift']}],
          expectFocus: {testId: 'field'},
        },
      ]),
    );
    expect(c.steps.map(s => s.key)).toEqual(['A', 'a']);
  });

  it('settle checks focus again for a cell with steps, and not for a plain cell', async () => {
    const calls = [];
    const page = {
      waitForTimeout: async ms => calls.push(['wait', ms]),
      getByRole: () => ({first: () => ({evaluate: async () => false})}),
      evaluate: async () => 'button "B"',
    };
    await expect(settle(page, cell)).rejects.toThrow(
      'expected focus on button "A", but focus is on button "B"',
    );
    expect(calls).toEqual([['wait', 300]]);
    await settle(page, {key: 'plain'});
  });

  it('the capture settles, then checks, then takes the still', () => {
    const source = fs.readFileSync(
      path.join(root, '.github/scripts/chrome-macos-stills.mjs'),
      'utf8',
    );
    const steps = source.indexOf(
      'if (cell.steps) await runSteps(page, cell, {side});',
    );
    const settled = source.indexOf('await settle(page, cell, {side});');
    const shot = source.indexOf('await page.screenshot({path:');
    expect(steps).toBeGreaterThan(-1);
    expect(settled).toBeGreaterThan(steps);
    expect(shot).toBeGreaterThan(settled);
  });

  it('in a real browser, focus that moves while the page settles fails the cell', async ctx => {
    const browser = await realBrowser(ctx, 'settle focus test');
    try {
      const page = await browser.newPage();
      await page.setContent(
        '<button id="a">A</button><button id="b">B</button>',
      );
      await runSteps(page, cell);
      // Move focus inside the settle wait, so a slow runSteps cannot lose focus first.
      const waitForTimeout = page.waitForTimeout.bind(page);
      page.waitForTimeout = async ms => {
        await waitForTimeout(ms);
        await page.evaluate(() => document.getElementById('b').focus());
      };
      await expect(settle(page, cell)).rejects.toThrow(
        'expected focus on button "A", but focus is on button "B"',
      );
    } finally {
      await browser.close();
    }
  });
});

describe('a held press, and focus checked per side', () => {
  const base = {story: 'core-clickablecard--default', viewport: '1280x800'};
  const parse = cells => parseCells(JSON.stringify(cells));
  const held = {
    ...base,
    state: 'pressed',
    steps: [{pointerDown: {role: 'button', name: 'Open'}}],
    expectFocus: {role: 'button', name: 'Open'},
  };

  it('takes a pointerDown step and a {body: true} focus target', () => {
    const [cell] = parse([held]);
    expect(cell.steps).toEqual([
      {
        kind: 'pointerDown',
        target: {role: 'button', name: 'Open'},
        modifiers: [],
      },
    ]);
    const [lost] = parse([
      {
        ...held,
        state: 'lost',
        expectFocus: {role: 'button', name: 'Open'},
        baseExpectFocus: {body: true},
      },
    ]);
    expect(lost.baseExpectFocus).toEqual({body: true});
    expect(lost.key).toBe('core-clickablecard--default__1280x800__lost');
    const [none] = parse([
      {...held, state: 'blurred', expectFocus: {body: true}},
    ]);
    expect(none.expectFocus).toEqual({body: true});
  });

  it.each([
    [
      'pointerDown with modifiers',
      {...held, steps: [{pointerDown: {testId: 'x'}, modifiers: ['Shift']}]},
      'unknown field: modifiers',
    ],
    [
      'a body target in a step',
      {...held, steps: [{click: {body: true}}]},
      'only a focus check target',
    ],
    ['body: false', {...held, expectFocus: {body: false}}, 'body must be true'],
    [
      'body with another field',
      {...held, expectFocus: {body: true, role: 'button'}},
      'target must be',
    ],
    [
      'baseExpectFocus without steps',
      {...base, baseExpectFocus: {body: true}},
      'baseExpectFocus only goes with steps',
    ],
    [
      'a bad baseExpectFocus target',
      {...held, baseExpectFocus: {selector: '#x'}},
      'baseExpectFocus: target must be',
    ],
  ])('refuses %s', (_name, cell, message) => {
    expect(() => parse([cell])).toThrow(message);
  });

  it('checks baseExpectFocus on the base side only', () => {
    const [cell] = parse([
      {...held, state: 'lost', baseExpectFocus: {body: true}},
    ]);
    expect(focusTarget(cell, 'head')).toEqual({role: 'button', name: 'Open'});
    expect(focusTarget(cell, 'base')).toEqual({body: true});
    const [plain] = parse([held]);
    expect(focusTarget(plain, 'base')).toEqual({role: 'button', name: 'Open'});
  });

  it('hovers the target (scroll and hit check), presses, and does not release', async () => {
    const calls = [];
    const page = {
      getByRole: () => ({
        first: () => ({
          hover: async opts => calls.push(['hover', opts.timeout]),
          evaluate: async () => true,
        }),
      }),
      mouse: {
        down: async () => calls.push(['down']),
        up: async () => calls.push(['up']),
      },
      evaluate: async () => 'button "Open"',
    };
    await runSteps(page, parse([held])[0]);
    expect(calls).toEqual([['hover', 5000], ['down']]);
  });

  it('refuses any step after pointerDown', () => {
    expect(() =>
      parse([
        {
          ...held,
          steps: [
            {pointerDown: {role: 'button', name: 'Open'}},
            {click: {role: 'button', name: 'Open'}},
          ],
        },
      ]),
    ).toThrow('step 2: no step may follow pointerDown');
    expect(() =>
      parse([
        {
          ...held,
          steps: [
            {pointerDown: {role: 'button', name: 'Open'}},
            {press: 'Tab'},
          ],
        },
      ]),
    ).toThrow('no step may follow pointerDown');
    expect(
      parse([
        {
          ...held,
          steps: [
            {focus: {role: 'button', name: 'Open'}},
            {pointerDown: {role: 'button', name: 'Open'}},
          ],
        },
      ])[0].steps,
    ).toHaveLength(2);
  });

  it('the capture passes its side on and releases a held press in teardown', () => {
    const source = fs.readFileSync(
      path.join(root, '.github/scripts/chrome-macos-stills.mjs'),
      'utf8',
    );
    expect(source).toContain('await runSteps(page, cell, {side});');
    expect(source).toContain('await settle(page, cell, {side});');
    expect(source).toMatch(
      /kind === 'pointerDown'\)\)\s*await page\.mouse\.up\(\)/,
    );
    expect(step(stills, 'Capture the head').run).toContain('--side head');
    expect(step(stills, 'Capture the base').run).toContain('--side base');
  });

  it('in a real browser, pointerDown holds :active paint until the press is released', async ctx => {
    const browser = await realBrowser(ctx, 'held press / focus side test');
    try {
      const page = await browser.newPage({viewport: {width: 400, height: 200}});
      await page.setContent(
        '<style>button{background:rgb(0,0,255)} button:active{background:rgb(255,0,0)}</style><button>Open</button>',
      );
      await runSteps(page, parse([held])[0]);
      // The paint is what the still shows; a script's matches(':active') does not report a held real press here.
      const paint = () =>
        page.evaluate(
          () =>
            getComputedStyle(document.querySelector('button')).backgroundColor,
        );
      expect(await paint()).toBe('rgb(255, 0, 0)');
      await page.mouse.up();
      expect(await paint()).toBe('rgb(0, 0, 255)');
    } finally {
      await browser.close();
    }
  });

  it('in a real browser, pointerDown scrolls a target below the viewport into view and presses it', async ctx => {
    const browser = await realBrowser(ctx, 'held press / focus side test');
    try {
      const page = await browser.newPage({viewport: {width: 400, height: 200}});
      await page.setContent(
        '<style>button{background:rgb(0,0,255)} button:active{background:rgb(255,0,0)}</style><div style="height:1500px"></div><button>Open</button>',
      );
      await runSteps(page, parse([held])[0]);
      expect(
        await page.evaluate(
          () =>
            getComputedStyle(document.querySelector('button')).backgroundColor,
        ),
      ).toBe('rgb(255, 0, 0)');
      await page.mouse.up();
    } finally {
      await browser.close();
    }
  });

  it('in a real browser, pointerDown on a target under an overlay fails the step instead of capturing it unpressed', async ctx => {
    const browser = await realBrowser(ctx, 'held press / focus side test');
    try {
      const page = await browser.newPage({viewport: {width: 400, height: 200}});
      await page.setContent(
        '<button>Open</button><div style="position:fixed;inset:0;background:rgba(0,0,0,0.01)"></div>',
      );
      await expect(
        runSteps(page, parse([held])[0], {timeout: 1000}),
      ).rejects.toThrow('step 1 (pointerDown button "Open") failed');
    } finally {
      await browser.close();
    }
  });

  it('in a real browser, a base cell expecting the page body passes while a head cell expecting it fails on a ring', async ctx => {
    const browser = await realBrowser(ctx, 'held press / focus side test');
    try {
      const page = await browser.newPage();
      // Escape blurs the opener, as on a base where focus falls to the page body.
      await page.setContent(
        '<button>Open</button><script>document.addEventListener("keydown", e => { if (e.key === "Escape") document.activeElement.blur(); });</script>',
      );
      const [cell] = parse([
        {
          ...base,
          state: 'lost',
          steps: [{focus: {role: 'button', name: 'Open'}}, {press: 'Escape'}],
          expectFocus: {role: 'button', name: 'Open'},
          baseExpectFocus: {body: true},
        },
      ]);
      await runSteps(page, cell, {side: 'base'});
      await expect(runSteps(page, cell, {side: 'head'})).rejects.toThrow(
        'expected focus on button "Open", but focus is on the page body',
      );
      // A head cell that expects the page body fails while the opener still has focus (its ring is present).
      const [bodyHead] = parse([
        {
          ...base,
          state: 'blurred',
          steps: [{focus: {role: 'button', name: 'Open'}}],
          expectFocus: {body: true},
        },
      ]);
      await expect(runSteps(page, bodyHead, {side: 'head'})).rejects.toThrow(
        'expected focus on the page body (nothing focused), but focus is on button "Open"',
      );
    } finally {
      await browser.close();
    }
  });
});

describe('the stills dedupe', () => {
  const base = {
    pr: '14357',
    headSha: 'a'.repeat(40),
    baseSha: '',
    cells: '[{"story":"core-button--primary","viewport":"1280x800"}]',
    publish: 'true',
    workflowBlob: 'b'.repeat(40),
    scriptBlob: 'c'.repeat(40),
  };

  it('keys the same dispatch the same, so a repeat that does not publish, of a kept complete run dispatched from main in the last 6 days that recorded its key, at the current head, reuses it', () => {
    expect(stillsKey(base)).toBe(stillsKey({...base}));
    expect(
      stillsKey({
        ...base,
        cells:
          '[ { "story": "core-button--primary", "viewport": "1280x800" } ]',
      }),
    ).toBe(stillsKey(base));
    // Key order does not change the key either.
    expect(
      stillsKey({
        ...base,
        cells: '[{"viewport":"1280x800","story":"core-button--primary"}]',
      }),
    ).toBe(stillsKey(base));
    expect(stillsKey(base)).toMatch(/^[0-9a-f]{64}$/);
  });

  it('keys any change to the inputs, the workflow or the capture script differently', () => {
    for (const change of [
      {cells: '[{"story":"core-button--secondary","viewport":"1280x800"}]'},
      {headSha: 'd'.repeat(40)},
      {baseSha: 'e'.repeat(40)},
      {pr: '14359'},
      {publish: 'false'},
      {workflowBlob: 'f'.repeat(40)},
      {scriptBlob: '0'.repeat(40)},
    ]) {
      expect(stillsKey({...base, ...change})).not.toBe(stillsKey(base));
    }
  });

  it('runs the macOS job for a dispatch that does not publish unless a kept run of this workflow from main, dispatched in the last 6 days for this pull request, head, base and publish choice, at the current head, has the key (which record uploads only after a complete run, and the code such a run executes, its head and its base, could also upload), and fails open', () => {
    const {dedupe, stills, record} = workflow.jobs;
    expect(dedupe['runs-on']).toBe('ubuntu-slim');
    expect(dedupe.steps.every(step => step['continue-on-error'] === true)).toBe(
      true,
    );
    expect(stills.needs).toBe('dedupe');
    expect(stills.if).toContain("needs.dedupe.outputs.reuse == ''");
    expect(stills.if).toContain('!cancelled()');
    expect(record.needs).toEqual(['dedupe', 'stills', 'publish']);
    expect(record.if).toContain("needs.stills.result == 'success'");
    expect(record.if).toContain("needs.stills.outputs.base_ok == 'true'");
    expect(stills.outputs.base_ok).toContain(
      "steps.base-capture.outcome == 'success'",
    );
    const find = dedupe.steps.find(step => step.id === 'find').with.script;
    // Only main's own runs count, and a moved head reuses nothing.
    expect(find).toContain('mainArtifacts');
    expect(find).not.toContain('listArtifactsForRepo');
    expect(find).toContain('pull.head.sha !== process.env.HEAD_SHA');
    // publish checks the stills job's result itself: with an implicit success()
    // a dedupe job that failed as a whole would skip publish after a capture.
    expect(publish.if).toContain("needs.stills.result == 'success'");
    expect(publish.if).toContain('!cancelled()');
    // A publishing run records no key: dedupe never looks one up.
    expect(record.if).toContain('!inputs.publish }}');
    expect(record.if).not.toContain('needs.publish.result');
  });

  it('reuses a run only within 6 days of its dispatch and while it keeps the stills, and gives the key a shorter retention than the stills', () => {
    const upload = (job, name) =>
      workflow.jobs[job].steps.find(step => step.name === name).with;
    const stillsDays = upload('stills', 'Upload the stills')['retention-days'];
    const keyUpload = upload('record', 'Upload the key');
    expect(keyUpload.name).toBe(
      'chrome-macos-stills-key-${{ needs.dedupe.outputs.key }}',
    );
    expect(keyUpload['retention-days']).toBeLessThan(stillsDays);
    const find = workflow.jobs.dedupe.steps.find(step => step.id === 'find')
      .with.script;
    expect(find).toContain('listWorkflowRunArtifacts');
    expect(find).toContain('!artifact.expired');
    // Only a run whose title names these inputs counts, so another pull request's run cannot plant a key.
    expect(workflow['run-name']).toBe(
      "Chrome macOS stills #${{ inputs.pr }} at ${{ inputs.head_sha }} base ${{ inputs.base_sha || '-' }} publish ${{ inputs.publish }}",
    );
    expect(find).toContain('getWorkflowRun');
    expect(find).toContain('run.display_title !== title');
    // A dispatch that publishes never reuses: a reuse would skip publish and
    // leave another dispatch's stills in the pull request body.
    expect(
      find.indexOf("if (process.env.PUBLISH === 'true') return;"),
    ).toBeGreaterThan(-1);
    expect(
      find.indexOf("if (process.env.PUBLISH === 'true') return;"),
    ).toBeLessThan(find.indexOf('mainArtifacts('));
    // A run dispatched more than six days ago is not reused, even if a late re-run uploaded its key.
    expect(find).toContain(
      'Date.now() - Date.parse(run.created_at) > 6 * 24 * 60 * 60_000',
    );
    expect(find).toContain(
      "const title = `Chrome macOS stills #${process.env.PR} at ${process.env.HEAD_SHA} base ${process.env.BASE_SHA || '-'} publish ${process.env.PUBLISH}`;",
    );
  });
});

describe('a coarse-pointer cell', () => {
  const one = extra =>
    parseCells(
      JSON.stringify([
        {story: 'core-wheel--minutes', viewport: '420x520', ...extra},
      ]),
    )[0];

  it('captures as under a finger, with its own key, and leaves a fine cell unchanged', () => {
    const coarse = one({pointer: 'coarse', mode: 'dark'});
    expect(coarse.pointer).toBe('coarse');
    expect(coarse.key).toBe('core-wheel--minutes__420x520__dark__coarse');
    expect(one({pointer: 'fine', mode: 'dark'}).key).toBe(
      'core-wheel--minutes__420x520__dark',
    );
    expect(one({mode: 'dark'}).pointer).toBeUndefined();
  });

  it('refuses any other pointer, and a state named like one', () => {
    expect(() => one({pointer: 'pen'})).toThrow(
      'pointer must be one of fine, coarse',
    );
    expect(() =>
      one({
        state: 'coarse',
        steps: [{press: 'Tab'}],
        expectFocus: {body: true},
      }),
    ).toThrow('names a theme, mode or direction');
  });

  it('keeps motion only when a cell asks, with its own key', () => {
    expect(one({motion: 'full'}).key).toBe(
      'core-wheel--minutes__420x520__full',
    );
    expect(one({motion: 'reduce'}).key).toBe('core-wheel--minutes__420x520');
    expect(() => one({motion: 'slow'})).toThrow(
      'motion must be one of reduce, full',
    );
    const source = fs.readFileSync(
      path.join(root, '.github/scripts/chrome-macos-stills.mjs'),
      'utf8',
    );
    expect(source).toContain(
      "reducedMotion: cell.motion === 'full' ? 'no-preference' : 'reduce'",
    );
  });

  it('refuses mouse steps on a coarse cell, and keeps state names that reach no key', () => {
    expect(() =>
      one({
        pointer: 'coarse',
        state: 'pressed',
        steps: [{click: {role: 'button', name: 'Go'}}],
        expectFocus: {body: true},
      }),
    ).toThrow(
      "a coarse cell's steps may only press keys or focus; click uses the mouse",
    );
    expect(
      one({
        pointer: 'coarse',
        state: 'tabbed',
        steps: [{press: 'Tab'}],
        expectFocus: {body: true},
      }).key,
    ).toBe('core-wheel--minutes__420x520__coarse__tabbed');
    for (const state of ['fine', 'reduce']) {
      expect(
        one({
          state,
          steps: [{press: 'Tab'}],
          expectFocus: {body: true},
        }).state,
      ).toBe(state);
    }
  });

  it('opens the page with touch input and fails a coarse still the page saw as fine', () => {
    const source = fs.readFileSync(
      path.join(root, '.github/scripts/chrome-macos-stills.mjs'),
      'utf8',
    );
    expect(source).toContain('hasTouch: coarse');
    expect(source).toContain('isMobile: coarse');
    expect(source).toContain("matchMedia('(pointer: coarse)')");
    expect(source).toContain("'the page did not report (pointer: coarse)'");
    // The check comes before the image is written.
    expect(
      source.indexOf("'the page did not report (pointer: coarse)'"),
    ).toBeLessThan(
      source.indexOf(
        'await page.screenshot({path: path.join(out, `${cell.key}.png`)})',
      ),
    );
  });
});
