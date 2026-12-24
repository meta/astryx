// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file BottomSheetDragRestyle.interaction.browser.spec.ts
 * @input The built "Tall sheet" BottomSheet story, real touch input (Chromium
 *   CDP) and the interaction harness's rendering trace
 * @output A proof of the style work a touch drag does. A move in the drag's
 *   steady part writes only the dialog's scrim opacity and the panel's
 *   transform, and the sheet's content never inherits the scrim. A failure names each write, and each oversized
 *   restyle's element count and the invalidations before it.
 * @position An interaction proof beside
 *   BottomSheetDetent.interaction.browser.spec.ts, on the same harness.
 */

import {
  expect,
  test,
  type Locator,
  type Page,
} from '@astryxdesign/a11y-spec/playwright';
import {
  drag,
  openStory,
  restyleSources,
  touchDriver,
  traceRendering,
  waitForRest,
  withStorybook,
  writeEvidence,
  type TouchDriver,
} from '@astryxdesign/interaction-harness';

const storybook = withStorybook(test);

// On a failure CI keeps the Playwright trace and a screenshot, so the next
// failure shows the cause.
test.use({trace: 'retain-on-failure', screenshot: 'only-on-failure'});

// The most elements one style recalculation is expected to restyle between two
// moves: the dialog, its backdrop, the panel and the edge tint, with room for
// an engine's own boxes. Chromium sometimes restyles more than the writes need
// (it compares inherited custom properties by hash first, and accepts rare
// over-invalidation), so on some CI runners every move restyles the whole
// sheet with the same writes. The count is reported, and its restyles kept as
// evidence, but the writes and the content's scrim value decide.
const RESTYLED_PER_MOVE = 6;

// The one property a move writes on the dialog. The sheet resets it, so the
// content never inherits it.
const DIALOG_MOVE_WRITES = new Set(['--_sheet-scrim-opacity']);

// The one property a move writes on the panel. It is not inherited, so it
// restyles the panel alone.
const SHEET_MOVE_WRITES = new Set(['transform']);

interface StyleWrite {
  readonly t: number;
  readonly target: 'dialog' | 'sheet' | 'content';
  readonly properties: ReadonlyArray<string>;
}

interface OpenSheet {
  driver: TouchDriver;
  sheet: Locator;
  handle: {x: number; y: number};
}

interface MatchedStyle {
  readonly cssProperties: ReadonlyArray<{name: string; value: string}>;
}

interface MatchedRule {
  readonly rule: {
    readonly selectorList: {readonly text: string};
    readonly origin: string;
    readonly styleSheetId?: string;
    readonly layers?: ReadonlyArray<{readonly text: string}>;
    readonly style: MatchedStyle;
  };
}

interface ScrimRule {
  /** 0 for the node itself, n for its nth ancestor. */
  readonly from: number;
  readonly selector: string;
  readonly value: string;
  readonly origin: string;
  readonly layers: ReadonlyArray<string>;
  readonly stylesheet: string | null;
}

/**
 * Every rule that sets the scrim's opacity on the sheet and on its first
 * content element, or on an ancestor they inherit from, with its origin,
 * layers and stylesheet, as the DevTools protocol matches them. It names the rule that wins over the sheet's reset
 * when the reset does not apply.
 */
