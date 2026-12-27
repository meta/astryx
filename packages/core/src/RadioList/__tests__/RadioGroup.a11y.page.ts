// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file RadioGroup.a11y.page.ts
 * @input A Playwright page, the Storybook origin a spec serves, and a row of
 *   the shared radio-group binding states
 * @output Mounts a state's story and finds its subject and related parts
 * @position Shared by RadioGroup.a11y.chromium.spec.ts and
 *   RadioGroup.inventory.a11y.chromium.spec.ts
 */

import type {Locator, Page} from '@astryxdesign/a11y-spec/playwright';
import {holdMotionStill} from '@astryxdesign/a11y-spec/chromium';
import type {
  RadioGroupBindingRow,
  RadioGroupBindingState,
} from './RadioGroup.a11y.states';

function storyUrl(origin: string, storyId: string): string {
  return `${origin}/iframe.html?id=${storyId}&viewMode=story`;
}

export function subjectFor(page: Page, state: RadioGroupBindingRow): Locator {
  return page
    .locator('#storybook-root')
    .getByRole(state.facts.role, {
      name: state.subjectName,
      includeHidden: true,
    })
    .first();
}

export function relatedFor(
  page: Page,
  state: RadioGroupBindingRow,
): Readonly<Record<string, Locator>> {
  const metadata = state as RadioGroupBindingState;
  return Object.fromEntries(
    Object.entries(metadata.relations ?? {}).map(([relation, option]) => [
      relation,
      page
        .locator('#storybook-root')
        .getByRole(option.role, {name: option.name, includeHidden: true})
        .first(),
    ]),
  );
}

export async function mountState(
  page: Page,
  origin: string,
  state: RadioGroupBindingRow,
): Promise<void> {
  await page.goto(storyUrl(origin, state.storyId), {waitUntil: 'load'});
  await holdMotionStill(page);
  const root = page.locator('#storybook-root');
  if ((state as RadioGroupBindingState).opensMenu === true) {
    await root.getByRole('button', {name: 'Sort options'}).click();
  }
  await subjectFor(page, state).waitFor({state: 'attached'});
}
