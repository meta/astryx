// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file storybook.ts
 * @input Uses node:http, node:fs, node:path
 * @output `serveStorybook` — a read-only static server over a built Storybook,
 *   for the Chromium lane to drive stories from — `serveStatic`, the same
 *   server over any built site (the Sandbox, for the perf scenes), and
 *   `remountStory`, which renders the loaded story fresh without a page load
 *   (one full load when the page navigates during the remount).
 * @position Binding infrastructure for the Playwright specs. Not part of the
 *   contract: it decides nothing about accessibility, it just puts checked-in
 *   stories in front of a real browser.
 *
 * Stories are the reproduction path on purpose. `docs/specs/AST-009/spec.md`
 * FR30 asks that a scenario used for verification be checked in rather than
 * living in a one-off page, and every other Chromium check in this repository
 * already reads the same built Storybook.
 *
 * SYNC: The default directory matches the `storybook-<sha>` CI artifact path
 *   used by the accessibility job in .github/workflows/ci.yml.
 */

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import type {Page} from '@playwright/test';
import {test} from './playwright';
import {holdMotionStill} from './harness/chromium';

export const DEFAULT_STORYBOOK_DIR = 'apps/storybook/dist';

const CONTENT_TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

export interface StaticServer {
  /** Origin to fetch from, e.g. `http://127.0.0.1:53312`. */
  readonly origin: string;
  close(): Promise<void>;
}

export async function serveStorybook(
  directory = DEFAULT_STORYBOOK_DIR,
): Promise<StaticServer> {
  return serveStatic(directory, {
    sentinel: 'iframe.html',
    missing: root =>
      `No built Storybook at ${root}. Run \`pnpm storybook:build\` first, or point ASTRYX_STORYBOOK_DIR at a build.`,
  });
}

export interface ServeStaticOptions {
  /** A file the build always has; its absence means there is no build. */
  readonly sentinel: string;
  /** The error message when the sentinel is missing. */
  readonly missing: (root: string) => string;
}

/**
 * Serves a built site read-only on a free local port. A directory serves its
 * `index.html`, so trailing-slash routes resolve as a static host serves them.
 */
export async function serveStatic(
  directory: string,
  {sentinel, missing}: ServeStaticOptions,
): Promise<StaticServer> {
  const root = path.resolve(directory);
  if (!fs.existsSync(path.join(root, sentinel))) {
    throw new Error(missing(root));
  }

  const server = http.createServer((request, response) => {
    const requested = (request.url ?? '/').split('?')[0] ?? '/';
    let resolved = path.resolve(
      root,
      `.${requested === '/' ? '/index.html' : requested}`,
    );
    // Never serve outside the build, whatever the URL asks for.
    // The separator matters: a bare prefix test would also admit a sibling
    // directory whose name merely starts with the root's.
    const inside = resolved === root || resolved.startsWith(root + path.sep);
    if (
      inside &&
      fs.existsSync(resolved) &&
      fs.statSync(resolved).isDirectory()
    ) {
      resolved = path.join(resolved, 'index.html');
    }
    if (!inside || !fs.existsSync(resolved)) {
      response.writeHead(404).end('not found');
      return;
    }
    response.writeHead(200, {
      'content-type':
        CONTENT_TYPES[path.extname(resolved)] ?? 'application/octet-stream',
    });
    fs.createReadStream(resolved).pipe(response);
  });

  await new Promise<void>(resolve => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  if (address == null || typeof address === 'string') {
    throw new Error('the static server did not report a port');
  }

  return {
    origin: `http://127.0.0.1:${address.port}`,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close(error => (error == null ? resolve() : reject(error)));
      }),
  };
}

/**
 * Renders the story the page has loaded again, from a fresh mount: Storybook
 * unmounts it and mounts it anew in the same document, which costs a fraction
 * of a page load. Focus and the scroll position start over too. The document
 * itself stays, so a spec calls this only between checks that leave nothing
 * outside the story's own tree.
 *
 * When the document is replaced while the remount runs, the remount cannot
 * finish in it. If the page loads the same story again, the story gets one
 * full load at that URL, with motion held still, which is the state a spec's
 * first load sets up, and a warning names the test. This happens at most once
 * a page (a test's page): a second time, or a page that went to another URL,
 * fails as before, so a component that navigates the page is still caught.
 */
export async function remountStory(page: Page, storyId: string): Promise<void> {
  await page.waitForLoadState('load');
  const url = page.url();
  try {
    await remountInDocument(page, storyId);
  } catch (error) {
    if (
      !/Execution context was destroyed/.test(String(error)) ||
      recovered.has(page)
    ) {
      throw error;
    }
    // Runs in the new document only, so the URL read next is the one it has.
    await page.waitForFunction(() => document.readyState === 'complete');
    if (!sameStory(page.url(), url)) {
      throw error;
    }
    recovered.add(page);
    console.warn(
      `remountStory: the page loaded again during the remount of ${storyId} in "${testTitle()}"; loading the story once more (once a test)`,
    );
    await page.goto(url, {waitUntil: 'load'});
    await holdMotionStill(page);
  }
}

/** Pages that already had their one recovery load. */
const recovered = new WeakSet<Page>();

/** The same story page: path and the story, view mode and globals it names. */
function sameStory(a: string, b: string): boolean {
  const [x, y] = [new URL(a), new URL(b)];
  return (
    x.origin === y.origin &&
    x.pathname === y.pathname &&
    ['id', 'viewMode', 'globals'].every(
      key => x.searchParams.get(key) === y.searchParams.get(key),
    )
  );
}

function testTitle(): string {
  try {
    return test.info().titlePath.join(' › ');
  } catch {
    return 'outside a test';
  }
}

async function remountInDocument(page: Page, storyId: string): Promise<void> {
  await page.evaluate(async id => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    window.scrollTo(0, 0);
    const channel = (
      window as unknown as {
        __STORYBOOK_ADDONS_CHANNEL__: {
          once(event: string, listener: () => void): void;
          emit(event: string, payload: unknown): void;
        };
      }
    ).__STORYBOOK_ADDONS_CHANNEL__;
    await new Promise<void>(resolve => {
      channel.once('storyRendered', () => resolve());
      channel.emit('forceRemount', {storyId: id});
    });
  }, storyId);
}
