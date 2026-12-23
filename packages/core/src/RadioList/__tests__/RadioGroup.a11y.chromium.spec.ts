// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y release-only

/**
 * @file RadioGroup.a11y.chromium.spec.ts
 * @input Uses the shared radio-group contract, Chromium harness, checked-in stories, inventory, and exact known failures
 * @output Real-browser and accessibility-tree evidence for each current bound
 *   radio-group part, including state restored after a menu's expected pointer
 *   dismissal
 * @position Browser lane required by AST-013, beside
 *   RadioGroup.inventory.a11y.chromium.spec.ts, which checks the state
 *   inventory as a whole; it makes no real-AT claim.
 */

import {
  expect,
  test,
  type CDPSession,
  type Locator,
  type Page,
} from '@astryxdesign/a11y-spec/playwright';
import {
  RADIO_GROUP_PATTERN,
  blockingResults,
  checkAccessibilitySpec,
  formatFailures,
  formatReport,
  summarize,
  type BindingResult,
} from '@astryxdesign/a11y-spec';
import {createChromiumHarness} from '@astryxdesign/a11y-spec/chromium';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';
import {RADIO_GROUP_KNOWN_FAILURES} from './RadioGroup.a11y.known-failures';
import {mountState, relatedFor, subjectFor} from './RadioGroup.a11y.page';
import {
  RADIO_GROUP_BINDING_STATES,
  type RadioGroupBindingRow,
  type RadioGroupBindingState,
} from './RadioGroup.a11y.states';

let storybook: StaticServer;

test.beforeAll(async () => {
  storybook = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
});

test.afterAll(async () => {
  await storybook?.close();
});

/**
 * A segment's press keeps choosing along the control, however far it drifts.
 * So its pointer abort is a return to the current choice. The press slides off
 * the control in that segment's column and lifts there.
 */
async function abortSegmentPress(page: Page, subject: Locator): Promise<void> {
  const group = subject.locator('xpath=ancestor::*[@role="radiogroup"][1]');
  const pressed = await subject.boundingBox();
  const track = await group.boundingBox();
  const current = await group
    .getByRole('radio', {checked: true, includeHidden: true})
    .first()
    .boundingBox();
  if (pressed == null || track == null || current == null) {
    throw new Error(
      'no segment, control or current choice to abort a press over',
    );
  }
  const viewport = page.viewportSize();
  const below = Math.min(
    track.y + track.height + 200,
    (viewport?.height ?? track.y + track.height + 201) - 1,
  );
  await page.mouse.move(
    pressed.x + pressed.width / 2,
    pressed.y + pressed.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(current.x + current.width / 2, below, {steps: 12});
  await page.mouse.up();
}

async function runState(
  page: Page,
  cdp: CDPSession,
  state: RadioGroupBindingRow,
): Promise<BindingResult> {
  let mounted = false;
  return checkAccessibilitySpec({
    spec: RADIO_GROUP_PATTERN,
    binding: state.binding,
    state: state.id,
    facts: state.facts,
    knownFailures: RADIO_GROUP_KNOWN_FAILURES,
    mount: async () => {
      if (!mounted || state.facts.selection === 'none') {
        await mountState(page, storybook.origin, state);
        mounted = true;
      }
      const harness = createChromiumHarness({
        page,
        subject: subjectFor(page, state),
        cdp,
        visibleLabel: state.facts.visibleLabel ? undefined : null,
        related: relatedFor(page, state),
      });
      if (state.binding === 'SegmentedControlItem') {
        return {
          ...harness,
          abortedPress: async () =>
            abortSegmentPress(page, subjectFor(page, state)),
        };
      }
      if ((state as RadioGroupBindingState).opensMenu !== true) {
        return harness;
      }
      return {
        ...harness,
        abortedPress: async subject => {
          await harness.abortedPress(subject);
          const option = subjectFor(page, state);
          await option.waitFor({state: 'hidden'});
          await page
            .locator('#storybook-root')
            .getByRole('button', {name: 'Sort options'})
            .click();
          await option.waitFor({state: 'visible'});
        },
      };
    },
  });
}

for (const state of RADIO_GROUP_BINDING_STATES) {
  test(`${state.binding} [${state.id}] — ${state.summary}`, async ({page}) => {
    test.setTimeout(3 * 60 * 1000);
    const cdp = await page.context().newCDPSession(page);
    const result = await runState(page, cdp, state);
    const report = summarize(RADIO_GROUP_PATTERN, [result]);
    await test.info().attach('radio-group-a11y-report.txt', {
      body: formatReport(report),
      contentType: 'text/plain',
    });
    expect(formatFailures(blockingResults([result]))).toBe('');
    expect(report.unrunLayers).toEqual([]);
    expect(report.counts.unexpectedPass).toBe(0);
  });
}
