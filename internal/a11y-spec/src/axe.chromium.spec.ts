// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^internal/a11y-spec/src/(axe|playwright)

/**
 * @file axe.chromium.spec.ts
 * @input `checkAxe` and `waitForSettledPage` (`./axe`), the shared base test
 *   (`./playwright`) and a local page whose tooltip code loads late and fades
 *   in
 * @output Browser evidence that the wait holds until a layer whose code is
 *   still loading has arrived and finished fading in, and that axe then reads
 *   its final colors
 * @position Proof for the shared axe check that the component audits use.
 */

import http from 'node:http';
import type {AddressInfo} from 'node:net';
import {checkAxe, waitForSettledPage} from './axe';
import {expect, test, type Page} from './playwright';

// Focus loads the tooltip's code, which the server holds back. The tooltip
// then fades in; half-way, its light text on a half-dark box fails contrast.
const PAGE = `<!doctype html>
<html lang="en"><head><title>Late tooltip</title><style>
  [role="tooltip"] { position: fixed; top: 60px; left: 8px; padding: 4px;
    background: #1f1f1f; color: #fafafa; transition: opacity 400ms linear; }
  [role="tooltip"].hidden { opacity: 0; }
</style></head><body><main>
  <button type="button" id="trigger">Save</button>
  <button type="button" id="timed">Later</button>
</main><script>
  document.getElementById('trigger').addEventListener('focus', () => {
    import('/late.js');
  });
  document.getElementById('timed').addEventListener('focus', () => {
    setTimeout(() => window.showTooltip('Later'), 300);
  });
  window.showTooltip = text => {
    const tip = document.createElement('div');
    tip.setAttribute('role', 'tooltip');
    tip.className = 'hidden';
    tip.textContent = text;
    document.body.append(tip);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => tip.classList.remove('hidden')),
    );
  };
</script></body></html>`;

const LATE_MS = 400;

let server: http.Server;
let origin: string;

test.beforeAll(async () => {
  server = http.createServer((request, response) => {
    if (request.url === '/late.js') {
      setTimeout(() => {
        response.setHeader('content-type', 'text/javascript');
        response.end("window.showTooltip('Saves your draft');");
      }, LATE_MS);
      return;
    }
    response.setHeader('content-type', 'text/html');
    response.end(PAGE);
  });
  await new Promise<void>(resolve => {
    server.listen(0, '127.0.0.1', resolve);
  });
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

test.afterAll(async () => {
  await new Promise(resolve => server.close(resolve));
});

async function tooltipOpacity(page: Page) {
  return page.evaluate(() => {
    const tip = document.querySelector('[role="tooltip"]');
    return tip == null ? null : getComputedStyle(tip).opacity;
  });
}

test('the wait holds until a tooltip whose code is loading has faded in', async ({
  page,
}) => {
  await page.goto(origin);
  await page.focus('#trigger');
  await waitForSettledPage(page);
  expect(await tooltipOpacity(page)).toBe('1');
});

test('axe reads the tooltip only after it has faded in', async ({page}) => {
  await page.goto(origin);
  await page.focus('#trigger');
  const failures: string[] = [];
  const axe = await checkAxe(page, (condition, message) => {
    if (!condition) {
      failures.push(message);
    }
  });
  expect(failures).toEqual([]);
  expect(axe.violations).toEqual([]);
  expect(await tooltipOpacity(page)).toBe('1');
});

test('with `open`, the wait holds until a layer that opens without a script load is shown', async ({
  page,
}) => {
  await page.goto(origin);
  await page.focus('#timed');
  await waitForSettledPage(page, {open: '[role="tooltip"]'});
  expect(await tooltipOpacity(page)).toBe('1');
});
