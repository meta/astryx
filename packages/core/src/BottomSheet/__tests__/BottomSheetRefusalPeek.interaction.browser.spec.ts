// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file BottomSheetRefusalPeek.interaction.browser.spec.ts
 * @input The built "Discard confirmation", "Discard confirmation: snap
 *   points" and "Stacked sheets: discard confirmation" BottomSheet stories,
 *   the Tokenizer and PowerSearch sheet stories, real touch input (Chromium
 *   CDP / WebKit's input command) and the interaction harness
 * @output Interaction and animation proofs for a sheet that asks before a
 *   close with `renderConfirmation`: the sheet waits at its peek while its
 *   confirmation asks, and a sheet with no changes closes without asking. A
 *   sheet with a peek detent waits there, one whose shortest stop is a
 *   working height and a short `hug` sheet wait a quarter in view, never
 *   less than the grab handle, and new snap points move the wait. A
 *   pull, a flick, Escape and a scrim tap each wait there, with a quarter of
 *   the fully open sheet in view, the grabber above the screen's edge and the
 *   scrim unchanged, under a finger and under a mouse. The move continues a swipe's
 *   release and starts from rest otherwise. Keep editing returns the sheet to
 *   its detent; Discard changes lets it leave from the peek. In a stack only
 *   the top sheet waits, the sheet beneath stays receded, and Discard changes
 *   reveals it. Under Reduce Motion the sheet never travels:
 *   on a touch screen it cross-fades, and under a mouse it changes at once.
 * @position Chromium and WebKit, on the phone profile of
 *   playwright.interaction.config.ts. `sampleRects` reads the panel's box on
 *   every frame, which includes the wait's `translate`.
 */

import {
  expect,
  test,
  type Locator,
  type Page,
} from '@astryxdesign/a11y-spec/playwright';
import {
  drag,
  flick,
  newFinePointerPage,
  openStory,
  sampleRects,
  touchDriver,
  waitForRest,
  withStorybook,
  type RectSample,
  type TouchDriver,
} from '@astryxdesign/interaction-harness';

const storybook = withStorybook(test);

// Layout rounding, not motion, CSS px.
const SAME_PX = 2;
// Reduce Motion's cross-fade lasts 200 ms (`design:reduced-motion` DR2). A
// sampled fade can span one more frame on each side.
const CROSS_FADE_MS = 200;
const FRAME_SLACK_MS = 50;

interface SheetFixture {
  readonly name: string;
  readonly story: string;
  /** The sheet dialog's accessible name. */
  readonly sheetLabel: string;
  /** The control that opens the sheet. */
  trigger(page: Page): Locator;
  /** One edit, so a dismissal asks before it discards the draft. */
  dirty(page: Page): Promise<void>;
  /** The control a portrait wait keeps above the screen's edge, if checked. */
  firstControl?(sheet: Locator): Locator;
}

const NOTE: SheetFixture = {
  name: 'BottomSheet',
  story: 'core-bottomsheet--discard-confirmation',
  sheetLabel: 'New note',
  trigger: page => page.getByRole('button', {name: 'Write a note'}),
  dirty: async page => {
    await page.getByRole('textbox', {name: 'Note'}).fill('Milk');
  },
};

const TOKENIZER: SheetFixture = {
  name: 'Tokenizer',
  story: 'core-tokenizer--sheet-presentation',
  sheetLabel: 'Tags',
  trigger: page => page.getByRole('button', {name: 'Tags'}),
  dirty: async page => {
    await page.getByRole('checkbox', {name: 'Tag 03'}).tap();
    await expect(page.getByRole('checkbox', {name: 'Tag 03'})).toHaveAttribute(
      'aria-checked',
      'true',
    );
  },
  firstControl: sheet => sheet.getByRole('textbox', {name: 'Search Tags'}),
};

const POWER_SEARCH: SheetFixture = {
  name: 'PowerSearch',
  story: 'core-powersearch--sheet-presentation',
  sheetLabel: 'Filters',
  trigger: page => page.locator('button[aria-haspopup="dialog"]').first(),
  dirty: async page => {
    const remove = page
      .getByRole('button', {name: /^Remove .* filter$/})
      .first();
    const name = (await remove.getAttribute('aria-label')) ?? '';
    await remove.tap();
    await expect(page.getByRole('button', {name})).toHaveCount(0);
  },
  firstControl: sheet => sheet.getByRole('heading', {name: 'Filters'}),
};

const sheetDialog = (page: Page, fixture: SheetFixture) =>
  page.locator(`dialog[aria-label="${fixture.sheetLabel}"]`);

/** The sheet's dialog while it is open; a sheet may unmount once closed. */
const openSheetDialog = (page: Page, fixture: SheetFixture) =>
  page.locator(`dialog[aria-label="${fixture.sheetLabel}"][open]`);

const panelOf = (page: Page, fixture: SheetFixture) =>
  sheetDialog(page, fixture).locator('.astryx-bottom-sheet').first();

const confirmation = (page: Page) =>
  page.getByRole('alertdialog', {name: 'Discard changes?'});

interface SheetReading {
  /** The panel's top, CSS px: its box includes the wait's translate. */
  readonly top: number;
  /** The grabber's band. */
  readonly grabberTop: number;
  readonly grabberBottom: number;
  readonly viewportHeight: number;
  /** The sheet dialog's `::backdrop` opacity, computed. */
  readonly scrim: number;
  /** Whether the sheet set `inert` or `aria-hidden` on its own dialog. */
  readonly hidesItself: boolean;
}

async function readSheet(
  page: Page,
  fixture: SheetFixture,
): Promise<SheetReading> {
  return sheetDialog(page, fixture).evaluate(node => {
    const dialog = node as HTMLDialogElement;
    const panel = dialog.querySelector<HTMLElement>('.astryx-bottom-sheet');
    const grabber = panel?.querySelector<HTMLElement>('[aria-hidden="true"]');
    if (panel == null || grabber == null) {
      throw new Error('no sheet panel or grabber');
    }
    const box = panel.getBoundingClientRect();
    const band = grabber.getBoundingClientRect();
    return {
      top: box.top,
      grabberTop: band.top,
      grabberBottom: band.bottom,
      viewportHeight: window.innerHeight,
      scrim: Number(getComputedStyle(dialog, '::backdrop').opacity),
      hidesItself:
        dialog.hasAttribute('inert') || dialog.hasAttribute('aria-hidden'),
    };
  });
}

/**
 * Where the sheet waits: a quarter of its fully open visible height in view,
 * never less than the grabber's band. None of these sheets has a peek detent.
 */
function waitTopFor(rest: SheetReading): number {
  const fullyOpen = rest.viewportHeight - rest.top;
  const band = rest.grabberBottom - rest.grabberTop;
  return rest.viewportHeight - Math.max(fullyOpen / 4, band);
}

interface OpenedSheet {
  readonly driver: TouchDriver | null;
  readonly panel: Locator;
  /** The sheet at rest, fully open, before the close is asked for. */
  readonly rest: SheetReading;
  readonly waitTop: number;
}

async function openDirtySheet(
  page: Page,
  fixture: SheetFixture,
  {touch = true}: {touch?: boolean} = {},
): Promise<OpenedSheet> {
  await openStory(page, storybook(), fixture.story);
  const driver = touch ? await touchDriver(page) : null;
  if (touch) {
    await fixture.trigger(page).tap();
  } else {
    await fixture.trigger(page).click();
  }
  const panel = panelOf(page, fixture);
  await expect(
    page.getByRole('dialog', {name: fixture.sheetLabel}),
  ).toBeVisible();
  await waitForRest(panel);
  await fixture.dirty(page);
  await waitForRest(panel);
  const rest = await readSheet(page, fixture);
  expect(rest.scrim).toBe(1);
  return {driver, panel, rest, waitTop: waitTopFor(rest)};
}

type ClosePath = 'pull' | 'flick' | 'escape' | 'scrim';

/** The grabber's centre, where a swipe starts. */
async function grabberPoint(page: Page, fixture: SheetFixture) {
  const reading = await readSheet(page, fixture);
  const box = await panelOf(page, fixture).boundingBox();
  if (box == null) {
    throw new Error('the sheet panel has no box');
  }
  return {
    x: Math.round(box.x + box.width / 2),
    y: Math.round((reading.grabberTop + reading.grabberBottom) / 2),
  };
}

/**
 * Asks to close the sheet by `path`; the changed draft asks first. Returns the
 * panel's top at the lift for a swipe.
 */
async function requestClose(
  page: Page,
  fixture: SheetFixture,
  opened: OpenedSheet,
  path: ClosePath,
): Promise<number | null> {
  const {driver, rest} = opened;
  if (path === 'pull' || path === 'flick') {
    if (driver == null) {
      throw new Error('a swipe needs the touch driver');
    }
    const from = await grabberPoint(page, fixture);
    const fullyOpen = rest.viewportHeight - rest.top;
    // A slow pull that rests before the lift, past halfway to closed (FR19),
    // or a flick at the lowest detent, which closes from any travel past the
    // drag's start.
    const script =
      path === 'pull'
        ? drag(
            from,
            {x: from.x, y: from.y + Math.round(fullyOpen * 0.66)},
            {durationMs: 400, hz: 60, restMs: 150},
          )
        : flick(from, {velocity: {x: 0, y: 2000}, durationMs: 80, hz: 120});
    let liftTop: number | null = null;
    await driver.play(script, {
      pacing: path === 'flick' ? 'spacing' : undefined,
      onEvent: async step => {
        if (step.type === 'touchMove') {
          liftTop = await panelOf(page, fixture).evaluate(
            element => element.getBoundingClientRect().top,
          );
        }
      },
    });
    return liftTop;
  }
  if (path === 'scrim') {
    const box = await panelOf(page, fixture).boundingBox();
    if (box == null) {
      throw new Error('the sheet panel has no box');
    }
    // The dialog above the panel is the scrim.
    await page.touchscreen.tap(
      Math.round(box.x + box.width / 2),
      Math.max(8, Math.round(box.y - 24)),
    );
    return null;
  }
  // A tooltip a focused control shows would take the press first (the
  // dismissal stack's order), so the press starts from the sheet's panel.
  await panelOf(page, fixture).focus();
  await expect(page.getByRole('tooltip')).toHaveCount(0);
  await page.keyboard.press('Escape');
  return null;
}

/** The frames in which the panel shows, in order. */
function shown(samples: ReadonlyArray<RectSample>): RectSample[] {
  return samples.filter(s => s.box != null && s.box.height > 0);
}

const topsOf = (samples: ReadonlyArray<RectSample>) =>
  samples.map(s => Math.round(s.box?.y ?? Number.NaN)).join(' ');

/** Checks the waiting sheet: its place, its grabber, its scrim. */
interface WaitingChecks {
  /**
   * The centered dialog covers neither the first control nor the grabber:
   * FR22 holds it in portrait at the default text size only.
   */
  readonly dialogClearsPeek?: boolean;
  /** The dialog whose backdrop paints the scrim: in a stack, the bottom one. */
  readonly scrimDialog?: Locator;
}

async function expectWaiting(
  page: Page,
  fixture: SheetFixture,
  opened: OpenedSheet,
  {dialogClearsPeek = true, scrimDialog}: WaitingChecks = {},
) {
  await expect(confirmation(page)).toBeVisible();
  await expect(page.getByRole('button', {name: 'Keep editing'})).toBeFocused();
  await waitForRest(opened.panel);
  const waiting = await readSheet(page, fixture);
  expect(
    Math.abs(waiting.top - opened.waitTop),
    `the sheet waits with its top at ${Math.round(waiting.top)} px; a quarter of its fully open height in view puts it at ${Math.round(opened.waitTop)} px`,
  ).toBeLessThanOrEqual(SAME_PX);
  expect(waiting.grabberBottom).toBeLessThanOrEqual(waiting.viewportHeight);
  // The page stays dimmed as at the detent the sheet left.
  const scrim =
    scrimDialog == null
      ? waiting.scrim
      : await scrimDialog.evaluate(node =>
          Number(getComputedStyle(node, '::backdrop').opacity),
        );
  expect(scrim).toBe(1);
  // The dialog is the only exposed dialog; the sheet hides nothing itself.
  expect(waiting.hidesItself).toBe(false);
  if (fixture.firstControl != null) {
    const control = await fixture
      .firstControl(sheetDialog(page, fixture))
      .boundingBox();
    const dialog = await confirmation(page).boundingBox();
    if (control == null || dialog == null) {
      throw new Error('no first control or dialog box');
    }
    // The first control is above the edge. In portrait at the default text
    // size the centered dialog covers neither it nor the grabber.
    expect(
      control.y + control.height,
      `the first control ends at ${Math.round(control.y + control.height)} px, below the ${waiting.viewportHeight} px viewport`,
    ).toBeLessThanOrEqual(waiting.viewportHeight);
    if (dialogClearsPeek) {
      expect(dialog.y + dialog.height).toBeLessThanOrEqual(
        Math.min(control.y, waiting.grabberTop) + SAME_PX,
      );
    }
  }
}

for (const path of ['pull', 'flick', 'escape', 'scrim'] as const) {
  test(`a ${path} on a changed draft waits at the peek`, async ({page}) => {
    const opened = await openDirtySheet(page, NOTE);
    const sampled = sampleRects(opened.panel, 2_500);
    const liftTop = await requestClose(page, NOTE, opened, path);
    await expectWaiting(page, NOTE, opened);
    const frames = shown(await sampled);
    const trace = topsOf(frames);
    if (liftTop != null) {
      // The move continues the release: from the lift on, the sheet never
      // goes back up toward the detent it left.
      const fromLift = frames.filter(s => (s.box?.y ?? 0) >= liftTop - 1);
      const afterLift = frames.slice(frames.indexOf(fromLift[0]));
      const highest = Math.min(...afterLift.map(s => s.box?.y ?? Infinity));
      expect(
        highest,
        `after the lift at ${Math.round(liftTop)} px the sheet rose to ${Math.round(highest)} px before it waited (tops: ${trace})`,
      ).toBeGreaterThanOrEqual(Math.min(liftTop, opened.waitTop) - SAME_PX);
    } else {
      // From rest: a settle down to the peek, through the frames between.
      const tops = frames.map(s => s.box?.y ?? Number.NaN);
      expect(
        tops.every((top, i) => i === 0 || top >= tops[i - 1] - SAME_PX),
        `the move to the peek went back up (tops: ${trace})`,
      ).toBe(true);
      const between = tops.filter(
        top =>
          top > opened.rest.top + SAME_PX && top < opened.waitTop - SAME_PX,
      );
      expect(
        between.length,
        `the move to the peek jumped there (tops: ${trace})`,
      ).toBeGreaterThan(2);
    }
  });
}

test('a close with no changes asks nothing, and the sheet leaves', async ({
  page,
}) => {
  await openStory(page, storybook(), NOTE.story);
  const driver = await touchDriver(page);
  await NOTE.trigger(page).tap();
  const panel = panelOf(page, NOTE);
  await expect(page.getByRole('dialog', {name: NOTE.sheetLabel})).toBeVisible();
  await waitForRest(panel);
  const rest = await readSheet(page, NOTE);
  await requestClose(
    page,
    NOTE,
    {driver, panel, rest, waitTop: waitTopFor(rest)},
    'pull',
  );
  await expect(openSheetDialog(page, NOTE)).toHaveCount(0, {timeout: 5_000});
  await expect(confirmation(page)).toHaveCount(0);
});

const SNAP_NOTE: SheetFixture = {
  ...NOTE,
  story: 'core-bottomsheet--discard-confirmation-snap-points',
};

/** Opens the snap-point fixture with `layout` and changes its note. */
async function openSnapSheet(page: Page, layout: string) {
  await openStory(page, storybook(), SNAP_NOTE.story);
  await touchDriver(page);
  await page.getByRole('button', {name: layout, exact: true}).tap();
  await SNAP_NOTE.trigger(page).tap();
  const panel = panelOf(page, SNAP_NOTE);
  await expect(page.getByRole('dialog', {name: 'New note'})).toBeVisible();
  await waitForRest(panel);
  if (layout === 'Hug') {
    await page.getByRole('checkbox', {name: 'Pinned'}).tap();
  } else {
    await page.getByRole('textbox', {name: 'Note'}).fill('Milk');
  }
  await waitForRest(panel);
  const rest = await readSheet(page, SNAP_NOTE);
  await requestClose(
    page,
    SNAP_NOTE,
    {driver: null, panel, rest, waitTop: waitTopFor(rest)},
    'escape',
  );
  await expect(confirmation(page)).toBeVisible();
  await waitForRest(panel);
  return {panel, rest};
}

for (const [layout, peek] of [
  ['Peek and half', 96],
  ['Peek only', 96],
  ['Half', null],
  ['Hug', null],
] as const) {
  test(`a ${layout} sheet waits at ${peek == null ? 'a quarter, never less than its grab handle' : 'its peek detent'}`, async ({
    page,
  }) => {
    const {rest} = await openSnapSheet(page, layout);
    const waiting = await readSheet(page, SNAP_NOTE);
    // A peek detent's height in view; else a quarter of the fully open
    // sheet, never less than the grab handle and never more than the sheet.
    const shown =
      peek ??
      Math.min(
        rest.viewportHeight - rest.top,
        rest.viewportHeight - waitTopFor(rest),
      );
    expect(
      Math.abs(waiting.viewportHeight - waiting.top - shown),
      `the ${layout} sheet shows ${Math.round(waiting.viewportHeight - waiting.top)} px, not ${Math.round(shown)} px`,
    ).toBeLessThanOrEqual(SAME_PX);
    expect(waiting.grabberBottom).toBeLessThanOrEqual(waiting.viewportHeight);
    expect(waiting.scrim).toBe(1);
  });
}

test('new snap points while it waits move the wait to the new peek', async ({
  page,
}) => {
  const {panel} = await openSnapSheet(page, 'Peek and half');
  await page.getByRole('button', {name: 'Use a 120px peek'}).tap();
  await expect(confirmation(page)).toBeVisible();
  await waitForRest(panel);
  const waiting = await readSheet(page, SNAP_NOTE);
  expect(
    Math.abs(waiting.viewportHeight - waiting.top - 120),
  ).toBeLessThanOrEqual(SAME_PX);
});

test('Keep editing returns the sheet to the detent it left', async ({page}) => {
  const opened = await openDirtySheet(page, NOTE);
  await requestClose(page, NOTE, opened, 'pull');
  await expectWaiting(page, NOTE, opened);
  const sampled = sampleRects(opened.panel, 2_000);
  await page.getByRole('button', {name: 'Keep editing'}).tap();
  await expect(confirmation(page)).toHaveCount(0);
  await waitForRest(opened.panel);
  const back = await readSheet(page, NOTE);
  expect(Math.abs(back.top - opened.rest.top)).toBeLessThanOrEqual(SAME_PX);
  expect(back.scrim).toBe(1);
  const frames = shown(await sampled);
  const tops = frames.map(s => s.box?.y ?? Number.NaN);
  expect(
    tops.every((top, i) => i === 0 || top <= tops[i - 1] + SAME_PX),
    `the return to the detent went back down (tops: ${topsOf(frames)})`,
  ).toBe(true);
});

test('Discard changes lets the sheet leave from the peek', async ({page}) => {
  const opened = await openDirtySheet(page, NOTE);
  await requestClose(page, NOTE, opened, 'escape');
  await expectWaiting(page, NOTE, opened);
  const sampled = sampleRects(opened.panel, 2_000);
  await page.getByRole('button', {name: 'Discard changes'}).tap();
  await expect(openSheetDialog(page, NOTE)).toHaveCount(0, {timeout: 5_000});
  const frames = shown(await sampled);
  const highest = Math.min(...frames.map(s => s.box?.y ?? Infinity));
  expect(
    highest,
    `the exit rose to ${Math.round(highest)} px above the peek at ${Math.round(opened.waitTop)} px (tops: ${topsOf(frames)})`,
  ).toBeGreaterThanOrEqual(opened.waitTop - SAME_PX);
});

const STACKED_NOTE: SheetFixture = {
  ...NOTE,
  name: 'BottomSheet stacked',
  story: 'core-bottomsheet--stacked-discard-confirmation',
  sheetLabel: 'Edit note',
  trigger: page => page.getByRole('button', {name: 'Edit note'}),
};

test('in a stack the top sheet waits at its peek, the sheet beneath stays receded, and Discard changes reveals it', async ({
  page,
}) => {
  await openStory(page, storybook(), STACKED_NOTE.story);
  const driver = await touchDriver(page);
  await page.getByRole('button', {name: 'Open project'}).tap();
  const project = page.locator('dialog[aria-label="Project"]');
  const projectPanel = project.locator('.astryx-bottom-sheet').first();
  await expect(page.getByRole('dialog', {name: 'Project'})).toBeVisible();
  await waitForRest(projectPanel);
  const alone = await projectPanel.boundingBox();
  await STACKED_NOTE.trigger(page).tap();
  const notePanel = panelOf(page, STACKED_NOTE);
  await expect(page.getByRole('dialog', {name: 'Edit note'})).toBeVisible();
  await waitForRest(notePanel);
  await waitForRest(projectPanel);
  await STACKED_NOTE.dirty(page);
  await waitForRest(notePanel);
  const rest = await readSheet(page, STACKED_NOTE);
  const covered = await projectPanel.boundingBox();
  if (alone == null || covered == null) {
    throw new Error('the Project panel has no box');
  }
  // Project recedes under Edit note: it scales down (FR6).
  expect(covered.width).toBeLessThan(alone.width - SAME_PX);
  const opened: OpenedSheet = {
    driver,
    panel: notePanel,
    rest,
    waitTop: waitTopFor(rest),
  };
  const projectSampled = sampleRects(projectPanel, 2_500);
  await requestClose(page, STACKED_NOTE, opened, 'pull');
  // Only the top sheet waits at its peek; the bottom sheet paints the scrim.
  await expectWaiting(page, STACKED_NOTE, opened, {scrimDialog: project});
  const projectFrames = shown(await projectSampled);
  for (const frame of projectFrames) {
    const box = frame.box;
    if (box == null) {
      continue;
    }
    expect(
      Math.abs(box.y - covered.y) <= SAME_PX &&
        Math.abs(box.width - covered.width) <= SAME_PX,
      `Project moved while Edit note asked (tops: ${topsOf(projectFrames)})`,
    ).toBe(true);
  }
  // Discard changes closes Edit note from its peek and reveals Project.
  await page.getByRole('button', {name: 'Discard changes'}).tap();
  await expect(openSheetDialog(page, STACKED_NOTE)).toHaveCount(0, {
    timeout: 5_000,
  });
  await expect(page.getByRole('dialog', {name: 'Project'})).toBeVisible();
  await waitForRest(projectPanel);
  const revealed = await projectPanel.boundingBox();
  if (revealed == null) {
    throw new Error('the Project panel has no box');
  }
  expect(Math.abs(revealed.y - alone.y)).toBeLessThanOrEqual(SAME_PX);
  expect(Math.abs(revealed.width - alone.width)).toBeLessThanOrEqual(SAME_PX);
});

test('under Reduce Motion on a touch screen each move cross-fades in place', async ({
  page,
}) => {
  await page.emulateMedia({reducedMotion: 'reduce'});
  const opened = await openDirtySheet(page, NOTE);
  const places = [opened.rest.top, opened.waitTop];
  for (const step of ['wait', 'return'] as const) {
    const sampled = sampleRects(opened.panel, 1_500);
    if (step === 'wait') {
      await requestClose(page, NOTE, opened, 'escape');
      await expect(confirmation(page)).toBeVisible();
    } else {
      await page.getByRole('button', {name: 'Keep editing'}).tap();
      await expect(confirmation(page)).toHaveCount(0);
    }
    const frames = shown(await sampled);
    const trace = topsOf(frames);
    // No travel: every frame shows the sheet at its detent or at the peek.
    expect(
      frames.every(s =>
        places.some(place => Math.abs((s.box?.y ?? 0) - place) <= SAME_PX),
      ),
      `under Reduce Motion the sheet showed between its detent and the peek (tops: ${trace})`,
    ).toBe(true);
    const fading = frames.filter(s => s.opacity < 1);
    expect(fading.length, 'the move ran no cross-fade').toBeGreaterThan(0);
    const span = fading[fading.length - 1].t - fading[0].t;
    const fadeTrace = frames
      .map(s => `${Math.round(s.t - frames[0].t)}:${s.opacity.toFixed(2)}`)
      .join(' ');
    expect(
      span,
      `the ${step} cross-fade ran ${Math.round(span)} ms (ms:opacity ${fadeTrace})`,
    ).toBeLessThanOrEqual(CROSS_FADE_MS + FRAME_SLACK_MS);
    const last = frames[frames.length - 1];
    expect(last.opacity).toBe(1);
    expect(
      Math.abs((last.box?.y ?? 0) - (step === 'wait' ? places[1] : places[0])),
    ).toBeLessThanOrEqual(SAME_PX);
  }
});

test('under Reduce Motion with a mouse the move to the peek and back is immediate', async ({
  browser,
}) => {
  const {context, page} = await newFinePointerPage(browser);
  try {
    await page.emulateMedia({reducedMotion: 'reduce'});
    const opened = await openDirtySheet(page, NOTE, {touch: false});
    const places = [opened.rest.top, opened.waitTop];
    const sampled = sampleRects(opened.panel, 1_500);
    await requestClose(page, NOTE, opened, 'escape');
    await expect(confirmation(page)).toBeVisible();
    await page.getByRole('button', {name: 'Keep editing'}).click();
    await expect(confirmation(page)).toHaveCount(0);
    const frames = shown(await sampled);
    const trace = topsOf(frames);
    expect(
      frames.every(
        s =>
          s.opacity === 1 &&
          places.some(place => Math.abs((s.box?.y ?? 0) - place) <= SAME_PX),
      ),
      `under Reduce Motion with a mouse a move animated (tops: ${trace})`,
    ).toBe(true);
    expect(
      frames.some(s => Math.abs((s.box?.y ?? 0) - places[1]) <= SAME_PX),
      `the sheet never showed at the peek (tops: ${trace})`,
    ).toBe(true);
  } finally {
    await context.close();
  }
});

for (const path of ['scrim press', 'grabber drag'] as const) {
  test(`with a mouse and motion on, a ${path} on a changed draft waits at the peek`, async ({
    browser,
  }) => {
    const {context, page} = await newFinePointerPage(browser);
    try {
      const opened = await openDirtySheet(page, NOTE, {touch: false});
      const box = await opened.panel.boundingBox();
      if (box == null) {
        throw new Error('the sheet panel has no box');
      }
      const x = Math.round(box.x + box.width / 2);
      const sampled = sampleRects(opened.panel, 2_500);
      let liftTop: number | null = null;
      if (path === 'scrim press') {
        // The dialog above the panel is the scrim.
        await page.mouse.click(x, Math.max(8, Math.round(box.y - 24)));
      } else {
        // Down past the dismiss line, at 40 % of the sheet, and let go.
        const from = await grabberPoint(page, NOTE);
        const fullyOpen = opened.rest.viewportHeight - opened.rest.top;
        await page.mouse.move(from.x, from.y);
        await page.mouse.down();
        await page.mouse.move(from.x, from.y + Math.round(fullyOpen * 0.66), {
          steps: 20,
        });
        liftTop = await opened.panel.evaluate(
          element => element.getBoundingClientRect().top,
        );
        await page.mouse.up();
      }
      await expect(confirmation(page)).toBeVisible();
      await waitForRest(opened.panel);
      const waiting = await readSheet(page, NOTE);
      expect(
        Math.abs(waiting.top - opened.waitTop),
        `with a mouse the sheet waits with its top at ${Math.round(waiting.top)} px; a quarter of its fully open height in view puts it at ${Math.round(opened.waitTop)} px`,
      ).toBeLessThanOrEqual(SAME_PX);
      expect(waiting.scrim).toBe(1);
      const frames = shown(await sampled);
      const tops = frames.map(s => s.box?.y ?? Number.NaN);
      const trace = topsOf(frames);
      if (liftTop == null) {
        // From rest: a settle down to the peek, through the frames between.
        expect(
          tops.filter(
            top =>
              top > opened.rest.top + SAME_PX && top < opened.waitTop - SAME_PX,
          ).length,
          `the move to the peek jumped there (tops: ${trace})`,
        ).toBeGreaterThan(2);
      } else {
        // From the release: the sheet never rises back toward its detent.
        const lift = liftTop;
        const afterLift = tops.slice(tops.findIndex(top => top >= lift - 1));
        expect(
          Math.min(...afterLift),
          `after the release at ${Math.round(lift)} px the sheet rose before it waited (tops: ${trace})`,
        ).toBeGreaterThanOrEqual(Math.min(lift, opened.waitTop) - SAME_PX);
      }
      await page.getByRole('button', {name: 'Keep editing'}).click();
      await expect(confirmation(page)).toHaveCount(0);
      await waitForRest(opened.panel);
      const back = await readSheet(page, NOTE);
      expect(Math.abs(back.top - opened.rest.top)).toBeLessThanOrEqual(SAME_PX);
    } finally {
      await context.close();
    }
  });
}

for (const fixture of [TOKENIZER, POWER_SEARCH]) {
  for (const path of ['pull', 'escape'] as const) {
    test(`the ${fixture.name} sheet waits at the peek while its discard confirmation a ${path} opened asks`, async ({
      page,
    }) => {
      const opened = await openDirtySheet(page, fixture);
      await requestClose(page, fixture, opened, path);
      await expectWaiting(page, fixture, opened);
      await page.getByRole('button', {name: 'Keep editing'}).tap();
      await expect(confirmation(page)).toHaveCount(0);
      await waitForRest(opened.panel);
      const back = await readSheet(page, fixture);
      expect(Math.abs(back.top - opened.rest.top)).toBeLessThanOrEqual(SAME_PX);
      expect(back.scrim).toBe(1);
    });
  }

  test(`the ${fixture.name} sheet leaves from the peek on Discard changes`, async ({
    page,
  }) => {
    const opened = await openDirtySheet(page, fixture);
    await requestClose(page, fixture, opened, 'flick');
    await expectWaiting(page, fixture, opened);
    const sampled = sampleRects(opened.panel, 2_000);
    await page.getByRole('button', {name: 'Discard changes'}).tap();
    await expect(openSheetDialog(page, fixture)).toHaveCount(0, {
      timeout: 5_000,
    });
    const frames = shown(await sampled);
    const highest = Math.min(...frames.map(s => s.box?.y ?? Infinity));
    expect(
      highest,
      `the exit rose above the peek (tops: ${topsOf(frames)})`,
    ).toBeGreaterThanOrEqual(opened.waitTop - SAME_PX);
  });
}

interface Viewport {
  readonly width: number;
  readonly height: number;
}

// FR22's viewports: a small phone, a phone, a tablet, each turned sideways.
const PORTRAIT: ReadonlyArray<Viewport> = [
  {width: 320, height: 568},
  {width: 390, height: 844},
  {width: 1024, height: 1366},
];

for (const fixture of [TOKENIZER, POWER_SEARCH]) {
  for (const portrait of PORTRAIT) {
    for (const orientation of ['portrait', 'landscape'] as const) {
      const viewport =
        orientation === 'portrait'
          ? portrait
          : {width: portrait.height, height: portrait.width};
      test(`the ${fixture.name} sheet waits with a quarter in view at ${viewport.width} × ${viewport.height}`, async ({
        page,
      }) => {
        await page.setViewportSize(viewport);
        const opened = await openDirtySheet(page, fixture);
        await requestClose(page, fixture, opened, 'escape');
        await expectWaiting(page, fixture, opened, {
          dialogClearsPeek: orientation === 'portrait',
        });
      });
    }
  }

  for (const viewport of PORTRAIT.slice(1)) {
    test(`the ${fixture.name} sheet keeps its first control above the edge at 200 % text, ${viewport.width} × ${viewport.height}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      // A desktop browser's text size scales the root font size.
      await page.addInitScript(() => {
        document.addEventListener('DOMContentLoaded', () => {
          document.documentElement.style.fontSize = '200%';
        });
      });
      const opened = await openDirtySheet(page, fixture);
      expect(
        await page.evaluate(
          () => getComputedStyle(document.documentElement).fontSize,
        ),
      ).toBe('32px');
      await requestClose(page, fixture, opened, 'escape');
      await expectWaiting(page, fixture, opened, {dialogClearsPeek: false});
    });
  }
}

test('the wait follows a resize and a rotation', async ({page}) => {
  const opened = await openDirtySheet(page, NOTE);
  await requestClose(page, NOTE, opened, 'escape');
  await expectWaiting(page, NOTE, opened);
  for (const viewport of [
    {width: 402, height: 600},
    {width: 714, height: 402},
  ]) {
    await page.setViewportSize(viewport);
    await waitForRest(opened.panel);
    const waiting = await readSheet(page, NOTE);
    // Keep editing returns the sheet to its detent in the new viewport,
    // which gives the fully open height the wait was measured against.
    await page.getByRole('button', {name: 'Keep editing'}).tap();
    await expect(confirmation(page)).toHaveCount(0);
    await waitForRest(opened.panel);
    const rest = await readSheet(page, NOTE);
    expect(
      Math.abs(waiting.top - waitTopFor(rest)),
      `at ${viewport.width} × ${viewport.height} the sheet waited with its top at ${Math.round(waiting.top)} px; a quarter in view puts it at ${Math.round(waitTopFor(rest))} px`,
    ).toBeLessThanOrEqual(SAME_PX);
    await requestClose(page, NOTE, {...opened, rest}, 'escape');
    await expect(confirmation(page)).toBeVisible();
    await waitForRest(opened.panel);
  }
});
