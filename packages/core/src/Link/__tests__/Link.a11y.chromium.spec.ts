// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(internal/a11y-spec/src/patterns/link\.|packages/core/src/Link/|apps/storybook/stories/LinkA11y)

/**
 * Real-browser and accessibility-tree binding evidence for Link.
 *
 * A link's activation leaves no trace on the link, so the binding counts every
 * navigation the story requests: native navigations through the browser's
 * Navigation API (cancelled, so the story stays mounted), router navigations
 * the story's router component records, and new tabs the page opens.
 */

import {
  expect,
  test,
  type CDPSession,
  type Page,
} from '@astryxdesign/a11y-spec/playwright';
import {
  LINK_PATTERN,
  blockingResults,
  checkAccessibilitySpec,
  formatFailures,
  neverExercised,
  summarize,
  type BindingResult,
} from '@astryxdesign/a11y-spec';
import {
  createChromiumHarness,
  holdMotionStill,
} from '@astryxdesign/a11y-spec/chromium';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';
import {LINK_A11Y_STATES, type LinkA11yRow} from './Link.a11y.states';

const SUBJECT_SELECTOR = '[data-a11y-link]';
let storybook: StaticServer;

interface NavigationWindow extends Window {
  __a11yLinkNavigations?: number;
}

test.beforeAll(async () => {
  storybook = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
});

test.afterAll(async () => storybook?.close());

function storyUrl(id: string): string {
  return `${storybook.origin}/iframe.html?id=${id}&viewMode=story`;
}

async function countNavigations(
  page: Page,
  cdp: CDPSession,
): Promise<() => Promise<number>> {
  // The page reports each new tab as it opens one (`Page.windowOpen`), on
  // this DevTools session. The tab's own page reaches the test later, once it
  // starts, which can be seconds on a loaded runner: it is only closed.
  let newTabs = 0;
  await cdp.send('Page.enable');
  cdp.on('Page.windowOpen', () => {
    newTabs += 1;
  });
  page.context().on('page', opened => {
    void opened.close();
  });
  await page.evaluate(() => {
    const target = window as NavigationWindow & {navigation: EventTarget};
    target.__a11yLinkNavigations = 0;
    target.navigation.addEventListener('navigate', event => {
      target.__a11yLinkNavigations = (target.__a11yLinkNavigations ?? 0) + 1;
      if (event.cancelable) {
        event.preventDefault();
      }
    });
  });
  return async () => {
    // Read on the same session as the tab reports. The session delivers each
    // report before this reading's answer, so the count holds every tab that
    // an earlier click or key opened.
    const {result} = (await cdp.send('Runtime.evaluate', {
      expression: 'window.__a11yLinkNavigations ?? 0',
      returnByValue: true,
    })) as {result: {value?: number}};
    return (result.value ?? 0) + newTabs;
  };
}

async function runState(
  page: Page,
  cdp: CDPSession,
  state: LinkA11yRow,
): Promise<BindingResult> {
  let navigations: () => Promise<number> = async () => {
    throw new Error('the Link story was not mounted');
  };
  return checkAccessibilitySpec({
    spec: LINK_PATTERN,
    binding: 'Link',
    state: state.id,
    facts: state.facts,
    mount: async () => {
      await page.goto(storyUrl(state.storyId), {waitUntil: 'load'});
      await holdMotionStill(page);
      const subject = page.locator(SUBJECT_SELECTOR);
      await subject.waitFor({state: 'visible'});
      await expect(subject).toHaveCount(1);
      navigations = await countNavigations(page, cdp);
      return createChromiumHarness({page, cdp, subject});
    },
    activations: async () => navigations(),
  });
}

// Checking coverage runs every state again, which on a loaded runner nears
// the per-test timeout as one test. It runs as one serial part per state,
// sharing their results, then one check over all of them.
test.describe('every Link expectation is exercised by at least one Link state', () => {
  test.describe.configure({mode: 'serial'});
  const results: BindingResult[] = [];

  for (const state of LINK_A11Y_STATES) {
    test(`runs ${state.id}`, async ({page}) => {
      const cdp = await page.context().newCDPSession(page);
      results.push(await runState(page, cdp, state));
    });
  }

  test('no expectation is left unexercised', () => {
    // Every part ran in this worker; this test alone proves nothing.
    expect(results.map(result => result.state).sort()).toEqual(
      LINK_A11Y_STATES.map(state => state.id).sort(),
    );
    expect(neverExercised(results)).toEqual([]);
  });
});

for (const state of LINK_A11Y_STATES) {
  test(`Link [${state.id}] — ${state.summary}`, async ({page}) => {
    const cdp = await page.context().newCDPSession(page);
    const result = await runState(page, cdp, state);
    const report = summarize(LINK_PATTERN, [result]);
    expect(formatFailures(blockingResults([result]))).toBe('');
    expect(
      result.results
        .filter(row => row.status === 'fail')
        .map(row => `${row.expectation}: ${row.detail ?? ''}`),
    ).toEqual([]);
    expect(report.unrunLayers).toEqual([]);
    expect(report.counts.unexpectedPass).toBe(0);
  });
}

test('a focused native Link keeps focus when disabled and when enabled again', async ({
  page,
}) => {
  const storyId = 'core-link--default';
  await page.goto(storyUrl(storyId));
  const link = page.getByRole('link', {name: 'Documentation'});
  await expect(link).toHaveAttribute('href', '/docs');
  await holdMotionStill(page);
  await page.keyboard.press('Tab');
  await expect(link).toBeFocused();

  await setDisabled(page, storyId, true);

  await expect(link).toHaveAttribute('aria-disabled', 'true');
  await expect(link).toBeFocused();
  await expect(link).toMatchAriaSnapshot('- link "Documentation" [disabled]');
  await expect(link).not.toHaveCSS('outline-style', 'none');
  await expect(link).not.toHaveCSS('outline-width', '0px');
  const navigations = await countNavigations(
    page,
    await page.context().newCDPSession(page),
  );
  await page.keyboard.press('Enter');
  await page.keyboard.press('Space');
  await link.dispatchEvent('click');
  expect(await navigations()).toBe(0);
  await page.keyboard.press('Tab');
  await expect(link).not.toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(link).toBeFocused();

  await setDisabled(page, storyId, false);
  await expect(link).toHaveAttribute('href', '/docs');
  await expect(link).toBeFocused();
});

async function setDisabled(page: Page, storyId: string, isDisabled: boolean) {
  await page.evaluate(
    ([id, disabled]) => {
      const channel = (
        window as unknown as {
          __STORYBOOK_ADDONS_CHANNEL__: {
            emit: (event: string, payload: unknown) => void;
          };
        }
      ).__STORYBOOK_ADDONS_CHANNEL__;
      channel.emit('updateStoryArgs', {
        storyId: id,
        updatedArgs: {isDisabled: disabled},
      });
    },
    [storyId, isDisabled] as const,
  );
}
