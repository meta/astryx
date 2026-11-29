// Copyright (c) Meta Platforms, Inc. and affiliates.

// @pr-a11y scope ^(packages/core/src/(hooks/(useKeyboardHint|anchoredHint)|Layer/|Popover/)|apps/storybook/stories/(useKeyboardHint|Popover)\.stories\.tsx$)

/**
 * @input The default useKeyboardHint and Popover stories in a right-to-left region
 * @output Checks anchor alignment and the viewport gutter
 * @position Browser regressions for shared anchor placement
 */

import {expect, test} from '@astryxdesign/a11y-spec/playwright';
import {withStorybook} from '@astryxdesign/interaction-harness';

const storybook = withStorybook(test);

test('the keyboard hint aligns with the focused item’s right edge in RTL', async ({
  page,
}) => {
  await page.setViewportSize({width: 800, height: 520});
  await page.goto(
    `${storybook()}/iframe.html?id=core-hooks-usekeyboardhint--default&viewMode=story&globals=direction:rtl`,
  );
  const bold = page.getByRole('button', {name: 'Bold', exact: true});
  await expect(bold).toHaveCSS('direction', 'rtl');
  await page.keyboard.press('Tab');
  await expect(bold).toBeFocused();
  const hint = page.locator(':popover-open').filter({hasText: 'to navigate'});
  const right = (element: Element) => element.getBoundingClientRect().right;
  expect(await hint.evaluate(right)).toBeCloseTo(await bold.evaluate(right), 0);
});

test('a start-aligned Popover stays at its RTL trigger in an LTR page', async ({
  page,
}) => {
  await page.setViewportSize({width: 800, height: 520});
  await page.goto(
    `${storybook()}/iframe.html?id=core-popover--default&viewMode=story&globals=direction:rtl&args=alignment:start`,
  );
  const trigger = page.getByRole('button', {name: 'Settings', exact: true});
  await expect(page.locator('html')).toHaveCSS('direction', 'ltr');
  await expect(trigger).toHaveCSS('direction', 'rtl');
  await trigger.click();

  const popover = page.locator('[popover]:popover-open').filter({
    hasText: 'Notifications',
  });
  const right = (element: Element) => element.getBoundingClientRect().right;
  await expect(popover).toHaveCSS('direction', 'rtl');
  await expect
    .poll(
      async () =>
        (await popover.evaluate(right)) - (await trigger.evaluate(right)),
    )
    .toBeCloseTo(0, 0);
});

test('a tall Popover still fits inside the inline viewport gutter', async ({
  page,
}) => {
  await page.setViewportSize({width: 800, height: 320});
  await page.goto(
    `${storybook()}/iframe.html?id=core-popover--default&viewMode=story&globals=direction:rtl&args=alignment:start`,
  );
  const trigger = page.getByRole('button', {name: 'Settings', exact: true});
  // There is not enough room above or below this trigger at the inline edge.
  await trigger.evaluate(button => {
    const region = button.closest<HTMLElement>('[dir="rtl"]');
    if (!region) {
      throw new Error('Expected a right-to-left story region');
    }
    region.style.paddingBlockStart = '130px';
    region.style.textAlign = 'left';
  });
  await trigger.click();

  const popover = page.locator('[popover]:popover-open').filter({
    hasText: 'Notifications',
  });
  await expect
    .poll(async () =>
      popover.evaluate(el => {
        const {left, right, top, bottom, width} = el.getBoundingClientRect();
        return (
          left >= 15.5 &&
          right <= window.innerWidth - 15.5 &&
          top >= 0 &&
          bottom <= window.innerHeight &&
          width >= 279.5
        );
      }),
    )
    .toBe(true);
});
