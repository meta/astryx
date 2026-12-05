// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y release-only

/**
 * @file Dialog.reduced-motion.a11y.browser.spec.ts
 * @input Built Dialog and AlertDialog stories in Chromium and WebKit, with
 *   reduced motion emulated and a coarse (touch) or fine (mouse) pointer
 * @output Browser evidence for docs/design/reduced-motion.md: on a touch
 *   screen the dialog's entrance is an opacity-only cross-fade of 200 ms or
 *   less (DR1, DR2); with a mouse it appears at once (DR3)
 * @position Cross-browser proof; jsdom computes no CSS animations.
 *
 * The checks are the record's Verification rows: the animations the browser
 * runs on the dialog as it opens, read when each starts (`animationstart`),
 * so a short cross-fade is caught however late the test looks. When a loaded
 * machine runs the listener after a short fade has already finished, the
 * fade is read from its `@keyframes` rule and the computed animation
 * longhands instead of the live Animation. A script animation, such as the
 * touch motion's, is read as its script starts it.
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

interface Case {
  story: string;
  opener: string;
  /** The dialog's role and name once open. */
  role: 'dialog' | 'alertdialog';
  name: string;
}

const cases: Case[] = [
  {
    story: 'core-dialog--default',
    opener: 'Open Modal',
    role: 'dialog',
    name: 'Modal Title',
  },
  {
    story: 'core-dialog--fullscreen',
    opener: 'Open Fullscreen Modal',
    role: 'dialog',
    name: 'Fullscreen Modal',
  },
  {
    story: 'core-alertdialog--delete',
    opener: 'Delete item',
    role: 'alertdialog',
    name: 'Delete item?',
  },
];

interface Entrance {
  /**
   * Each animation the dialog ran as it opened, read when it started. Its
   * duration runs until its last change of value.
   */
  animations: {properties: string[]; durationMs: number; delayMs: number}[];
  /** The dialog's computed opacity at the first frame after it opened. */
  firstFrameOpacity: number;
}

/**
 * Opens the story's dialog and returns the animations the browser ran on it,
 * each read as it started, plus its opacity at the first frame after opening.
 */
async function openDialog(
  page: Page,
  {story, opener, role, name}: Case,
): Promise<Entrance> {
  await page.goto(`${storybook.origin}/iframe.html?id=${story}&viewMode=story`);
  await page.getByRole('button', {name: opener}).waitFor();
  await page.evaluate(() => {
    const seen: Entrance['animations'] = [];
    (window as unknown as {__entrance: typeof seen}).__entrance = seen;

    /** Reads the animation an `animationstart` names without a live Animation. */
    function entranceFromEvent(
      {animationName}: AnimationEvent,
      target: Element,
    ): Entrance['animations'][number] {
      const style = getComputedStyle(target);
      const names = style.animationName.split(',').map(name => name.trim());
      const index = Math.max(0, names.indexOf(animationName));
      // Computed animation longhands repeat their list to match the names.
      const at = (list: string) => {
        const values = list.split(',');
        return (values[index % values.length] ?? '').trim();
      };
      const toMs = (time: string) =>
        time.endsWith('ms') ? parseFloat(time) : parseFloat(time) * 1000;
      const properties = new Set<string>();
      const visit = (rules: CSSRuleList) => {
        for (const rule of Array.from(rules)) {
          if (rule instanceof CSSKeyframesRule) {
            if (rule.name !== animationName) {
              continue;
            }
            for (const frame of Array.from(rule.cssRules)) {
              const declarations = (frame as CSSKeyframeRule).style;
              for (let i = 0; i < declarations.length; i++) {
                // getKeyframes() names properties in camelCase; match it.
                properties.add(
                  declarations[i].replace(/-([a-z])/g, (_, letter: string) =>
                    letter.toUpperCase(),
                  ),
                );
              }
            }
          } else if ('cssRules' in rule) {
            visit((rule as CSSGroupingRule).cssRules);
          }
        }
      };
      for (const sheet of Array.from(document.styleSheets)) {
        visit(sheet.cssRules);
      }
      return {
        properties: [...properties].sort(),
        durationMs: toMs(at(style.animationDuration)),
        delayMs: toMs(at(style.animationDelay)),
      };
    }

    /**
     * Reads a live animation's animated properties and timing. Its duration
     * ends at its last change: keyframes that only hold the end value, as
     * the animator's do, change nothing.
     */
    function entranceOf(animation: Animation): Entrance['animations'][number] {
      const effect = animation.effect as KeyframeEffect;
      const timing = effect.getComputedTiming();
      const keyframes = effect.getKeyframes();
      const properties = new Set<string>();
      for (const keyframe of keyframes) {
        for (const key of Object.keys(keyframe)) {
          if (
            !['offset', 'computedOffset', 'easing', 'composite'].includes(key)
          ) {
            properties.add(key);
          }
        }
      }
      const last = keyframes[keyframes.length - 1];
      const holdsEnd = (keyframe: ComputedKeyframe) =>
        [...properties].every(key => keyframe[key] === last[key]);
      let changesUntil = 1;
      for (let i = keyframes.length - 2; i >= 0; i -= 1) {
        if (!holdsEnd(keyframes[i])) {
          break;
        }
        changesUntil = keyframes[i].computedOffset;
      }
      return {
        properties: [...properties].sort(),
        durationMs: Number(timing.duration) * changesUntil,
        delayMs: timing.delay ?? 0,
      };
    }

    // A script animation fires no `animationstart`. Each one on the dialog,
    // its backdrop included, is read as the script starts it.
    const scripted = new WeakSet<Animation>();
    const noteScripted = (animation: Animation) => {
      const target = (animation.effect as KeyframeEffect | null)?.target;
      if (target?.tagName === 'DIALOG' && !scripted.has(animation)) {
        scripted.add(animation);
        seen.push(entranceOf(animation));
      }
    };
    document.addEventListener(
      'animationstart',
      event => {
        const target = event.target as Element;
        if (target.tagName !== 'DIALOG') {
          return;
        }
        const live = target.getAnimations();
        if (live.length === 0) {
          // On a busy machine a short entrance can finish before this
          // listener runs, and a finished animation is gone from
          // getAnimations(). The event still names it, so read it from its
          // @keyframes rule and the dialog's computed animation longhands.
          seen.push(entranceFromEvent(event, target));
          return;
        }
        for (const animation of live) {
          if (!scripted.has(animation)) {
            seen.push(entranceOf(animation));
          }
        }
      },
      true,
    );

    const animate = Element.prototype.animate;
    Element.prototype.animate = function (
      this: Element,
      ...args: Parameters<Element['animate']>
    ) {
      const animation = animate.apply(this, args);
      noteScripted(animation);
      return animation;
    };
    const play = Animation.prototype.play;
    Animation.prototype.play = function (this: Animation) {
      play.call(this);
      if (!(this instanceof CSSAnimation || this instanceof CSSTransition)) {
        noteScripted(this);
      }
    };
  });
  await page.getByRole('button', {name: opener}).click();
  const dialog = page.getByRole(role, {name});
  await expect(dialog).toBeVisible();
  const firstFrameOpacity = await dialog.evaluate(
    async element =>
      new Promise<number>(resolve => {
        requestAnimationFrame(() =>
          resolve(Number(getComputedStyle(element).opacity)),
        );
      }),
  );
  // Long enough for any entrance to have started and ended.
  await page.waitForTimeout(700);
  const animations = await page.evaluate(
    () =>
      (window as unknown as {__entrance: Entrance['animations']}).__entrance,
  );
  return {animations, firstFrameOpacity};
}

