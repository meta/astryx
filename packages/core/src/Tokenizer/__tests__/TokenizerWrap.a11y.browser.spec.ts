// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @input Tokenizer's start-icon Storybook story and real browser layout
 * @output Geometry and focus checks for the leading column in wrapped rows
 * @pr-a11y components: Tokenizer
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

let storybook: StaticServer | undefined;
let origin: string;
test.beforeAll(async () => {
  storybook = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
  origin = storybook.origin;
});
test.afterAll(async () => {
  await storybook?.close();
});

async function mount(page: Page, args = '', direction = 'ltr') {
  await page.setViewportSize({width: 222, height: 400});
  await page.goto(
    `${origin}/iframe.html?id=core-tokenizer--with-start-icon-and-tokens&viewMode=story&globals=direction:${direction}&args=${args}`,
  );
  await expect(page.locator('.astryx-token')).toHaveCount(3);
  await page.evaluate(() => document.fonts.ready);
  return page.locator('.astryx-tokenizer');
}

for (const presentation of ['popover', 'bottom-sheet']) {
  for (const direction of ['ltr', 'rtl']) {
    test(`${presentation}, ${direction}: the icon stays beside the first row and tokens share an inline start`, async ({
      page,
    }) => {
      const field = await mount(
        page,
        `presentation:${presentation}`,
        direction,
      );
      const position = await field.evaluate((element, dir) => {
        const box = (node: Element) => {
          const {left, right, top, height} = node.getBoundingClientRect();
          return {
            start: dir === 'rtl' ? -right : left,
            top,
            center: top + height / 2,
          };
        };
        const icon = element.querySelector('.astryx-icon');
        if (!icon) throw new Error('Expected a start icon');
        return {
          icon: box(icon),
          tokens: Array.from(element.querySelectorAll('.astryx-token'), box),
        };
      }, direction);
      const [first, ...otherTokens] = position.tokens;
      const next = otherTokens.find(token => token.top > first.top + 1);
      expect(next?.start).toBeCloseTo(first.start, 0);
      expect(position.icon.start).toBeLessThan(first.start);
      expect(position.icon.center).toBeCloseTo(first.center, 0);
      if (presentation === 'bottom-sheet') {
        // The trigger covers the field behind the display-only tokens.
        const token = await field.locator('.astryx-token').last().boundingBox();
        if (!token) throw new Error('Expected a visible wrapped token');
        await page.mouse.click(
          token.x + token.width / 2,
          token.y + token.height / 2,
        );
        await expect(
          page.getByRole('dialog', {name: 'Team Members'}),
        ).toBeVisible();
      } else {
        const input = page.getByRole('combobox');
        await input.focus();
        const inputBefore = await input.elementHandle();
        await page.getByRole('button', {name: 'Remove Charlie Brown'}).click();
        await expect(input).toBeFocused();
        expect(
          await input.evaluate(
            (current, previous) => current === previous,
            inputBefore,
          ),
        ).toBe(true);
      }
    });
  }
}

test('the closed sheet keeps draft query text in the token column', async ({
  page,
}) => {
  const field = await mount(
    page,
    'presentation:bottom-sheet;defaultQuery:Example',
  );
  const query = field.getByText('Example', {exact: true});
  await expect(query).toBeVisible();
  await expect(
    field.getByRole('button', {name: 'Team Members'}),
  ).toHaveAccessibleDescription(/Example/);
  const first = await field.locator('.astryx-token').first().boundingBox();
  const draft = await query.boundingBox();
  if (!first || !draft) {
    throw new Error('Expected visible tokens and draft query');
  }
  expect(draft.x).toBeGreaterThanOrEqual(first.x - 1);
});

test('without opt-in, a later row can start beneath the icon', async ({
  page,
}) => {
  const field = await mount(page, 'alignWrappedTokens:!false');
  const [first, ...rest] = await field
    .locator('.astryx-token')
    .evaluateAll(tokens =>
      tokens.map(token => {
        const {left, top} = token.getBoundingClientRect();
        return {left, top};
      }),
    );
  const wrapped = rest.find(token => token.top > first.top + 1);
  expect(wrapped?.left).toBeLessThan(first.left);
});

for (const [story, tokenCount] of [
  ['overflow-inline', 6],
  ['with-start-icon-and-tokens', 3],
] as const) {
  test(`${story}: collapsed opt-in keeps tokens that fit and preserves the input`, async ({
    page,
  }) => {
    await page.setViewportSize({width: 300, height: 400});
    await page.goto(
      `${origin}/iframe.html?id=core-tokenizer--${story}&viewMode=story&args=alignWrappedTokens:!true;tokenOverflowBehavior:unfocusedInline;presentation:popover`,
    );
    const field = page.locator('.astryx-tokenizer');
    const input = field.getByRole('combobox');
    const inputBefore = await input.elementHandle();
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    const overflow = field.locator('.astryx-overflow-list');
    const overflowCount = overflow.getByText(/^\+\d+ more$/);
    await expect(
      overflow.getByText('Alice Johnson', {exact: true}),
    ).toBeVisible();
    await expect(overflowCount).not.toHaveText(`+${tokenCount} more`);
    await expect(overflowCount).toBeVisible();

    await input.focus();
    await expect(field.locator('.astryx-token')).toHaveCount(tokenCount);
    await input.blur();
    await expect(
      overflow.getByText('Alice Johnson', {exact: true}),
    ).toBeVisible();
    await expect(overflowCount).toBeVisible();
    expect(
      await input.evaluate(
        (current, previous) => current === previous,
        inputBefore,
      ),
    ).toBe(true);
  });
}
