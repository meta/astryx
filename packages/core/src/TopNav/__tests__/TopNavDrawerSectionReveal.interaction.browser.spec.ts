// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TopNavDrawerSectionReveal.interaction.browser.spec.ts
 * @input The built Storybook's `Core/TopNavMenu` Menus in mobile drawer story
 *   with the drawer open, on a phone (touch, coarse pointer) and with a mouse
 *   in a narrow window (fine pointer)
 * @output Real-browser evidence for `component:TopNavMenu` FR7 and
 *   `component:TopNavMegaMenu` FR9: a drawer section's expand and collapse
 *   move the sections after it to their new layout place once, and they glide
 *   there on the shared motion
 * @position Testing; the unit cases are TopNav/TopNavMenu.test.tsx and
 *   TopNav/TopNavMegaMenu.test.tsx
 *
 * SYNC: When modified, update the Verification rows of TopNavMenu FR7 and
 *   TopNavMegaMenu FR9.
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

test.skip(
  ({browserName}) => browserName === 'webkit',
  'Chromium frame evidence; not yet verified in WebKit',
);

let storybook: StaticServer | undefined;
test.beforeAll(async () => {
  storybook = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
});
test.afterAll(async () => {
  await storybook?.close();
});

const STORY = 'core-topnavmenu--menus-in-mobile-drawer';

async function openDrawer(page: Page): Promise<void> {
  await page.goto(
    `${storybook?.origin ?? ''}/iframe.html?id=${STORY}&viewMode=story`,
  );
  await page.getByRole('button', {name: 'Open navigation'}).click();
  await page
    .getByRole('button', {name: 'Products', exact: true})
    .waitFor({state: 'visible'});
  // The drawer's own entrance settles before a section toggles.
  await page.waitForTimeout(800);
}

interface Samples {
  /** Each frame's layout place of the next row: transforms do not move it. */
  layoutTops: number[];
  /** Each frame's drawn place of the next row: a glide moves it. */
  drawnTops: number[];
}

/**
 * Toggles the named section in the drawer and samples the row after it on
 * every frame for 500 ms.
 */
async function toggleAndSample(
  page: Page,
  section: string,
  next: string,
): Promise<Samples> {
  return page.evaluate(
    async ({section, next}) => {
      const dialog = document.querySelector('dialog[open], [role="dialog"]');
      const controls = [
        ...(dialog?.querySelectorAll<HTMLElement>('button, a') ?? []),
      ];
      const toggle = controls.find(
        control => control.textContent?.trim() === section,
      );
      const after = controls.find(
        control => control.textContent?.trim() === next,
      );
      if (toggle == null || after == null) {
        throw new Error('Drawer sections not found');
      }
      const layoutTop = (element: HTMLElement) => {
        let top = 0;
        for (
          let node: HTMLElement | null = element;
          node != null;
          node = node.offsetParent as HTMLElement | null
        ) {
          top += node.offsetTop;
        }
        return top;
      };
      const samples = {layoutTops: [] as number[], drawnTops: [] as number[]};
      toggle.click();
      const start = performance.now();
      while (performance.now() - start < 500) {
        await new Promise(resolve => requestAnimationFrame(resolve));
        samples.layoutTops.push(layoutTop(after));
        samples.drawnTops.push(Math.round(after.getBoundingClientRect().top));
      }
      return samples;
    },
    {section, next},
  );
}

const distinct = (values: number[]) => new Set(values).size;

const SECTIONS = [
  ['Products', 'Features'],
  ['Features', 'Docs'],
] as const;

test.describe('with a mouse in a narrow window', () => {
  // The drawer opens below the shell's width breakpoint for any pointer.
  test.use({
    viewport: {width: 600, height: 800},
    deviceScaleFactor: 1,
    isMobile: false,
    hasTouch: false,
  });
  for (const [section, next] of SECTIONS) {
    test(`expanding and collapsing ${section} lays out the row after it once, and it glides`, async ({
      page,
    }) => {
      await openDrawer(page);
      for (let toggle = 0; toggle < 2; toggle++) {
        const {layoutTops, drawnTops} = await toggleAndSample(
          page,
          section,
          next,
        );
        expect(distinct(layoutTops)).toBe(1);
        expect(distinct(drawnTops)).toBeGreaterThan(2);
      }
    });
  }
});

for (const [section, next] of SECTIONS) {
  test(`expanding and collapsing ${section} lays out the row after it once, and it glides`, async ({
    page,
  }) => {
    await openDrawer(page);
    for (let toggle = 0; toggle < 2; toggle++) {
      const {layoutTops, drawnTops} = await toggleAndSample(
        page,
        section,
        next,
      );
      expect(distinct(layoutTops)).toBe(1);
      expect(distinct(drawnTops)).toBeGreaterThan(2);
    }
  });
}
