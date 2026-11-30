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

test('a tall Popover fits inside the viewport gutters from its first frame', async ({
  page,
}) => {
  const viewport = {width: 800, height: 320};
  await page.setViewportSize(viewport);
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
  const popover = page.locator('[popover]:popover-open').filter({
    hasText: 'Notifications',
  });
  const surface = (element: Element) => {
    const {left, right, top, bottom, width, height} =
      element.getBoundingClientRect();
    return {left, right, top, bottom, width, height};
  };
  const anchor = await trigger.evaluate(surface);
  // Arm the frame read before the click so auto-wait cannot hide a late move.
  const firstFrame = await page.evaluateHandle(() => ({
    box: new Promise<ReturnType<typeof surface>>(resolve => {
      const read = () => {
        const layer = [
          ...document.querySelectorAll('[popover]:popover-open'),
        ].find(element => element.textContent?.includes('Notifications'));
        if (layer && getComputedStyle(layer).visibility === 'visible') {
          const {left, right, top, bottom, width, height} =
            layer.getBoundingClientRect();
          resolve({left, right, top, bottom, width, height});
        } else {
          requestAnimationFrame(read);
        }
      };
      requestAnimationFrame(read);
    }),
  }));
  await trigger.click();
  await expect(popover).toBeVisible();
  const first = await firstFrame.evaluate(async ({box}) => box);
  await firstFrame.dispose();
  await page.evaluate(
    async () =>
      new Promise(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
  const settled = await popover.evaluate(surface);
  const gutter = 16;
  expect(settled.height).toBeGreaterThan(
    Math.max(anchor.top - gutter, viewport.height - gutter - anchor.bottom),
  );
  for (const box of [first, settled]) {
    expect(box.left).toBeGreaterThanOrEqual(gutter - 0.5);
    expect(box.right).toBeLessThanOrEqual(viewport.width - gutter + 0.5);
    expect(box.top).toBeGreaterThanOrEqual(gutter - 0.5);
    expect(box.bottom).toBeLessThanOrEqual(viewport.height - gutter + 0.5);
    expect(box.width).toBeCloseTo(280, 0);
  }
  expect(first.left).toBeCloseTo(settled.left, 0);
  expect(first.top).toBeCloseTo(settled.top, 0);
  expect(first.right).toBeCloseTo(settled.right, 0);
  expect(first.bottom).toBeCloseTo(settled.bottom, 0);
});
