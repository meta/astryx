// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y audit SideNavHeading

/**
 * @file SideNavHeadingAudit.a11y.chromium.spec.ts
 * @input Exact-head SideNav stories with a heading: a whole-heading link, a
 *   link with end content beside it, links plus a menu trigger (also in
 *   AppShell's phone top bar), a whole menu
 *   trigger with its open menu, and a collapsed rail with a heading link and
 *   with a heading menu, in light and dark and both directions
 * @output Screenshots and fail-closed sensor receipts for the SideNavHeading
 *   whole-component audit
 * @position Component-owned Night Watch browser evidence; CI runs it only for
 *   a SideNavHeading audit pull request
 */
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  expect,
  test,
  type Locator,
  type Page,
} from '@astryxdesign/a11y-spec/playwright';
import {
  checkAxe,
  type CheckAxeOptions,
  waitForSettledPage,
} from '@astryxdesign/a11y-spec/axe';
import {holdMotionStill} from '@astryxdesign/a11y-spec/chromium';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';
import {resetAuditEvidence} from '@astryxdesign/a11y-spec/evidence';

const EVIDENCE = path.resolve('test-results/side-nav-heading-audit-evidence');
const LINK_STORY = 'core-sidenav--default';
const END_CONTENT_STORY = 'core-sidenav--header-end-content-action';
const LINKS_MENU_STORY = 'core-sidenav--suite-header';
const APP_SHELL_STORY = 'core-sidenav--suite-header-in-app-shell';
const MENU_STORY = 'core-sidenav--with-header-menu-items';
const COLLAPSIBLE_STORY = 'core-sidenav--collapsible-sidebar';
const COLLAPSED_MENU_STORY = 'core-sidenav--collapsed-header-menu';

type Mode = 'light' | 'dark';
/**
 * Every case runs in the Storybook default theme. The links-menu case also
 * runs, left to right only, in butter and gothic: butter's suite line is the
 * shortest (stone's matches it), and gothic's misses by the least. The
 * phone top-bar case runs in matcha, whose suite link has the spacing there
 * (y2k's matches it).
 */
type Theme = 'neutral' | 'butter' | 'gothic' | 'matcha';
type Direction = 'ltr' | 'rtl';
type Viewport = {width: number; height: number};
type Check = (condition: boolean, message: string) => void;
type FrameSink = (state: string, observed: unknown) => Promise<void>;

type AuditCase = {
  key: string;
  group: string;
  story: string;
  mode: Mode;
  theme: Theme;
  direction: Direction;
  viewport: Viewport;
  run: (page: Page, check: Check, frame: FrameSink) => Promise<void>;
};

const DESKTOP = {width: 900, height: 700};
const PHONE = {width: 390, height: 800};
const TARGET = '.astryx-side-nav-heading';

/**
 * Known axe violations, each excepted only inside its selector and kept in
 * the receipt with its reason. Any other violation fails.
 */
/** The open menu's heading button: the button just before the menu. */
const MENU_HEADING_BUTTON = '[popover] button:has(+ [role="menu"])';

const KNOWN: {
  story: string;
  rule: string;
  within: string;
  reason: string;
}[] = [
  {
    story: LINKS_MENU_STORY,
    rule: 'nested-interactive',
    within: MENU_HEADING_BUTTON,
    reason:
      'Recorded gap: the open menu heading button repeats the heading links.',
  },
  {
    story: LINKS_MENU_STORY,
    rule: 'target-size',
    within: `${TARGET} .astryx-link`,
    reason:
      'axe measures the suite link box, not its hit layer; checkTargetSpacing measures the hit regions.',
  },
];

/** axe options: a KNOWN failure of `story` is excused with its reason. */
function axeOptions(page: Page, story: string): CheckAxeOptions {
  return {
    except: async ({rule, target}) => {
      const known = KNOWN.find(
        item => item.story === story && item.rule === rule,
      );
      const isKnown =
        known != null &&
        (await page.evaluate(
          ([selector, within]) =>
            document.querySelector(selector)?.closest(within) != null,
          [target, known.within] as const,
        ));
      return isKnown ? known.reason : false;
    },
  };
}

