// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/core/src/Spinner/|apps/storybook/stories/Spinner\.stories)

/**
 * @file SpinnerLabelReading.a11y.chromium.spec.ts
 * @input Storybook story core-spinner--with-label
 * @output Chromium's own accessibility tree reads a labelled Spinner as one
 *   named progressbar: a string label names it once, and its visible copy is
 *   not exposed again as text, while a rich label renders as supplied
 * @position Real-browser check: jsdom computes the name but has no
 *   accessibility tree, so it cannot show which text a screen reader reads
 */

import {expect, test} from '@astryxdesign/a11y-spec/playwright';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

let storybook: StaticServer;

test.beforeAll(async () => {
  storybook = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
});

test.afterAll(async () => {
  await storybook?.close();
});

type AXNode = {
  nodeId: string;
  ignored?: boolean;
  role?: {value?: string};
  name?: {value?: string};
  childIds?: string[];
  backendDOMNodeId?: number;
};

test('a labelled Spinner reads as one named progressbar, its label text once', async ({
  page,
}) => {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-spinner--with-label&viewMode=story`,
    {waitUntil: 'load'},
  );
  await expect(page.locator('[role="progressbar"]')).toHaveCount(2);
  const cdp = await page.context().newCDPSession(page);
  const {nodes} = (await cdp.send('Accessibility.getFullAXTree')) as {
    nodes: AXNode[];
  };
  // Only the story root's subtree: the page's shared live region also holds
  // the announced names, outside it.
  const {root} = (await cdp.send('DOM.getDocument', {depth: 0})) as {
    root: {nodeId: number};
  };
  const {nodeId} = await cdp.send('DOM.querySelector', {
    nodeId: root.nodeId,
    selector: '#storybook-root',
  });
  const {node} = (await cdp.send('DOM.describeNode', {nodeId})) as {
    node: {backendNodeId: number};
  };
  const byId = new Map(nodes.map(each => [each.nodeId, each]));
  const storyRoot = nodes.find(
    each => each.backendDOMNodeId === node.backendNodeId,
  );
  expect(storyRoot).toBeDefined();
  const subtree: AXNode[] = [];
  const visit = (each: AXNode | undefined) => {
    if (each == null) {
      return;
    }
    subtree.push(each);
    for (const child of each.childIds ?? []) {
      visit(byId.get(child));
    }
  };
  visit(storyRoot);
  const exposed = subtree.filter(each => each.ignored !== true);
  expect(
    exposed
      .filter(each => each.role?.value === 'progressbar')
      .map(each => each.name?.value ?? ''),
  ).toEqual(['Loading...', 'Fetching data']);
  // A string label is the name, and its visible copy is hidden, so no text
  // node reads it again. A rich label renders as supplied.
  const texts = exposed
    .filter(each => each.role?.value === 'StaticText')
    .map(each => each.name?.value ?? '');
  expect(texts).not.toContain('Loading...');
  expect(texts).toEqual(['Fetching data', 'This may take a moment']);
});
