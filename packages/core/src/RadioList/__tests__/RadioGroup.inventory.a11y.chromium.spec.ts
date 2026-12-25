// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y release-only

/**
 * @file RadioGroup.inventory.a11y.chromium.spec.ts
 * @input Uses the shared radio-group contract, Chromium harness, checked-in
 *   stories, state inventory, and exact known failures
 * @output Real-browser checks of the state inventory as a whole: every binding
 *   fact it declares matches the rendered semantic state, and every contract
 *   expectation is exercised by at least one bound state.
 * @position Browser lane required by AST-013, beside
 *   RadioGroup.a11y.chromium.spec.ts, which checks each state; it makes no
 *   real-AT claim.
 */

import {expect, test} from '@astryxdesign/a11y-spec/playwright';
import {
  RADIO_GROUP_PATTERN,
  checkAccessibilitySpec,
  neverExercised,
  unmatchedKnownFailures,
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
import {RADIO_GROUP_BINDING_STATES} from './RadioGroup.a11y.states';

let storybook: StaticServer;

test.beforeAll(async () => {
  storybook = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
});

test.afterAll(async () => {
  await storybook?.close();
});

test('every binding fact matches the rendered semantic state', async ({
  page,
}) => {
  test.setTimeout(4 * 60 * 1000);
  const cdp = await page.context().newCDPSession(page);
  const wrong: string[] = [];

  for (const state of RADIO_GROUP_BINDING_STATES) {
    await mountState(page, storybook.origin, state);
    const harness = createChromiumHarness({
      page,
      subject: subjectFor(page, state),
      cdp,
      related: relatedFor(page, state),
    });
    const subject = await harness.subject();
    const computed = await subject.computed();

    if (computed.role !== state.facts.role) {
      wrong.push(
        `${state.id}: declares role=${state.facts.role}, browser exposes ${computed.role}`,
      );
    }
    if (
      state.facts.checked != null &&
      computed.checked !== (state.facts.checked ? 'true' : 'false')
    ) {
      wrong.push(
        `${state.id}: declares checked=${state.facts.checked}, browser exposes ${computed.checked}`,
      );
    }
    if (
      state.facts.disabled != null &&
      computed.disabled !== state.facts.disabled
    ) {
      wrong.push(
        `${state.id}: declares disabled=${state.facts.disabled}, browser exposes ${computed.disabled}`,
      );
    }
    const description =
      computed.description.trim() === '' ? null : computed.description;
    if (description !== state.facts.description) {
      wrong.push(
        `${state.id}: declares description=${JSON.stringify(state.facts.description)}, browser exposes ${JSON.stringify(description)}`,
      );
    }
    const required =
      (await subject.attribute('required')) != null ||
      (await subject.attribute('aria-required')) === 'true';
    if (required !== state.facts.required) {
      wrong.push(
        `${state.id}: declares required=${state.facts.required}, page exposes ${required}`,
      );
    }
    if (computed.invalid !== state.facts.invalid) {
      wrong.push(
        `${state.id}: declares invalid=${state.facts.invalid}, browser exposes ${computed.invalid}`,
      );
    }

    await harness.resetFocus();
    let reachedByTab = false;
    for (let step = 0; step < 10 && !reachedByTab; step += 1) {
      await harness.press('Tab');
      reachedByTab =
        state.facts.part === 'group'
          ? await subject.containsFocus()
          : await subject.isFocused();
    }
    if (reachedByTab !== state.facts.tabReachable) {
      wrong.push(
        `${state.id}: declares tabReachable=${state.facts.tabReachable}, page exposes ${reachedByTab}`,
      );
    }
  }

  expect(wrong).toEqual([]);
});

test('every expectation is exercised by at least one bound state', async ({
  page,
}) => {
  test.setTimeout(6 * 60 * 1000);
  const cdp = await page.context().newCDPSession(page);
  const results: BindingResult[] = [];
  for (const state of RADIO_GROUP_BINDING_STATES) {
    let mounted = false;
    results.push(
      await checkAccessibilitySpec({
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
          return createChromiumHarness({
            page,
            subject: subjectFor(page, state),
            cdp,
            visibleLabel: state.facts.visibleLabel ? undefined : null,
            related: relatedFor(page, state),
          });
        },
      }),
    );
  }
  expect(neverExercised(results)).toEqual([]);
  expect(unmatchedKnownFailures(RADIO_GROUP_KNOWN_FAILURES, results)).toEqual(
    [],
  );
});