test.describe.configure({retries: 0});

let OUTPUT = EVIDENCE;
let server: StaticServer;
let checkoutSha: string;
let storybookSha: string;

/** The part of Storybook's preview this spec reads: the story render's phase. */
interface StorybookPreviewWindow extends Window {
  __STORYBOOK_PREVIEW__?: {currentRender?: {phase?: string}};
}

async function settle(page: Page) {
  await holdMotionStill(page);
  // holdMotionStill stops CSS motion only. The Reduce Motion cross-fade runs
  // on the Web Animations API with a copy of the part, so wait until each
  // finite animation ends and its copy is gone. An infinite animation is not
  // waited for, and a finite one that runs past 2 s fails the audit.
  await page.evaluate(async () => {
    const running = document
      .getAnimations()
      .filter(animation =>
        Number.isFinite(Number(animation.effect?.getComputedTiming().endTime)),
      )
      .map(async animation => animation.finished.catch(() => undefined));
    const limit = new Promise<never>((_, reject) => {
      setTimeout(() => {
        reject(new Error('settle: an animation still runs after 2 s'));
      }, 2000);
    });
    await Promise.race([Promise.all(running), limit]);
  });
  await page.evaluate(async () => document.fonts.ready);
  await page.evaluate(
    async () =>
      new Promise<void>(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}

async function pageSensors(page: Page) {
  return page.evaluate(() => {
    const root = document.querySelector('#storybook-root .astryx-side-nav');
    return {
      mode:
        document.documentElement.getAttribute('data-theme') ??
        document.documentElement.style.getPropertyValue('color-scheme'),
      direction: root == null ? null : getComputedStyle(root).direction,
      theme: document
        .querySelector('[data-astryx-theme]')
        ?.getAttribute('data-astryx-theme'),
      viewport: {width: innerWidth, height: innerHeight},
      dpr: devicePixelRatio,
      fonts: document.fonts.status,
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
      forcedColors: matchMedia('(forced-colors: active)').matches,
      storybookError: document.body.classList.contains('sb-show-errordisplay'),
    };
  });
}

/** The heading block: its target count, interactive parts and geometry. */
async function readHeading(page: Page) {
  return page.evaluate(selector => {
    const blocks = [...document.querySelectorAll(selector)].filter(block =>
      block.checkVisibility(),
    );
    const block = blocks[0] ?? null;
    const rect = block?.getBoundingClientRect();
    const name = (element: Element) =>
      element.getAttribute('aria-label') ?? (element.textContent ?? '').trim();
    const parts =
      block == null
        ? []
        : [
            ...(block.matches('a, button') ? [block] : []),
            ...block.querySelectorAll('a, button'),
          ].map(element => ({
            tag: element.tagName.toLowerCase(),
            name: name(element),
            inLink: element.parentElement?.closest('a') != null,
          }));
    const iconRect = block
      ?.querySelector('.astryx-nav-icon')
      ?.getBoundingClientRect();
    return {
      count: blocks.length,
      // Text the block shows, apart from accessible names.
      text: (block?.textContent ?? '').trim(),
      icon:
        iconRect == null ? null : {left: iconRect.left, right: iconRect.right},
      tag: block?.tagName.toLowerCase() ?? null,
      box:
        rect == null
          ? null
          : {
              left: rect.left,
              right: rect.right,
              top: rect.top,
              bottom: rect.bottom,
              width: rect.width,
              height: rect.height,
            },
      parts,
    };
  }, TARGET);
}

type Heading = Awaited<ReturnType<typeof readHeading>>;

/** The open heading popover and its menu. */
async function readMenu(page: Page) {
  return page.evaluate(() => {
    // The heading tooltip is a popover too, so pick the one with the menu.
    const popover = [...document.querySelectorAll('[popover]')].find(
      element =>
        element.matches(':popover-open') &&
        element.querySelector('[role="menu"]') != null,
    );
    const iconRect = popover
      ?.querySelector('.astryx-nav-icon')
      ?.getBoundingClientRect();
    const menu = popover?.querySelector('[role="menu"]') ?? null;
    const rect = popover?.getBoundingClientRect();
    const active = document.activeElement;
    return {
      open: popover != null,
      dialog: popover?.closest('[role="dialog"], [aria-modal="true"]') != null,
      menuName: menu?.getAttribute('aria-label') ?? null,
      buttonsInMenu: menu?.querySelectorAll('button:not([role])').length ?? 0,
      items: [...(menu?.querySelectorAll('[role="menuitem"]') ?? [])].map(
        item => (item.textContent ?? '').trim(),
      ),
      focused:
        active == null
          ? null
          : {
              role: active.getAttribute('role'),
              name:
                active.getAttribute('aria-label') ??
                (active.textContent ?? '').trim(),
            },
      box:
        rect == null
          ? null
          : {
              left: rect.left,
              right: rect.right,
              top: rect.top,
              bottom: rect.bottom,
            },
      icon:
        iconRect == null ? null : {left: iconRect.left, right: iconRect.right},
    };
  });
}

function checkOneTarget(check: Check, heading: Heading) {
  check(heading.count === 1, `${heading.count} visible heading targets`);
}

function partNamed(heading: Heading, tag: string, name: RegExp) {
  return heading.parts.filter(part => part.tag === tag && name.test(part.name));
}

async function focusOutline(target: Locator) {
  return target.evaluate(element => {
    const style = getComputedStyle(element);
    return {
      focusVisible: element.matches(':focus-visible'),
      style: style.outlineStyle,
      width: style.outlineWidth,
    };
  });
}

/** Tab from the page start until the locator holds focus. */
async function tabTo(page: Page, target: Locator) {
  await page.locator('body').focus();
  for (let step = 0; step < 40; step++) {
    await page.keyboard.press('Tab');
    if (await target.evaluate(node => node === document.activeElement)) {
      return true;
    }
  }
  return false;
}

async function checkFocusRing(
  page: Page,
  check: Check,
  target: Locator,
  label: string,
) {
  check(await tabTo(page, target), `Tab never reaches ${label}`);
  const ring = await focusOutline(target);
  check(
    ring.focusVisible &&
      ring.style !== 'none' &&
      Number.parseFloat(ring.width) >= 2,
    `${label} focus ring ${ring.style} ${ring.width}`,
  );
  return ring;
}

/**
 * The suite link is shorter than 24 px in these themes, and its 24 px circle
 * meets the heading link: a recorded gap in `component:SideNavHeading` AR3.
 */
const TARGET_SPACING_GAP: Theme[] = ['butter', 'gothic'];

/**
 * WCAG 2.2 SC 2.5.8 for every link and button in the heading. A point is
 * sampled every 0.25 px down and 1 px across the heading, and each target's
 * hit region is the box of the points that land on it, so a pseudo-element
 * hit layer and the rail's clipping count as a pointer sees them. A target
 * under 24 px passes only if a 24 px circle centred on its region meets no
 * other target's region and no other undersized target's circle.
 */
async function checkTargetSpacing(page: Page, check: Check, theme: Theme) {
  const result = await page.locator(TARGET).evaluate(root => {
    const near = root.getBoundingClientRect();
    const targets = Array.from(
      document.querySelectorAll<HTMLElement>('a[href], button'),
    ).filter(element => {
      const box = element.getBoundingClientRect();
      return (
        box.width > 0 &&
        box.bottom > near.top - 40 &&
        box.top < near.bottom + 40
      );
    });
    const regions = new Map<
      HTMLElement,
      {left: number; top: number; right: number; bottom: number}
    >();
    for (let y = near.top - 30; y < near.bottom + 30; y += 0.25) {
      for (let x = near.left - 30; x < near.right + 30; x += 1) {
        const hit = document.elementFromPoint(x, y);
        const target = hit && targets.find(element => element.contains(hit));
        if (!target) {
          continue;
        }
        const region = regions.get(target) ?? {
          left: x,
          top: y,
          right: x,
          bottom: y,
        };
        region.left = Math.min(region.left, x);
        region.top = Math.min(region.top, y);
        region.right = Math.max(region.right, x + 1);
        region.bottom = Math.max(region.bottom, y + 0.25);
        regions.set(target, region);
      }
    }
    const items = Array.from(regions, ([element, region]) => ({
      name: `${element.tagName.toLowerCase()} "${(
        element.getAttribute('aria-label') ??
        element.textContent ??
        ''
      ).trim()}"`,
      ...region,
      width: region.right - region.left,
      height: region.bottom - region.top,
    }));
    const isUndersized = (item: (typeof items)[number]) =>
      item.width < 24 || item.height < 24;
    const centre = (item: (typeof items)[number]) => ({
      x: (item.left + item.right) / 2,
      y: (item.top + item.bottom) / 2,
    });
    return items.map(item => {
      if (!isUndersized(item)) {
        return {
          name: item.name,
          width: item.width,
          height: item.height,
          meets: [],
        };
      }
      const {x, y} = centre(item);
      const meets = items
        .filter(other => other !== item)
        .filter(other => {
          const nearestX = Math.max(other.left, Math.min(x, other.right));
          const nearestY = Math.max(other.top, Math.min(y, other.bottom));
          const toRegion = Math.hypot(nearestX - x, nearestY - y);
          const otherCentre = centre(other);
          const toCircle = Math.hypot(otherCentre.x - x, otherCentre.y - y);
          return toRegion < 12 || (isUndersized(other) && toCircle < 24);
        })
        .map(other => other.name);
      return {name: item.name, width: item.width, height: item.height, meets};
    });
  });
  const failures = result.filter(item => item.meets.length > 0);
  if (TARGET_SPACING_GAP.includes(theme)) {
    // The recorded gap, exactly: only the suite link misses, and only
    // against the heading link.
    check(
      failures.length === 1 &&
        failures[0].name.includes('Suite Name') &&
        failures[0].meets.length === 1 &&
        failures[0].meets[0].includes('Product Name') &&
        !failures[0].meets[0].startsWith('button'),
      `target spacing differs from the recorded ${theme} gap: ${JSON.stringify(result)}`,
    );
  } else {
    check(
      failures.length === 0,
      `targets under 24 px fail WCAG 2.2 2.5.8 spacing: ${JSON.stringify(failures)}`,
    );
  }
  return result;
}

/** Start edge of a box in the given direction. */
function startEdge(
  box: {left: number; right: number},
  direction: Direction,
): number {
  return direction === 'ltr' ? box.left : box.right;
}

/**
 * Right after a collapse starts, while the Reduce Motion cross-fade shows a
 * copy of the old rail: the copy is hidden from assistive technology and
 * takes no focus, so the page still has the navigation landmarks it had. On
 * a runner fast enough that the 200 ms fade ended before this reads the
 * page, there is no copy to check: it says so and checks nothing.
 */
async function checkMidFade(
  page: Page,
  check: Check,
  landmarks: number,
): Promise<string> {
  const fade = await page.evaluate(() => {
    const copies = [
      ...document.querySelectorAll<HTMLElement>('.astryx-side-nav'),
    ].filter(nav => nav.closest('[inert]') != null);
    const focusable = copies.flatMap(copy => [
      ...copy.querySelectorAll<HTMLElement>(
        'a[href], button, input, select, textarea, [tabindex]',
      ),
    ]);
    for (const node of focusable) {
      node.focus();
    }
    return {
      copies: copies.length,
      hidden: copies.every(
        copy => copy.closest('[aria-hidden="true"]') != null,
      ),
      focusTaken: focusable.some(node => node === document.activeElement),
    };
  });
  if (fade.copies === 0) {
    return 'fade ended before check';
  }
  const during = await page.getByRole('navigation').count();
  check(fade.hidden, 'the cross-fade copy is not aria-hidden');
  check(!fade.focusTaken, 'the cross-fade copy takes focus');
  check(
    during === landmarks,
    `${during} navigation landmarks mid-fade (was ${landmarks})`,
  );
  return 'checked';
}

const cases: AuditCase[] = [];

for (const mode of ['light', 'dark'] as const) {
  for (const direction of ['ltr', 'rtl'] as const) {
    const base = {
      mode,
      theme: 'neutral' as const,
      direction,
      viewport: DESKTOP,
    };

    cases.push({
      ...base,
      key: `link__${mode}__${direction}`,
      group: 'link',
      story: LINK_STORY,
      run: async (page, check, frame) => {
        const heading = await readHeading(page);
        checkOneTarget(check, heading);
        check(heading.tag === 'a', `whole-heading link is a ${heading.tag}`);
        const link = page.locator(TARGET);
        const paint = async () =>
          link.evaluate(element => getComputedStyle(element).backgroundColor);
        const rest = await paint();
        await link.hover();
        await settle(page);
        // The whole-heading link paints no hover of its own; the frame records
        // what a pointer sees.
        const hover = await paint();
        await frame('hover', {heading, rest, hover});
        // Press, then release away from the link so nothing navigates.
        await page.mouse.down();
        await settle(page);
        await frame('pressed', {pressed: await paint()});
        await page.mouse.move(0, 0);
        await page.mouse.up();
        await page.locator('body').focus();
        const ring = await checkFocusRing(page, check, link, 'heading link');
        const axe = await checkAxe(page, check, axeOptions(page, LINK_STORY));
        await frame('focus-visible', {heading, ring, axe});
      },
    });

    cases.push({
      ...base,
      key: `end-content__${mode}__${direction}`,
      group: 'end-content',
      story: END_CONTENT_STORY,
      run: async (page, check, frame) => {
        const heading = await readHeading(page);
        checkOneTarget(check, heading);
        const action = heading.parts.find(part => part.name === 'Create');
        check(action != null, 'end content action missing');
        check(action?.inLink === false, 'end content is inside the link');
        check(
          partNamed(heading, 'a', /My App/).length === 1,
          'heading link missing',
        );
        const axe = await checkAxe(
          page,
          check,
          axeOptions(page, END_CONTENT_STORY),
        );
        await frame('rest', {heading, axe});
      },
    });

    const linksMenuThemes: Theme[] =
      mode === 'light' && direction === 'ltr'
        ? ['neutral', 'butter', 'gothic']
        : ['neutral'];
    if (mode === 'light' && direction === 'ltr') {
      cases.push({
        ...base,
        theme: 'matcha',
        viewport: PHONE,
        key: `links-menu-app-shell__matcha__${mode}__${direction}`,
        group: 'links-menu',
        story: APP_SHELL_STORY,
        run: async (page, check, frame) => {
          // In the top bar the suite link's hit layer cannot grow upward, so
          // its region must not grow into the heading row either.
          const targetSpacing = await checkTargetSpacing(page, check, 'matcha');
          await frame('rest', {targetSpacing});
        },
      });
    }
    for (const theme of linksMenuThemes) {
      cases.push({
        ...base,
        theme,
        key:
          theme === 'neutral'
            ? `links-menu__${mode}__${direction}`
            : `links-menu__${theme}__${mode}__${direction}`,
        group: 'links-menu',
        story: LINKS_MENU_STORY,
        run: async (page, check, frame) => {
          const heading = await readHeading(page);
          checkOneTarget(check, heading);
          check(
            partNamed(heading, 'a', /^Suite Name$/).length === 1,
            'suite link missing',
          );
          check(
            partNamed(heading, 'a', /^Product Name$/).length === 2,
            'icon link and heading link must both be named by the heading',
          );
          const chevrons = partNamed(heading, 'button', /Product Name/);
          check(
            chevrons.length === 1,
            `chevron name must contain the heading: ${JSON.stringify(heading.parts)}`,
          );
          const axe = await checkAxe(
            page,
            check,
            axeOptions(page, LINKS_MENU_STORY),
          );
          const targetSpacing = await checkTargetSpacing(page, check, theme);
          await frame('rest', {heading, axe, targetSpacing});

          const chevron = page
            .locator(TARGET)
            .getByRole('button', {name: /Product Name/});
          const ring = await checkFocusRing(page, check, chevron, 'chevron');
          await frame('chevron-focus-visible', {ring});
          await page.keyboard.press('Enter');
          await settle(page);
          const menu = await readMenu(page);
          check(menu.open, 'Enter on the chevron does not open the menu');
          check(!menu.dialog, 'menu is wrapped in a dialog');
          check(menu.menuName === 'Product Name', `menu name ${menu.menuName}`);
          const openAxe = await checkAxe(
            page,
            check,
            axeOptions(page, LINKS_MENU_STORY),
          );
          await frame('open', {menu, axe: openAxe});
          await page.keyboard.press('Escape');
          await settle(page);
          check(!(await readMenu(page)).open, 'Escape does not close the menu');
          check(
            await chevron.evaluate(node => node === document.activeElement),
            'Escape does not return focus to the chevron',
          );
        },
      });
    }

    cases.push({
      ...base,
      key: `menu__${mode}__${direction}`,
      group: 'menu',
      story: MENU_STORY,
      run: async (page, check, frame) => {
        const heading = await readHeading(page);
        checkOneTarget(check, heading);
        check(
          heading.parts.filter(part => part.tag === 'a').length === 0,
          'whole trigger has a link',
        );
        const chevron = page
          .locator(TARGET)
          .getByRole('button', {name: /Product Name/});
        check((await chevron.count()) === 1, 'named chevron missing');
        const axe = await checkAxe(page, check, axeOptions(page, MENU_STORY));
        await frame('rest', {heading, axe});

        const ring = await checkFocusRing(page, check, chevron, 'chevron');
        await page.keyboard.press('Enter');
        await settle(page);
        const menu = await readMenu(page);
        check(menu.open, 'Enter on the chevron does not open the menu');
        check(!menu.dialog, 'menu is wrapped in a dialog');
        check(menu.menuName === 'Product Name', `menu name ${menu.menuName}`);
        check(menu.buttonsInMenu === 0, 'a plain button sits inside the menu');
        check(
          menu.focused?.role === 'menuitem' &&
            menu.focused.name === menu.items[0],
          `focus after Enter ${JSON.stringify(menu.focused)}`,
        );
        // The panel overlaps the block, so its heading row sits on the
        // block's own: the two icons share their inline start.
        check(
          menu.icon != null &&
            heading.icon != null &&
            Math.abs(
              startEdge(menu.icon, direction) -
                startEdge(heading.icon, direction),
            ) <= 2,
          `menu not aligned to the block's start: ${JSON.stringify({menu: menu.icon, block: heading.icon})}`,
        );
        check(
          menu.box != null &&
            heading.box != null &&
            menu.box.top < heading.box.bottom,
          'expanded menu does not overlap the block',
        );
        const openAxe = await checkAxe(
          page,
          check,
          axeOptions(page, MENU_STORY),
        );
        await frame('open', {menu, ring, axe: openAxe});
        await page.keyboard.press('Escape');
        await settle(page);
        check(!(await readMenu(page)).open, 'Escape does not close the menu');
        check(
          await chevron.evaluate(node => node === document.activeElement),
          'Escape does not return focus to the chevron',
        );
      },
    });

    cases.push({
      ...base,
      key: `collapsed-link__${mode}__${direction}`,
      group: 'collapsed-link',
      story: COLLAPSIBLE_STORY,
      run: async (page, check, frame) => {
        const landmarks = await page.getByRole('navigation').count();
        await page.getByRole('button', {name: 'Collapse sidebar'}).click();
        const midFade = await checkMidFade(page, check, landmarks);
        await page.mouse.move(0, 0);
        await settle(page);
        const heading = await readHeading(page);
        checkOneTarget(check, heading);
        check(
          heading.tag === 'a' && heading.parts[0]?.name === 'My App',
          `collapsed heading ${JSON.stringify(heading)}`,
        );
        check(heading.text === '', `collapsed link shows "${heading.text}"`);
        const axe = await checkAxe(
          page,
          check,
          axeOptions(page, COLLAPSIBLE_STORY),
        );
        await frame('collapsed', {heading, axe, midFade});
      },
    });

    cases.push({
      ...base,
      key: `collapsed-menu__${mode}__${direction}`,
      group: 'collapsed-menu',
      story: COLLAPSED_MENU_STORY,
      run: async (page, check, frame) => {
        const heading = await readHeading(page);
        checkOneTarget(check, heading);
        check(
          heading.tag === 'button' && heading.parts[0]?.name === 'Product Name',
          `collapsed trigger ${JSON.stringify(heading)}`,
        );
        check(heading.text === '', `collapsed trigger shows "${heading.text}"`);
        const axe = await checkAxe(
          page,
          check,
          axeOptions(page, COLLAPSED_MENU_STORY),
        );
        await frame('rest', {heading, axe});

        const trigger = page.locator(TARGET);
        const ring = await checkFocusRing(page, check, trigger, 'trigger');
        await settle(page);
        // The trigger's tooltip opens on this focus; its code may still load.
        await waitForSettledPage(page, {open: '[role="tooltip"]'});
        const tooltip = await page.evaluate(() => {
          // The rail's items have tooltips too; take the visible heading one.
          const tip = [...document.querySelectorAll('[role="tooltip"]')].find(
            element =>
              element.checkVisibility() &&
              (element.textContent ?? '').trim() === 'Product Name',
          );
          const rect = tip?.getBoundingClientRect();
          return tip == null || rect == null || rect.width === 0
            ? null
            : {
                text: (tip.textContent ?? '').trim(),
                left: rect.left,
                right: rect.right,
              };
        });
        check(tooltip?.text === 'Product Name', `tooltip ${tooltip?.text}`);
        check(
          tooltip != null &&
            heading.box != null &&
            (direction === 'ltr'
              ? tooltip.left >= heading.box.right - 1
              : tooltip.right <= heading.box.left + 1),
          `tooltip not at the inline end: ${JSON.stringify({tooltip, trigger: heading.box})}`,
        );
        await frame('focus-visible', {ring, tooltip});

        await page.keyboard.press('Enter');
        await settle(page);
        const menu = await readMenu(page);
        check(
          menu.open,
          'Enter on the collapsed trigger does not open the menu',
        );
        check(menu.menuName === 'Product Name', `menu name ${menu.menuName}`);
        check(
          menu.focused?.role === 'menuitem',
          `focus after Enter ${JSON.stringify(menu.focused)}`,
        );
        const openAxe = await checkAxe(
          page,
          check,
          axeOptions(page, COLLAPSED_MENU_STORY),
        );
        await frame('open', {menu, axe: openAxe});
        await page.keyboard.press('Enter');
        await settle(page);
        check(
          !(await readMenu(page)).open,
          'choosing an item does not close the collapsed menu',
        );
      },
    });
  }
}

test.beforeAll(async () => {
  OUTPUT = resetAuditEvidence(EVIDENCE, test.info());
  checkoutSha = execFileSync('git', ['rev-parse', 'HEAD'], {
    encoding: 'utf8',
  }).trim();
  const expected = process.env.ASTRYX_HEAD_SHA;
  if (expected && expected !== checkoutSha) {
    throw new Error(
      `checkout ${checkoutSha} does not match expected head ${expected}`,
    );
  }
  server = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
  const response = await fetch(`${server.origin}/astryx-build-sha.txt`);
  if (!response.ok) {
    throw new Error(`Storybook build has no SHA stamp (${response.status})`);
  }
  storybookSha = (await response.text()).trim();
  if (storybookSha !== checkoutSha) {
    throw new Error(
      `Storybook ${storybookSha} does not match checkout ${checkoutSha}`,
    );
  }
});

test.afterAll(async () => {
  await server?.close();
});

async function runCase(page: Page, item: AuditCase) {
  await page.setViewportSize(item.viewport);
  // The pointer position survives navigation; park it so it cannot hover the
  // next story.
  await page.mouse.move(0, 0);
  await page.emulateMedia({
    colorScheme: item.mode,
    reducedMotion: 'reduce',
    forcedColors: 'none',
  });
  const pageErrors: string[] = [];
  const onError = (error: Error) => pageErrors.push(String(error));
  page.on('pageerror', onError);
  const url = `${server.origin}/iframe.html?id=${item.story}&viewMode=story&globals=colorMode:${item.mode};astryxTheme:${item.theme};direction:${item.direction}`;
  const failures: string[] = [];
  const check: Check = (condition, message) => {
    if (!condition) {
      failures.push(message);
    }
  };
  let sensors: Awaited<ReturnType<typeof pageSensors>> | null = null;
  const frames: {
    state: string;
    observed: unknown;
    file: string;
    sha256: string;
  }[] = [];
  const frame: FrameSink = async (state, observed) => {
    // An open layer renders outside the story root, so the frame covers it.
    const clip = await page.evaluate(() => {
      const boxes = [
        document.querySelector('#storybook-root'),
        ...document.querySelectorAll('[popover]:popover-open'),
      ]
        .filter(element => element != null)
        .map(element => element.getBoundingClientRect())
        .filter(box => box.width > 0 && box.height > 0);
      const left = Math.max(0, Math.min(...boxes.map(box => box.left)) - 8);
      const top = Math.max(0, Math.min(...boxes.map(box => box.top)) - 8);
      const right = Math.min(
        innerWidth,
        Math.max(...boxes.map(box => box.right)) + 8,
      );
      const bottom = Math.min(
        innerHeight,
        Math.max(...boxes.map(box => box.bottom)) + 8,
      );
      return {x: left, y: top, width: right - left, height: bottom - top};
    });
    const screenshot = await page.screenshot({clip, animations: 'disabled'});
    const file = `${item.key}__${state}.png`;
    fs.writeFileSync(path.join(OUTPUT, file), screenshot);
    frames.push({
      state,
      observed,
      file,
      sha256: createHash('sha256').update(screenshot).digest('hex'),
    });
  };
  try {
    await page.goto(url, {waitUntil: 'load'});
    // A missing story fails this receipt instead of stalling the group.
    await page
      .locator('#storybook-root .astryx-side-nav')
      .first()
      .waitFor({timeout: 15_000});
    await page.waitForFunction(
      () =>
        (window as StorybookPreviewWindow).__STORYBOOK_PREVIEW__?.currentRender
          ?.phase === 'finished',
    );
    await settle(page);
    sensors = await pageSensors(page);
    check(!sensors.storybookError, 'storybook error display');
    check(sensors.mode === item.mode, `mode ${sensors.mode}`);
    check(sensors.theme === item.theme, `theme ${sensors.theme}`);
    check(
      sensors.direction === item.direction,
      `direction ${sensors.direction}`,
    );
    check(sensors.dpr === 2, `dpr ${sensors.dpr}`);
    check(sensors.fonts === 'loaded', `fonts ${sensors.fonts}`);
    check(sensors.reducedMotion, `reduced motion ${sensors.reducedMotion}`);
    check(!sensors.forcedColors, `forced colors ${sensors.forcedColors}`);
    await item.run(page, check, frame);
  } catch (error) {
    check(false, `run threw: ${String(error)}`);
  }
  page.off('pageerror', onError);
  check(pageErrors.length === 0, `page errors: ${pageErrors.join(' | ')}`);
  const receipt = {
    component: 'SideNavHeading',
    build: storybookSha,
    checkout: checkoutSha,
    story: item.story,
    mode: item.mode,
    theme: item.theme,
    direction: item.direction,
    viewport: item.viewport,
    reducedMotion: 'reduce',
    forcedColors: false,
    sensors,
    pageErrors,
    frames,
    passed: failures.length === 0,
    failures,
  };
  fs.writeFileSync(
    path.join(OUTPUT, `${item.key}.json`),
    `${JSON.stringify(receipt, null, 2)}\n`,
  );
  return failures.map(failure => `${item.key}: ${failure}`);
}

for (const group of [...new Set(cases.map(item => item.group))]) {
  test(group, async ({browser}) => {
    test.setTimeout(240_000);
    const context = await browser.newContext({deviceScaleFactor: 2});
    try {
      const page = await context.newPage();
      const failures: string[] = [];
      for (const item of cases.filter(c => c.group === group)) {
        failures.push(...(await runCase(page, item)));
      }
      expect(failures).toEqual([]);
    } finally {
      await context.close();
    }
  });
}