test.describe('with reduced motion on a touch screen (coarse pointer)', () => {
  test.use({hasTouch: true, isMobile: true});

  for (const dialogCase of cases) {
    test(`${dialogCase.story}: the dialog fades in where it lands, opacity only, in 200 ms or less (DR1, DR2)`, async ({
      page,
    }) => {
      await page.emulateMedia({reducedMotion: 'reduce'});
      expect(
        await page.evaluate(() => matchMedia('(pointer: coarse)').matches),
      ).toBe(true);
      const {animations} = await openDialog(page, dialogCase);
      // A cross-fade, not a change with no transition.
      expect(animations.length).toBeGreaterThan(0);
      for (const animation of animations) {
        expect(animation.properties).toEqual(['opacity']);
        expect(animation.delayMs + animation.durationMs).toBeLessThanOrEqual(
          200,
        );
      }
    });
  }
});

test.describe('with reduced motion and a mouse (fine pointer)', () => {
  for (const dialogCase of cases) {
    test(`${dialogCase.story}: the dialog fades in where it lands, opacity only, in 200 ms or less, as on a touch screen (DR3)`, async ({
      page,
    }) => {
      await page.emulateMedia({reducedMotion: 'reduce'});
      expect(
        await page.evaluate(() => matchMedia('(pointer: fine)').matches),
      ).toBe(true);
      const {animations} = await openDialog(page, dialogCase);
      expect(animations.length).toBeGreaterThan(0);
      for (const animation of animations) {
        expect(animation.properties).toEqual(['opacity']);
        expect(animation.delayMs + animation.durationMs).toBeLessThanOrEqual(
          200,
        );
      }
    });
  }
});

test.describe('without reduced motion on a touch screen', () => {
  test.use({hasTouch: true, isMobile: true});

  test('the standard dialog keeps its entrance: it rises and scales in as it fades', async ({
    page,
  }) => {
    await page.emulateMedia({reducedMotion: 'no-preference'});
    const {animations} = await openDialog(page, cases[0]);
    expect(animations).toHaveLength(1);
    expect(animations[0].properties).toEqual(['opacity', 'transform']);
    expect(animations[0].durationMs).toBeGreaterThan(200);
  });
});
