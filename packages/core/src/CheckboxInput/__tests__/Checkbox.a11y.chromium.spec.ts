// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y audit CheckboxList, CheckboxListItem

/**
 * @file Checkbox.a11y.chromium.spec.ts
 * @input Uses the shared checkbox contract, Chromium harness, checked-in
 *   CheckboxA11y stories, state inventory, and exact known failures
 * @output Real-browser and accessibility-tree evidence for every current
 *   checkbox-bearing Astryx component part, including state restored after a
 *   menu's expected pointer dismissal.
 * @position Browser lane required by AST-013; it makes no real-AT claim.
 */

import {
  expect,
  test,
  type CDPSession,
  type Page,
} from '@astryxdesign/a11y-spec/playwright';
import {
  CHECKBOX_PATTERN,
  blockingResults,
  formatFailures,
  formatReport,
  checkAccessibilitySpec,
  summarize,
  type BindingResult,
} from '@astryxdesign/a11y-spec';
import {createChromiumHarness} from '@astryxdesign/a11y-spec/chromium';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';
import {CHECKBOX_KNOWN_FAILURES} from './Checkbox.a11y.known-failures';
import {
  mountState,
  pointerTargetFor,
  subjectFor,
  visibleLabelFor,
} from './Checkbox.a11y.page';
import {
  CHECKBOX_BINDING_STATES,
  type CheckboxBindingRow,
  type CheckboxBindingState,
} from './Checkbox.a11y.states';

let storybook: StaticServer;

test.beforeAll(async () => {
  storybook = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
});

test.afterAll(async () => {
  await storybook?.close();
});

async function runState(
  page: Page,
  cdp: CDPSession,
  state: CheckboxBindingRow,
): Promise<BindingResult> {
  // One page load per state; each later check gets a fresh mount of the story.
  let loaded = false;
  return checkAccessibilitySpec({
    spec: CHECKBOX_PATTERN,
    binding: state.binding,
    state: state.id,
    facts: state.facts,
    knownFailures: CHECKBOX_KNOWN_FAILURES,
    mount: async () => {
      await mountState(page, storybook.origin, state, {remount: loaded});
      loaded = true;
      const harness = createChromiumHarness({
        page,
        subject: subjectFor(page, state),
        pointerTarget: pointerTargetFor(page, state),
        cdp,
        visibleLabel: visibleLabelFor(page, state),
      });
      if ((state as CheckboxBindingState).opensMenu !== true) {
        return harness;
      }
      return {
        ...harness,
        abortedPress: async subject => {
          await harness.abortedPress(subject);
          const item = subjectFor(page, state);
          await item.waitFor({state: 'hidden'});
          await page
            .locator('#storybook-root')
            .getByRole('button', {name: 'View options'})
            .click();
          await item.waitFor({state: 'visible'});
        },
      };
    },
  });
}

test('CheckboxInput keeps supporting text out of its accessible name', async ({
  page,
}) => {
  const state = CHECKBOX_BINDING_STATES.find(
    candidate => candidate.id === 'input-described',
  );
  if (state == null) {
    throw new Error('missing input-described binding state');
  }
  const cdp = await page.context().newCDPSession(page);
  await mountState(page, storybook.origin, state);
  const subject = await createChromiumHarness({
    page,
    subject: subjectFor(page, state),
    cdp,
  }).subject();
  const computed = await subject.computed();
  expect(computed.name).toBe('Share usage data');
  expect(computed.description).toBe('Help improve the product');
});

for (const state of CHECKBOX_BINDING_STATES) {
  test(`${state.binding} [${state.id}] — ${state.summary}`, async ({page}) => {
    test.setTimeout(2 * 60 * 1000);
    const cdp = await page.context().newCDPSession(page);
    const result = await runState(page, cdp, state);
    const report = summarize(CHECKBOX_PATTERN, [result]);
    await test.info().attach('checkbox-a11y-report.txt', {
      body: formatReport(report),
      contentType: 'text/plain',
    });
    expect(formatFailures(blockingResults([result]))).toBe('');
    expect(report.unrunLayers).toEqual([]);
    expect(report.counts.unexpectedPass).toBe(0);
  });
}
