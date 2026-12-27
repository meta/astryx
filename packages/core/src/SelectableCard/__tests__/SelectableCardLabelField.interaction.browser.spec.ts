// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file SelectableCardLabelField.interaction.browser.spec.ts
 * @input The built "Something else (labelField)" SelectableCardGroup story
 * @output Real-keyboard and pointer evidence, in each browser the
 *   interaction config runs, that a member's labelField input is a Tab stop
 *   only while its card is picked, that arrows and typing pick the card, and
 *   that the card's radio is described by the typed text
 * @position Browser proof of SelectableCard FR7
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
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

async function openSomethingElse(page: Page): Promise<void> {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-selectablecardgroup--something-else&viewMode=story`,
  );
  await page
    .getByRole('radiogroup', {
      name: 'Which queue should the ingest service use?',
    })
    .waitFor();
}

const field = (page: Page) =>
  page.getByRole('textbox', {name: 'Something else'});
const radio = (page: Page, name: string) => page.getByRole('radio', {name});

test('Tab skips the input until its card is picked; arrows pick the card; a typed letter goes into the input; ↑ returns', async ({
  page,
  browserName,
}) => {
  await openSomethingElse(page);
  await radio(page, 'Kafka').focus();
  await page.keyboard.press('Tab');
  await expect(field(page)).not.toBeFocused();
  await radio(page, 'Kafka').focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(radio(page, 'Something else')).toBeFocused();
  await expect(radio(page, 'Something else')).toBeChecked();
  await page.keyboard.type('Pulsar');
  await expect(field(page)).toBeFocused();
  await expect(field(page)).toHaveValue('Pulsar');
  await page.keyboard.press('Shift+Tab');
  await expect(radio(page, 'Something else')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(field(page)).toBeFocused();
  await field(page).evaluate((input: HTMLInputElement) =>
    input.setSelectionRange(0, 0),
  );
  await page.keyboard.press('ArrowUp');
  await expect(radio(page, 'Something else')).toBeFocused();
  if (browserName === 'chromium') {
    // Chromium's own accessibility tree: an input referenced as a
    // description contributes its value.
    const cdp = await page.context().newCDPSession(page);
    const {nodes} = (await cdp.send('Accessibility.getFullAXTree')) as {
      nodes: {
        role?: {value?: string};
        name?: {value?: string};
        description?: {value?: string};
      }[];
    };
    const node = nodes.find(
      candidate =>
        candidate.role?.value === 'radio' &&
        candidate.name?.value === 'Something else',
    );
    expect(node?.description?.value).toBe('Pulsar');
  }
});

test('a press into the input picks its card and keeps the caret there', async ({
  page,
}) => {
  await openSomethingElse(page);
  await field(page).click();
  await expect(radio(page, 'Something else')).toBeChecked();
  await expect(field(page)).toBeFocused();
  await page.keyboard.type('a b');
  await expect(field(page)).toHaveValue('a b');
  await expect(radio(page, 'Something else')).toBeChecked();
});

test('under forced colors, the input shows focus with its border', async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName !== 'chromium',
    'forced colors emulate only in Chromium',
  );
  await page.emulateMedia({forcedColors: 'active'});
  await openSomethingElse(page);
  const box = field(page).locator('xpath=..');
  await radio(page, 'Kafka').focus();
  const restBorder = await box.evaluate(
    element => getComputedStyle(element).borderTopColor,
  );
  await field(page).click();
  await expect(field(page)).toBeFocused();
  const focusBorder = await box.evaluate(
    element => getComputedStyle(element).borderTopColor,
  );
  expect(focusBorder).not.toBe(restBorder);
});

test("the input's text sits on the same line as the other cards' labels, and its card is as tall as theirs", async ({
  page,
}) => {
  await openSomethingElse(page);
  const metrics = await page.evaluate(() =>
    [...document.querySelectorAll('.astryx-selectable-card')].map(card => {
      const cardBox = card.getBoundingClientRect();
      const field = card.querySelector('input[type="text"]');
      const label = [...card.querySelectorAll('span')].find(
        span => span.childElementCount === 0 && span.textContent?.trim(),
      );
      const text = (field ?? label)?.getBoundingClientRect();
      return {
        height: cardBox.height,
        textCenter: text ? text.top + text.height / 2 - cardBox.top : NaN,
      };
    }),
  );
  const [kafka, , somethingElse] = metrics;
  expect(
    Math.abs(somethingElse.textCenter - kafka.textCenter),
  ).toBeLessThanOrEqual(1);
  expect(somethingElse.height).toBe(kafka.height);
});

test("with content under it, the input's box stays above that content", async ({
  page,
}) => {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-selectablecardgroup--something-else-with-details&viewMode=story`,
  );
  await field(page).waitFor();
  const gap = await page.evaluate(() => {
    const input = document.querySelector('input[type="text"]');
    const box = input?.parentElement?.getBoundingClientRect();
    const details = [...document.querySelectorAll('span')].find(span =>
      span.textContent?.startsWith('Name a queue'),
    );
    const detailsBox = details?.getBoundingClientRect();
    return box && detailsBox ? detailsBox.top - box.bottom : NaN;
  });
  expect(gap).toBeGreaterThanOrEqual(0);
});

test("at every field size, the input's text sits on the label line", async ({
  page,
}) => {
  await page.goto(
    `${storybook.origin}/iframe.html?id=core-selectablecardgroup--something-else-sizes&viewMode=story`,
  );
  await page.getByRole('radiogroup', {name: 'Queue (lg field)'}).waitFor();
  const offsets = await page.evaluate(() =>
    [...document.querySelectorAll('[role="radiogroup"]')].map(group => {
      const [kafka, other] = [
        ...group.querySelectorAll('.astryx-selectable-card'),
      ];
      const label = [...kafka.querySelectorAll('span')].find(
        span => span.childElementCount === 0 && span.textContent?.trim(),
      );
      const input = other.querySelector('input[type="text"]');
      const centerIn = (card: Element, element: Element | null | undefined) => {
        const box = element?.getBoundingClientRect();
        return box
          ? box.top + box.height / 2 - card.getBoundingClientRect().top
          : NaN;
      };
      return Math.abs(centerIn(other, input) - centerIn(kafka, label));
    }),
  );
  expect(offsets).toHaveLength(3);
  for (const offset of offsets) {
    expect(offset).toBeLessThanOrEqual(1);
  }
});
