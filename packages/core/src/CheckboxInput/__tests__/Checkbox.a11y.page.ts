// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Checkbox.a11y.page.ts
 * @input A Playwright page, the Storybook origin a spec serves, and a row of
 *   the shared checkbox binding states
 * @output Mounts a state's story and finds its subject, visible label and
 *   pointer target
 * @position Shared by Checkbox.a11y.chromium.spec.ts and
 *   Checkbox.inventory.a11y.chromium.spec.ts
 */

import type {Locator, Page} from '@astryxdesign/a11y-spec/playwright';
import {holdMotionStill} from '@astryxdesign/a11y-spec/chromium';
import {remountStory} from '@astryxdesign/a11y-spec/storybook';
import type {
  CheckboxBindingRow,
  CheckboxBindingState,
} from './Checkbox.a11y.states';

function storyUrl(origin: string, storyId: string): string {
  return `${origin}/iframe.html?id=${storyId}&viewMode=story`;
}

export function subjectFor(page: Page, state: CheckboxBindingRow): Locator {
  return page
    .locator('#storybook-root')
    .getByRole(state.facts.role, {includeHidden: true})
    .first();
}

export async function mountState(
  page: Page,
  origin: string,
  state: CheckboxBindingRow,
  {remount = false}: {remount?: boolean} = {},
): Promise<void> {
  if (remount) {
    await remountStory(page, state.storyId);
  } else {
    await page.goto(storyUrl(origin, state.storyId), {waitUntil: 'load'});
    await holdMotionStill(page);
  }
  const root = page.locator('#storybook-root');
  if ((state as CheckboxBindingState).opensMenu === true) {
    await root.getByRole('button', {name: 'View options'}).click();
  }
  await subjectFor(page, state).waitFor({state: 'attached'});
}

export function visibleLabelFor(
  page: Page,
  state: CheckboxBindingRow,
): Locator | undefined {
  const selector = (state as CheckboxBindingState).visibleLabelSelector;
  return selector == null ? undefined : page.locator(selector).first();
}

export function pointerTargetFor(
  page: Page,
  state: CheckboxBindingRow,
): Locator | undefined {
  const selector = (state as CheckboxBindingState).pointerTargetSelector;
  return selector == null ? undefined : page.locator(selector).first();
}