async function scrimRules(
  page: Page,
): Promise<Record<string, ReadonlyArray<ScrimRule>>> {
  const cdp = await page.context().newCDPSession(page);
  const stylesheets = new Map<string, string>();
  cdp.on('CSS.styleSheetAdded', ({header}) => {
    stylesheets.set(header.styleSheetId, header.sourceURL || header.origin);
  });
  await cdp.send('DOM.enable');
  await cdp.send('CSS.enable');
  const {root} = await cdp.send('DOM.getDocument', {depth: -1});
  const rulesFor = async (selector: string): Promise<ScrimRule[]> => {
    const {nodeId} = await cdp.send('DOM.querySelector', {
      nodeId: root.nodeId,
      selector,
    });
    if (nodeId === 0) {
      return [];
    }
    const matched = await cdp.send('CSS.getMatchedStylesForNode', {nodeId});
    const rules: ScrimRule[] = [];
    // `from` is 0 for the node itself and n for its nth ancestor, whose
    // declarations the node inherits.
    const collect = (
      from: number,
      matchedRules: ReadonlyArray<MatchedRule>,
      inline: MatchedStyle | undefined,
    ) => {
      for (const {rule} of matchedRules) {
        for (const property of rule.style.cssProperties) {
          if (property.name === '--_sheet-scrim-opacity') {
            rules.push({
              from,
              selector: rule.selectorList.text,
              value: property.value,
              origin: rule.origin,
              layers: (rule.layers ?? []).map(layer => layer.text),
              stylesheet:
                rule.styleSheetId == null
                  ? null
                  : (stylesheets.get(rule.styleSheetId) ?? rule.styleSheetId),
            });
          }
        }
      }
      for (const property of inline?.cssProperties ?? []) {
        if (property.name === '--_sheet-scrim-opacity') {
          rules.push({
            from,
            selector: 'style attribute',
            value: property.value,
            origin: 'inline',
            layers: [],
            stylesheet: null,
          });
        }
      }
    };
    collect(0, matched.matchedCSSRules ?? [], matched.inlineStyle);
    (matched.inherited ?? []).forEach((entry, index) => {
      collect(index + 1, entry.matchedCSSRules, entry.inlineStyle);
    });
    // The protocol can list one declaration twice: as written and as parsed.
    const seen = new Set<string>();
    return rules.filter(rule => {
      const key = JSON.stringify(rule);
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });
  };
  const rules = {
    sheet: await rulesFor('dialog[open] .astryx-bottom-sheet'),
    content: await rulesFor('dialog[open] .astryx-bottom-sheet > *'),
  };
  await cdp.detach().catch(() => {});
  return rules;
}

async function openSheet(page: Page): Promise<OpenSheet> {
  await openStory(page, storybook(), 'core-bottomsheet--tall-sheet');
  const driver = await touchDriver(page);
  const trigger = page.getByRole('button', {name: 'Open nearby places'});
  const box = await trigger.boundingBox();
  if (box == null) {
    throw new Error('no trigger');
  }
  await driver.tap({x: box.x + box.width / 2, y: box.y + box.height / 2});
  const sheet = page
    .getByRole('dialog', {name: 'Nearby places'})
    .locator('.astryx-bottom-sheet')
    .first();
  await expect(sheet).toBeVisible();
  await waitForRest(sheet);
  const rect = await sheet.boundingBox();
  if (rect == null) {
    throw new Error('no sheet');
  }
  return {
    driver,
    sheet,
    handle: {x: rect.x + rect.width / 2, y: rect.y + 12},
  };
}

