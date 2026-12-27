// Copyright (c) Meta Platforms, Inc. and affiliates.

// @pr-a11y scope ^(packages/core/src/(hooks/(useKeyboardHint|anchoredHint)|Layer/|Popover/)|apps/storybook/stories/(useKeyboardHint|Popover)\.stories\.tsx$)

/**
 * @input The default useKeyboardHint and Popover stories
 * @output Checks anchor alignment and the viewport gutter
 * @position Browser regressions for shared anchor placement
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {withStorybook} from '@astryxdesign/interaction-harness';

const storybook = withStorybook(test);

async function visitPopover(
  page: Page,
  dir: 'rtl' | 'ltr',
  args: string,
  regionStyle?: Record<string, string>,
) {
  await page.goto(
    `${storybook()}/iframe.html?id=core-popover--default&viewMode=story&globals=direction:${dir}&args=${args}`,
  );
  const trigger = page.getByRole('button', {name: 'Settings', exact: true});
  const popover = page.locator('[popover]:popover-open').filter({
    hasText: 'Notifications',
  });
  await expect(page.locator('html')).toHaveCSS('direction', 'ltr');
  await expect(trigger).toHaveCSS('direction', dir);
  if (regionStyle) {
    await trigger.evaluate((button, style) => {
      const region = button.closest<HTMLElement>('[dir]');
      if (!region) {
        throw new Error('Expected a story region');
      }
      Object.assign(region.style, style);
    }, regionStyle);
  }
  return {trigger, popover};
}

function bounds(element: Element) {
  const {left, right, top, bottom, width, height} =
    element.getBoundingClientRect();
  return {left, right, top, bottom, width, height};
}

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
  const {trigger, popover} = await visitPopover(page, 'rtl', 'alignment:start');
  await trigger.click();
  await expect(popover).toHaveCSS('direction', 'rtl');
  expect((await popover.evaluate(bounds)).right).toBeCloseTo(
    (await trigger.evaluate(bounds)).right,
    0,
  );
});

test('an end-aligned Popover above an RTL trigger aligns their left edges', async ({
  page,
}) => {
  await page.setViewportSize({width: 800, height: 600});
  const {trigger, popover} = await visitPopover(
    page,
    'rtl',
    'placement:above;alignment:end',
    {textAlign: 'center', paddingBlockStart: '250px'},
  );
  await trigger.click();
  await expect(popover).toBeVisible();
  const anchor = await trigger.evaluate(bounds);
  const box = await popover.evaluate(bounds);
  expect(box.left).toBeCloseTo(anchor.left, 0);
  expect(anchor.top - box.bottom).toBeCloseTo(4, 0);
});

test('an LTR Popover flips its inline alignment at the edge without flipping above', async ({
  page,
}) => {
  await page.setViewportSize({width: 800, height: 520});
  const {trigger, popover} = await visitPopover(
    page,
    'ltr',
    'alignment:start',
    {
      textAlign: 'right',
      paddingInlineEnd: '40px',
    },
  );
  await trigger.click();
  await expect(popover).toBeVisible();
  const anchor = await trigger.evaluate(bounds);
  const box = await popover.evaluate(bounds);
  expect(anchor.left + box.width).toBeGreaterThan(800);
  expect(box.right).toBeCloseTo(anchor.right, 0);
  expect(box.top - anchor.bottom).toBeCloseTo(4, 0);
});

test('a tall Popover shifts only as far as the overflowing edge needs from its first frame', async ({
  page,
}) => {
  const viewport = {width: 800, height: 200};
  await page.setViewportSize(viewport);
  // The aligned box crosses the right gutter, but a centered box would fit.
  const {trigger, popover} = await visitPopover(page, 'rtl', 'alignment:end', {
    textAlign: 'left',
    paddingInlineEnd: '550px',
    paddingBlockStart: '80px',
  });
  const anchor = await trigger.evaluate(bounds);
  // Arm the frame read before the click so auto-wait cannot hide a late move.
  const firstFrame = await page.evaluateHandle(() => ({
    box: new Promise<ReturnType<typeof bounds>>(resolve => {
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
  const settled = await popover.evaluate(bounds);
  const gutter = 16;
  expect(settled.height).toBeGreaterThan(
    Math.max(anchor.top - gutter, viewport.height - gutter - anchor.bottom),
  );
  const farEdge = viewport.width - gutter;
  expect(anchor.left + settled.width).toBeGreaterThan(farEdge);
  expect((anchor.left + anchor.right + settled.width) / 2).toBeLessThan(
    farEdge,
  );
  for (const box of [first, settled]) {
    expect(box.right).toBeCloseTo(farEdge, 0);
    expect(box.top).toBeCloseTo(gutter, 0);
    expect(box.bottom).toBeCloseTo(viewport.height - gutter, 0);
    expect(box.width).toBeCloseTo(280, 0);
  }
  expect(first.left).toBeCloseTo(settled.left, 0);
  expect(first.top).toBeCloseTo(settled.top, 0);
  expect(first.right).toBeCloseTo(settled.right, 0);
  expect(first.bottom).toBeCloseTo(settled.bottom, 0);
});
