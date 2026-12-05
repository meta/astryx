// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope core/Item ^apps/storybook/stories/SelectorOptionParityA11y

/**
 * @file SelectorOptionParity.a11y.chromium.spec.ts
 * @input Uses the checked-in Selector option parity story in a built Storybook
 * @output Real-engine evidence that a label-only option row and an option row
 *   that renders Item match: markup, classes, theme targets, and the computed
 *   styles of the row and its label, at each Selector size
 * @position Browser binding for `component:SelectorOption` FR1. Selector keeps
 *   its own copy of Item's row for a label-only option, so a change to Item's
 *   plain row fails this spec until the copy follows it.
 */

import {
  expect,
  test,
  type Locator,
  type Page,
} from '@astryxdesign/a11y-spec/playwright';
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

const SIZES = ['sm', 'md', 'lg'] as const;

interface RowFacts {
  markup: string;
  rowClasses: string[];
  rowAttributes: Record<string, string>;
  rowStyle: Record<string, string>;
  labelClasses: string[];
  labelStyle: Record<string, string>;
}

/**
 * What the comparison reads from one option's content row. The row is the
 * element with the `selector-option` target; its label is the element that
 * holds the text. `id` attributes are left out, because each row gets its own.
 */
async function factsOf(option: Locator): Promise<RowFacts> {
  return option.evaluate(optionElement => {
    const row = optionElement.querySelector('.astryx-selector-option');
    if (row == null) {
      throw new Error('The option has no selector-option row.');
    }
    const label = Array.from(row.querySelectorAll('*')).find(
      element => element.childElementCount === 0 && element.textContent !== '',
    );
    if (label == null) {
      throw new Error('The row has no label element.');
    }
    const styleOf = (element: Element) => {
      const style = getComputedStyle(element);
      const values: Record<string, string> = {};
      for (let index = 0; index < style.length; index += 1) {
        const property = style.item(index);
        values[property] = style.getPropertyValue(property);
      }
      return values;
    };
    const clone = row.cloneNode(true) as Element;
    for (const element of [clone, ...Array.from(clone.querySelectorAll('*'))]) {
      element.removeAttribute('id');
    }
    const rowAttributes: Record<string, string> = {};
    for (const attribute of Array.from(row.attributes)) {
      if (attribute.name !== 'id') {
        rowAttributes[attribute.name] = attribute.value;
      }
    }
    return {
      markup: clone.outerHTML,
      rowClasses: Array.from(row.classList),
      rowAttributes,
      rowStyle: styleOf(row),
      labelClasses: Array.from(label.classList),
      labelStyle: styleOf(label),
    };
  });
}

/** The properties whose values differ, with both values. */
function styleDiff(
  a: Record<string, string>,
  b: Record<string, string>,
): Record<string, [string | undefined, string | undefined]> {
  const diff: Record<string, [string | undefined, string | undefined]> = {};
  for (const property of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (a[property] !== b[property]) {
      diff[property] = [a[property], b[property]];
    }
  }
  return diff;
}

function expectSameRow(labelOnly: RowFacts, throughItem: RowFacts) {
  // Soft, so a failure reports every part of the row that differs.
  expect.soft(labelOnly.markup).toBe(throughItem.markup);
  expect.soft(labelOnly.rowClasses).toEqual(throughItem.rowClasses);
  expect.soft(labelOnly.rowAttributes).toEqual(throughItem.rowAttributes);
  expect.soft(labelOnly.labelClasses).toEqual(throughItem.labelClasses);
  expect.soft(Object.keys(labelOnly.rowStyle).length).toBeGreaterThan(100);
  expect.soft(styleDiff(labelOnly.rowStyle, throughItem.rowStyle)).toEqual({});
  expect
    .soft(styleDiff(labelOnly.labelStyle, throughItem.labelStyle))
    .toEqual({});
}

async function openList(page: Page, size: (typeof SIZES)[number]) {
  await page
    .getByRole('combobox', {name: `Time zone ${size}`, exact: true})
    .click();
  const options = page.getByRole('option');
  await expect(options).toHaveCount(2);
  return {labelOnly: options.nth(0), throughItem: options.nth(1)};
}

for (const size of SIZES) {
  test(`a label-only option row matches an Item row at size ${size}`, async ({
    page,
  }) => {
    await page.goto(
      `${storybook.origin}/iframe.html?id=a11y-selector-option-parity--sizes&viewMode=story`,
      {waitUntil: 'load'},
    );
    await page.locator('[data-parity-fixture]').waitFor();
    await page.evaluate(async () => document.fonts.ready);
    const {labelOnly, throughItem} = await openList(page, size);
    await expect(labelOnly.locator('.astryx-item')).toHaveText('Africa/Bamako');
    await expect(throughItem.locator('.astryx-item')).toHaveText(
      'Africa/Bamako',
    );

    // Each row is read while the pointer is on it, and again while the
    // pointer is on the other row, so both rows are compared in the same
    // option-row state.
    await labelOnly.hover();
    const labelOnlyHovered = await factsOf(labelOnly);
    const throughItemAtRest = await factsOf(throughItem);
    await throughItem.hover();
    const throughItemHovered = await factsOf(throughItem);
    const labelOnlyAtRest = await factsOf(labelOnly);

    expectSameRow(labelOnlyHovered, throughItemHovered);
    expectSameRow(labelOnlyAtRest, throughItemAtRest);
  });
}
