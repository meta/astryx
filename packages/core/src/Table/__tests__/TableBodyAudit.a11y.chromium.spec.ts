// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y audit TableBody

/**
 * @file TableBodyAudit.a11y.chromium.spec.ts
 * @input The exact-head Core/Table children-mode story in a built Storybook
 * @output A screenshot and a fail-closed sensor receipt for the TableBody
 *   whole-component audit: the role Chromium's accessibility tree gives each
 *   body section, and an axe pass
 * @position Component-owned browser evidence for the TableBody audit; CI runs
 *   it only for a TableBody audit pull request
 */
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {holdMotionStill} from '@astryxdesign/a11y-spec/chromium';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';
import {resetAuditEvidence} from '@astryxdesign/a11y-spec/evidence';

const EVIDENCE = path.resolve('test-results/table-body-audit-evidence');
const STORY = 'core-table--children-mode';
const BODY = '#storybook-root table > tbody';
const VIEWPORT = {width: 1180, height: 900};

test.describe.configure({retries: 0});

let OUTPUT = EVIDENCE;
let server: StaticServer;
let checkoutSha: string;
let storybookSha: string;

interface StorybookPreviewWindow extends Window {
  __STORYBOOK_PREVIEW__?: {currentRender?: {phase?: string}};
}

async function settle(page: Page) {
  await holdMotionStill(page);
  await page.evaluate(async () => document.fonts.ready);
  await page.evaluate(
    async () =>
      new Promise<void>(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}

/**
 * The role Chromium's accessibility tree gives each body section, read for the
 * `tbody` DOM node itself, and how many of its exposed children are rows.
 */
async function readBodyRoles(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  try {
    const {root} = (await cdp.send('DOM.getDocument', {depth: -1})) as {
      root: {nodeId: number};
    };
    const {nodeIds} = await cdp.send('DOM.querySelectorAll', {
      nodeId: root.nodeId,
      selector: BODY,
    });
    const bodies = [];
    for (const nodeId of nodeIds) {
      const {nodes} = (await cdp.send('Accessibility.getPartialAXTree', {
        nodeId,
        fetchRelatives: false,
      })) as {
        nodes: {nodeId: string; ignored: boolean; role?: {value?: string}}[];
      };
      const self = nodes[0];
      // With its relatives, the tree also returns the section's children.
      const {nodes: relatives} = (await cdp.send(
        'Accessibility.getPartialAXTree',
        {nodeId, fetchRelatives: true},
      )) as {
        nodes: {
          ignored: boolean;
          role?: {value?: string};
          parentId?: string;
        }[];
      };
      bodies.push({
        role: self?.role?.value ?? null,
        ignored: self?.ignored ?? null,
        rows: relatives.filter(
          node =>
            self != null &&
            node.parentId === self.nodeId &&
            !node.ignored &&
            node.role?.value === 'row',
        ).length,
      });
    }
    return bodies;
  } finally {
    await cdp.detach();
  }
}

test.beforeAll(async () => {
  OUTPUT = resetAuditEvidence(EVIDENCE, test.info());
  checkoutSha = execFileSync('git', ['rev-parse', 'HEAD'], {
    encoding: 'utf8',
  }).trim();
  const expected = process.env.ASTRYX_HEAD_SHA;
  if (expected && expected !== checkoutSha) {
    throw new Error(
      `checkout ${checkoutSha} does not match expected head ${expected}`,
    );
  }
  server = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
  const response = await fetch(`${server.origin}/astryx-build-sha.txt`);
  if (!response.ok) {
    throw new Error(`Storybook build has no SHA stamp (${response.status})`);
  }
  storybookSha = (await response.text()).trim();
  if (storybookSha !== checkoutSha) {
    throw new Error(
      `Storybook ${storybookSha} does not match checkout ${checkoutSha}`,
    );
  }
});

test.afterAll(async () => {
  await server?.close();
});

test('table body', async ({browser}) => {
  test.setTimeout(120_000);
  const context = await browser.newContext({
    deviceScaleFactor: 2,
    viewport: VIEWPORT,
  });
  const failures: string[] = [];
  const check = (condition: boolean, message: string) => {
    if (!condition) {
      failures.push(message);
    }
  };
  const pageErrors: string[] = [];
  let bodies: Awaited<ReturnType<typeof readBodyRoles>> = [];
  let violations: string[] = [];
  let frame: {file: string; sha256: string} | null = null;
  try {
    const page = await context.newPage();
    page.on('pageerror', error => pageErrors.push(String(error)));
    await page.emulateMedia({colorScheme: 'light', reducedMotion: 'reduce'});
    await page.goto(
      `${server.origin}/iframe.html?id=${STORY}&viewMode=story&globals=colorMode:light;astryxTheme:neutral`,
      {waitUntil: 'load'},
    );
    await page.locator(BODY).first().waitFor({timeout: 15_000});
    await page.waitForFunction(
      () =>
        (window as StorybookPreviewWindow).__STORYBOOK_PREVIEW__?.currentRender
          ?.phase === 'finished',
    );
    await page.mouse.move(0, 0);
    await settle(page);
    bodies = await readBodyRoles(page);
    check(bodies.length === 1, `body sections ${bodies.length}`);
    for (const body of bodies) {
      check(
        body.role === 'rowgroup' && body.ignored === false,
        `body section in the accessibility tree ${JSON.stringify(body)}`,
      );
      check(body.rows > 0, `body section exposes ${body.rows} rows`);
    }
    const results = await new AxeBuilder({page})
      .include('body')
      .exclude('#storybook-docs')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    violations = results.violations.flatMap(violation =>
      violation.nodes.map(node => `${violation.id} ${node.target.join(' ')}`),
    );
    check(violations.length === 0, `axe: ${violations.join(' | ')}`);
    check(results.passes.length > 0, 'axe checked nothing');
    const screenshot = await page.screenshot({animations: 'disabled'});
    const file = 'children__light__rest.png';
    fs.writeFileSync(path.join(OUTPUT, file), screenshot);
    frame = {
      file,
      sha256: createHash('sha256').update(screenshot).digest('hex'),
    };
  } catch (error) {
    check(false, `run threw: ${String(error)}`);
  } finally {
    await context.close();
  }
  check(pageErrors.length === 0, `page errors: ${pageErrors.join(' | ')}`);
  fs.writeFileSync(
    path.join(OUTPUT, 'children__light.json'),
    `${JSON.stringify(
      {
        component: 'TableBody',
        build: storybookSha,
        checkout: checkoutSha,
        story: STORY,
        viewport: VIEWPORT,
        bodies,
        violations,
        pageErrors,
        frame,
        passed: failures.length === 0,
        failures,
      },
      null,
      2,
    )}\n`,
  );
  expect(failures).toEqual([]);
});
