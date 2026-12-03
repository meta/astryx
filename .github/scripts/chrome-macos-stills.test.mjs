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
import {describe, expect, it} from 'vitest';
import yaml from 'yaml';
import {
  CELL_KEY,
  launchOptions,
  MAX_CELLS,
  TITLE,
  parseCells,
  renderReport,
  resolveStory,
  storyPath,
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
      'capture --dist "$RUNNER_TEMP/storybook-head"',
    );
    expect(step(stills, 'Capture the base').run).toContain(
      'capture --dist .base/apps/storybook/dist',
    );
    expect(step(stills, 'Check out the base').with.ref).toBe(
      '${{ steps.pr.outputs.base_sha }}',
    );
  });

  it('writes only in the publish job, for a same-repository pull request, from main', () => {
    expect(publish.permissions).toEqual({contents: 'write'});
    expect(publish.if).toBe(
      "inputs.publish && needs.stills.outputs.same_repo == 'true'",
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
