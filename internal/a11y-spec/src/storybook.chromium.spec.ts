// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^internal/a11y-spec/src/storybook

/**
 * @file storybook.chromium.spec.ts
 * @input `remountStory` and `serveStatic`, over a local page with a stand-in
 *   Storybook channel that can reload or leave the page during a remount
 * @output Browser evidence that a remount survives one reload of the same story,
 *   and still fails on a second one or on a page that goes elsewhere
 * @position Proof for the remount every component binding uses between checks.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {expect, test} from './playwright';
import {remountStory, serveStatic, type StaticServer} from './storybook';

// A stand-in for Storybook's preview channel. `forceRemount` renders again and
// answers `storyRendered`, unless the URL's `mode` makes it navigate first.
const PAGE = `<!doctype html>
<body>story</body>
<script>
  const listeners = {};
  window.__STORYBOOK_ADDONS_CHANNEL__ = {
    once(event, listener) { (listeners[event] ??= []).push(listener); },
    emit(event) {
      if (event !== 'forceRemount') return;
      const mode = new URL(location.href).searchParams.get('mode');
      const count = Number(sessionStorage.getItem('remounts') ?? 0) + 1;
      sessionStorage.setItem('remounts', String(count));
      if ((mode === 'reload-once' && count === 1) || mode === 'reload-always') return location.reload();
      if (mode === 'leave') return location.assign('/other.html');
      setTimeout(() => (listeners.storyRendered ?? []).splice(0).forEach(listener => listener()), 10);
    },
  };
</script>`;

let site: StaticServer;
let root: string;
const story = (mode: string) =>
  `${site.origin}/iframe.html?id=a11y-test--story&viewMode=story&globals=direction:ltr&mode=${mode}`;

test.beforeAll(async () => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'remount-'));
  fs.writeFileSync(path.join(root, 'iframe.html'), PAGE);
  fs.writeFileSync(
    path.join(root, 'other.html'),
    '<!doctype html><body>elsewhere</body>',
  );
  site = await serveStatic(root, {
    sentinel: 'iframe.html',
    missing: () => 'no page',
  });
});
test.afterAll(async () => {
  await site?.close();
  fs.rmSync(root, {recursive: true, force: true});
});

test('remounts in the same document when nothing navigates', async ({page}) => {
  let loads = 0;
  page.on('load', () => (loads += 1));
  await page.goto(story('none'), {waitUntil: 'load'});
  await remountStory(page, 'a11y-test--story');
  await remountStory(page, 'a11y-test--story');
  expect(loads).toBe(1);
});

test('loads the same story once more, with motion held still, when the page reloads during a remount', async ({
  page,
}) => {
  const warnings: string[] = [];
  const warn = console.warn;
  console.warn = (...args: unknown[]) => void warnings.push(args.join(' '));
  try {
    await page.goto(story('reload-once'), {waitUntil: 'load'});
    await remountStory(page, 'a11y-test--story');
  } finally {
    console.warn = warn;
  }
  expect(page.url()).toBe(story('reload-once'));
  expect(
    await page.evaluate(
      () => matchMedia('(prefers-reduced-motion: reduce)').matches,
    ),
  ).toBe(true);
  expect(warnings).toEqual([
    expect.stringContaining('loading the story once more'),
  ]);
  // The story works in the new document: a later remount stays in it.
  await remountStory(page, 'a11y-test--story');
});

test('fails on a second reload during a remount in the same test', async ({
  page,
}) => {
  const warn = console.warn;
  console.warn = () => {};
  try {
    await page.goto(story('reload-always'), {waitUntil: 'load'});
    await remountStory(page, 'a11y-test--story');
    await expect(remountStory(page, 'a11y-test--story')).rejects.toThrow(
      /Execution context was destroyed/,
    );
  } finally {
    console.warn = warn;
  }
});

test('never brings back a page that went to another URL during a remount', async ({
  page,
}) => {
  await page.goto(story('leave'), {waitUntil: 'load'});
  // The remount may fail or return as the page leaves; either way the page
  // stays where it went, so the spec's next check of the story fails.
  await remountStory(page, 'a11y-test--story').catch(() => {});
  await page.waitForURL(`${site.origin}/other.html`);
  await expect(page.locator('body')).toHaveText('elsewhere');
});