test("a move of a drag writes the dialog's scrim and the panel's transform, and the sheet's content inherits no scrim", async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'rendering traces are Chromium-only');
  const {driver, sheet, handle} = await openSheet(page);
  // The proof needs content that a restyle of the whole sheet would count.
  const contentElements = await sheet.evaluate(
    element => element.querySelectorAll('*').length,
  );
  expect(contentElements).toBeGreaterThan(4 * RESTYLED_PER_MOVE);
  // Records which inline properties the dialog, the sheet and its content
  // change, and when, so the proof reads the drag's own writes.
  await sheet.evaluate(element => {
    const dialog = element.closest('dialog');
    const writes: StyleWrite[] = [];
    const changed = (before: string | null, node: HTMLElement) => {
      const old = document.createElement('div');
      old.setAttribute('style', before ?? '');
      const names = new Set([
        ...Array.from(old.style),
        ...Array.from(node.style),
      ]);
      return [...names].filter(
        name =>
          old.style.getPropertyValue(name) !==
          node.style.getPropertyValue(name),
      );
    };
    const observer = new MutationObserver(records => {
      const t = Date.now();
      for (const record of records) {
        const node = record.target as HTMLElement;
        const target =
          node === dialog ? 'dialog' : node === element ? 'sheet' : 'content';
        const properties =
          record.attributeName === 'style'
            ? changed(record.oldValue, node)
            : [`[${record.attributeName}]`];
        if (properties.length > 0) {
          writes.push({t, target, properties});
        }
      }
    });
    if (dialog != null) {
      observer.observe(dialog, {
        attributes: true,
        attributeOldValue: true,
        attributeFilter: ['style'],
      });
    }
    observer.observe(element, {
      attributes: true,
      attributeOldValue: true,
      attributeFilter: ['style', 'class'],
      subtree: true,
    });
    (window as unknown as {sheetWrites: StyleWrite[]}).sheetWrites = writes;
  });
  let steady = {from: 0, to: 0};
  const trace = await traceRendering(
    page,
    async () => {
      const played = await driver.play(
        drag(
          handle,
          {x: handle.x, y: handle.y + 240},
          {durationMs: 600, hz: 60, restMs: 150},
        ),
      );
      const moves = played.filter(event => event.type === 'touchMove');
      // The steady part of the drag: its first moves commit the drag's start,
      // and the lift commits its release.
      steady = {
        from: moves[4].returnedAt,
        to: moves[moves.length - 1].dispatchedAt,
      };
      await waitForRest(sheet);
    },
    {keepEvents: true, trackInvalidations: true},
  );
  const sources = restyleSources(trace, steady.from, steady.to);
  // The scrim's opacity as the dialog, the sheet and the sheet's first
  // content element compute it, read after the trace. The sheet ends the
  // property's inheritance, so its content computes no value. A value there
  // means the dialog's writes reach the content.
  const scrimOpacity = await sheet.evaluate(element => {
    const read = (node: Element | null) =>
      node == null
        ? null
        : getComputedStyle(node).getPropertyValue('--_sheet-scrim-opacity');
    return {
      dialog: read(element.closest('dialog')),
      sheet: read(element),
      content: read(element.firstElementChild),
    };
  });
  const writes = (
    await page.evaluate(
      () => (window as unknown as {sheetWrites: StyleWrite[]}).sheetWrites,
    )
  ).filter(write => write.t >= steady.from && write.t <= steady.to);
  // A move writes the dialog's scrim opacity and the panel's transform, and
  // nothing else on the dialog, the panel or its content: an inherited
  // property or a class there would restyle every element below.
  const allowed = {
    dialog: DIALOG_MOVE_WRITES,
    sheet: SHEET_MOVE_WRITES,
    content: new Set<string>(),
  };
  const strayWrites = writes.filter(write =>
    write.properties.some(name => !allowed[write.target].has(name)),
  );
  const restyled = sources.map(source => source.elements);
  const oversized = sources.filter(
    source => source.elements > RESTYLED_PER_MOVE,
  );
  const rules = oversized.length > 0 ? await scrimRules(page) : null;
  const explained = JSON.stringify(
    {
      restyled,
      strayWrites: strayWrites.slice(0, 5),
      moveWrites: [
        ...new Set(
          writes.flatMap(write =>
            write.properties.map(name => `${write.target}:${name}`),
          ),
        ),
      ],
      sheetElements: contentElements,
      scrimOpacity,
      scrimRules: rules,
      // The first three; restyle-sources.json keeps them all.
      oversized: oversized.slice(0, 3).map(source => ({
        elements: source.elements,
        after: source.invalidations,
      })),
    },
    null,
    1,
  );
  if (oversized.length > 0) {
    await writeEvidence(
      'bottomsheet-drag-restyle',
      {
        'rendering-events.json': JSON.stringify({steady, events: trace.events}),
        'restyle-sources.json': JSON.stringify(
          {steady, scrimOpacity, rules, sources},
          null,
          1,
        ),
      },
      test.info(),
    );
  }
  if (oversized.length > 0) {
    test.info().annotations.push({
      type: 'over-invalidation',
      description: `${oversized.length} of ${sources.length} restyles counted more than ${RESTYLED_PER_MOVE} elements (at most ${Math.max(...restyled)}); see restyle-sources.json`,
    });
  }
  // The drag wrote the scrim: a move's recalculation restyles the dialog too.
  expect(Math.max(...restyled), explained).toBeGreaterThan(1);
  // The drag's steady part writes the scrim on the dialog and moves the panel.
  expect(
    writes.some(write => write.target === 'dialog'),
    explained,
  ).toBe(true);
  expect(
    writes.some(
      write =>
        write.target === 'sheet' && write.properties.includes('transform'),
    ),
    explained,
  ).toBe(true);
  // Nothing else a move writes reaches the content.
  expect(strayWrites, explained).toEqual([]);
  // The sheet ends the scrim's inheritance: the content computes no value.
  expect(scrimOpacity.sheet, explained).toBe('');
  expect(scrimOpacity.content, explained).toBe('');
});
