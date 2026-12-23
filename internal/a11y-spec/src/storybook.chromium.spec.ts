// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^internal/a11y-spec/src/storybook

/**
 * @file storybook.chromium.spec.ts
 * @input `remountStory` and `serveStatic`, over a local page with a stand-in
 *   Storybook preview whose first render finishes late
 * @output Browser evidence that a remount waits for the story's render to
 *   finish, so the page is never reloaded under it
 * @position Proof for the remount every component binding uses between checks.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {expect, test} from './playwright';
import {remountStory, serveStatic, type StaticServer} from './storybook';

// Like Storybook, the stand-in reloads the page when `forceRemount` tears down
// a render that is still pending. Its first render stays in the `completing`
// phase for 300 ms after the story is on the page.
const PAGE = `<!doctype html>
<body><div id="story">story</div></body>
<script>
  const id = new URL(location.href).searchParams.get('id');
  const listeners = {};
  const render = {id, phase: 'completing'};
  window.__STORYBOOK_PREVIEW__ = {currentRender: render};
  setTimeout(() => (render.phase = 'finished'), 300);
  window.__STORYBOOK_ADDONS_CHANNEL__ = {
    once(event, listener) { (listeners[event] ??= []).push(listener); },
    emit(event) {
      if (event !== 'forceRemount') return;
      if (render.phase !== 'finished') return location.reload();
      render.phase = 'rendering';
      setTimeout(() => {
        render.phase = 'completing';
        (listeners.storyRendered ?? []).splice(0).forEach(listener => listener());
        setTimeout(() => (render.phase = 'finished'), 50);
      }, 10);
    },
  };
</script>`;

let site: StaticServer;
let root: string;

test.beforeAll(async () => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'remount-'));
  fs.writeFileSync(path.join(root, 'iframe.html'), PAGE);
  site = await serveStatic(root, {
    sentinel: 'iframe.html',
    missing: () => 'no page',
  });
});
test.afterAll(async () => {
  await site?.close();
  fs.rmSync(root, {recursive: true, force: true});
});

test('waits for the story render to finish, so the page is never reloaded under a remount', async ({
  page,
}) => {
  let loads = 0;
  page.on('request', request => {
    if (request.isNavigationRequest()) {
      loads += 1;
    }
  });
  await page.goto(
    `${site.origin}/iframe.html?id=a11y-test--story&viewMode=story`,
    {waitUntil: 'load'},
  );
  await expect(page.locator('#story')).toBeAttached();
  // The first remount comes while the first render is still completing; the
  // second comes right after a remount, while that render completes.
  await remountStory(page, 'a11y-test--story');
  await remountStory(page, 'a11y-test--story');
  expect(loads).toBe(1);
});
