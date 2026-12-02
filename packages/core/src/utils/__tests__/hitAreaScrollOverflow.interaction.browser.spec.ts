// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file hitAreaScrollOverflow.interaction.browser.spec.ts
 * @input The hit-area runtime and logical scroll geometry bundled for a
 *   phone-sized touch page, with controls at the content edge of fitting and
 *   scrolling containers
 * @output Proves that a coarse hit band never adds scrollable overflow: it
 *   clamps at the scroll content edge in vertical, horizontal, RTL, padded,
 *   fitting and already scrolling containers, stays stable when a stale band
 *   first inflates the extent, drops a band when content after a wrapped
 *   control collapses, clamps a fixed control at each containing-block
 *   trigger, keeps the reach of a control in an open popover, and reads no
 *   layout after a write in any frame
 * @position Browser regression for hitArea.ts, run by test:interaction; the
 *   pure model is hitArea.test.ts
 */

import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import type * as hitArea from '../hitArea';
import type * as scrollGeometry from '../../hooks/scrollGeometry';

declare global {
  interface Window {
    hitAreaProof: typeof hitArea;
    scrollGeometryProof: typeof scrollGeometry;
    controlClicks: number;
    passLog: string[];
    passFrames: (count: number) => Promise<void>;
  }
}

let hitAreaBundle = '';
let scrollGeometryBundle = '';

async function bundle(entry: string, globalName: string): Promise<string> {
  const result = await build({
    entryPoints: [fileURLToPath(new URL(entry, import.meta.url))],
    bundle: true,
    write: false,
    format: 'iife',
    globalName,
    platform: 'browser',
    target: 'es2022',
    logLevel: 'silent',
  });
  return result.outputFiles[0].text;
}

test.beforeAll(async () => {
  [hitAreaBundle, scrollGeometryBundle] = await Promise.all([
    bundle('../hitArea.ts', 'hitAreaProof'),
    bundle('../../hooks/scrollGeometry.ts', 'scrollGeometryProof'),
  ]);
});

// The ::after rule is the coarse hit band of internal/touchHitArea.stylex.ts.
const HIT_BAND_CSS = `
  button {
    position: relative;
    display: block;
    width: 32px;
    height: 32px;
    margin: 0;
    padding: 0;
    border: 0;
    box-sizing: border-box;
  }
  @media (pointer: coarse) {
    button::after {
      content: "";
      position: absolute;
      inset: calc((var(--astryx-hit-inset-top, 0px) + var(--_hit-border-top, 0px)) * -1)
        calc((var(--astryx-hit-inset-right, 0px) + var(--_hit-border-right, 0px)) * -1)
        calc((var(--astryx-hit-inset-bottom, 0px) + var(--_hit-border-bottom, 0px)) * -1)
        calc((var(--astryx-hit-inset-left, 0px) + var(--_hit-border-left, 0px)) * -1);
      clip-path: polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0,
        var(--astryx-hit-inset-left, 0px) var(--astryx-hit-inset-top, 0px),
        calc(100% - var(--astryx-hit-inset-right, 0px)) var(--astryx-hit-inset-top, 0px),
        calc(100% - var(--astryx-hit-inset-right, 0px)) calc(100% - var(--astryx-hit-inset-bottom, 0px)),
        var(--astryx-hit-inset-left, 0px) calc(100% - var(--astryx-hit-inset-bottom, 0px)),
        var(--astryx-hit-inset-left, 0px) var(--astryx-hit-inset-top, 0px));
    }
  }
`;

async function openPage(page: Page, body: string, css = ''): Promise<void> {
  await page.goto('about:blank');
  await page.setContent(`<!doctype html>
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <style>
      html, body { margin: 0; padding: 0; }
      .spacer, .row, .item { margin: 0; padding: 0; }
      ${HIT_BAND_CSS}
      ${css}
    </style>
    ${body}`);
  await page.addScriptTag({content: hitAreaBundle});
  await page.addScriptTag({content: scrollGeometryBundle});
}

async function watchButtons(page: Page, selector = 'button'): Promise<void> {
  await page.evaluate(selector => {
    const {watchHitArea, writeHitInsets} = window.hitAreaProof;
    for (const element of document.querySelectorAll(selector)) {
      const control = element as HTMLElement;
      watchHitArea(control, insets => writeHitInsets(control, insets));
    }
  }, selector);
}

test('a fitting ScrollableArea pattern stays clipped, unpromoted and tappable', async ({
  page,
}) => {
  await openPage(
    page,
    `<div id="viewport"><div data-scroll-content><div class="spacer"></div><button id="control">Tap</button></div></div>`,
    `#viewport { width: 200px; height: 200px; overflow: clip; }
     [data-scroll-content] { min-width: 100%; min-height: 100%;
       box-sizing: border-box; }
     .spacer { height: 168px; }`,
  );
  await watchButtons(page);
  await expect(page.locator('#control')).toHaveCSS(
    '--astryx-hit-inset-bottom',
    '0px',
  );
  await page.evaluate(() => {
    const viewport = document.getElementById('viewport') as HTMLElement;
    const style = getComputedStyle(viewport);
    const mapping = window.scrollGeometryProof.getLogicalAxisMapping(
      style.writingMode,
      style.direction,
    );
    const overflows = window.scrollGeometryProof.measureLogicalOverflowGeometry(
      viewport,
      'block',
      mapping,
    );
    const axis = window.scrollGeometryProof.measureLogicalScrollAxis(
      viewport,
      'block',
      mapping,
    );
    if (overflows === true || axis?.isScrollable === true) {
      viewport.style.overflowY = 'auto';
      viewport.setAttribute('data-scrollable-block', 'true');
      viewport.tabIndex = 0;
    }
  });
  const state = await page.evaluate(() => {
    const viewport = document.getElementById('viewport') as HTMLElement;
    return {
      scrollHeight: viewport.scrollHeight,
      clientHeight: viewport.clientHeight,
      overflowY: getComputedStyle(viewport).overflowY,
      scrollable: viewport.hasAttribute('data-scrollable-block'),
      tabStop: viewport.hasAttribute('tabindex'),
    };
  });
  expect(state).toEqual({
    scrollHeight: 200,
    clientHeight: 200,
    overflowY: 'clip',
    scrollable: false,
    tabStop: false,
  });
  await expect(page.locator('#control')).toHaveCSS(
    '--astryx-hit-inset-top',
    '6px',
  );
  await page.evaluate(() => {
    window.controlClicks = 0;
    document.getElementById('control')?.addEventListener('click', () => {
      window.controlClicks++;
    });
  });
  await page.touchscreen.tap(16, 165);
  await expect
    .poll(async () => page.evaluate(() => window.controlClicks))
    .toBe(1);
});

test('fitting overflow-y auto containers add zero overflow, including a sheet of 32 px rows', async ({
  page,
}) => {
  await openPage(
    page,
    `<div id="fitting"><div class="spacer"></div><button id="edge">Tap</button></div>
     <div id="sheet">
       <div class="item">One</div><div class="item">Two</div>
       <div class="item">Three</div><div class="item">Four</div>
       <div class="item">Five</div><button id="last-row">Six</button>
     </div>`,
    `#fitting { width: 200px; height: 200px; overflow-y: auto; }
     #fitting .spacer { height: 168px; }
     #sheet { width: 200px; height: 192px; overflow-y: auto; }
     #sheet .item, #last-row { height: 32px; width: 200px; }`,
  );
  await watchButtons(page);
  await expect(page.locator('#edge')).toHaveCSS(
    '--astryx-hit-inset-bottom',
    '0px',
  );
  await expect(page.locator('#last-row')).toHaveCSS(
    '--astryx-hit-inset-bottom',
    '0px',
  );
  const sizes = await page.evaluate(() =>
    ['fitting', 'sheet'].map(id => {
      const element = document.getElementById(id) as HTMLElement;
      return {
        scrollHeight: element.scrollHeight,
        clientHeight: element.clientHeight,
      };
    }),
  );
  expect(sizes).toEqual([
    {scrollHeight: 200, clientHeight: 200},
    {scrollHeight: 192, clientHeight: 192},
  ]);
});

test('an already scrolling overflow-y auto container keeps growth only before the content end', async ({
  page,
}) => {
  await openPage(
    page,
    `<div id="mid" class="scroller"><div class="before"></div><button id="mid-button">Tap</button><div class="after"></div></div>
     <div id="end" class="scroller"><div class="end-before"></div><button id="end-button">Tap</button></div>`,
    `.scroller { width: 200px; height: 200px; overflow-y: auto; }
     #mid .before { height: 168px; }
     #mid .after { height: 200px; }
     #end .end-before { height: 368px; }`,
  );
  await page.evaluate(() => {
    (document.getElementById('end') as HTMLElement).scrollTop = 200;
  });
  await watchButtons(page);
  await expect(page.locator('#mid-button')).toHaveCSS(
    '--astryx-hit-inset-bottom',
    '6px',
  );
  await expect(page.locator('#end-button')).toHaveCSS(
    '--astryx-hit-inset-bottom',
    '0px',
  );
  const heights = await page.evaluate(() =>
    ['mid', 'end'].map(
      id => (document.getElementById(id) as HTMLElement).scrollHeight,
    ),
  );
  expect(heights).toEqual([400, 400]);
});

test('fitting horizontal overflow-x auto containers add zero overflow in LTR and RTL', async ({
  page,
}) => {
  await openPage(
    page,
    `<div id="ltr" class="horizontal"><div class="line"><div class="space"></div><button id="ltr-button">Tap</button></div></div>
     <div id="rtl" class="horizontal"><div class="line"><div class="space"></div><button id="rtl-button">Tap</button></div></div>`,
    `.horizontal { width: 200px; height: 100px; overflow-x: auto; }
     .line { display: flex; width: max-content; }
     .space { width: 168px; height: 32px; flex: none; }
     .horizontal button { flex: none; }
     #rtl { direction: rtl; }`,
  );
  await watchButtons(page);
  await expect(page.locator('#ltr-button')).toHaveCSS(
    '--astryx-hit-inset-right',
    '0px',
  );
  await expect(page.locator('#rtl-button')).toHaveCSS(
    '--astryx-hit-inset-left',
    '0px',
  );
  const widths = await page.evaluate(() =>
    ['ltr', 'rtl'].map(id => {
      const element = document.getElementById(id) as HTMLElement;
      return {
        scrollWidth: element.scrollWidth,
        clientWidth: element.clientWidth,
      };
    }),
  );
  expect(widths).toEqual([
    {scrollWidth: 200, clientWidth: 200},
    {scrollWidth: 200, clientWidth: 200},
  ]);
});

test('a padded fitting scroll container leaves only its padding room', async ({
  page,
}) => {
  await openPage(
    page,
    `<div id="padded"><div class="spacer"></div><button id="control">Tap</button></div>`,
    `#padded { width: 200px; height: 200px; box-sizing: border-box;
       padding-bottom: 4px; overflow-y: auto; }
     .spacer { height: 164px; }`,
  );
  await watchButtons(page);
  await expect(page.locator('#control')).toHaveCSS(
    '--astryx-hit-inset-bottom',
    '4px',
  );
  const size = await page.evaluate(() => {
    const element = document.getElementById('padded') as HTMLElement;
    return {
      scrollHeight: element.scrollHeight,
      clientHeight: element.clientHeight,
    };
  });
  expect(size).toEqual({scrollHeight: 200, clientHeight: 200});
});

test('a stale circular measurement is removed when content shifts under the control', async ({
  page,
}) => {
  await openPage(
    page,
    `<div id="scroller"><div id="spacer"></div><button id="control">Tap</button></div>`,
    `#scroller { width: 200px; height: 200px; overflow-y: auto; }
     #spacer { height: 160px; }`,
  );
  await watchButtons(page);
  await expect(page.locator('#control')).toHaveCSS(
    '--astryx-hit-inset-bottom',
    '6px',
  );
  await page.evaluate(() => {
    (document.getElementById('spacer') as HTMLElement).style.height = '168px';
  });
  expect(
    await page.evaluate(
      () => (document.getElementById('scroller') as HTMLElement).scrollHeight,
    ),
  ).toBe(206);
  await page.evaluate(() => window.dispatchEvent(new Event('resize')));
  await expect(page.locator('#control')).toHaveCSS(
    '--astryx-hit-inset-bottom',
    '0px',
  );
  await expect
    .poll(async () =>
      page.evaluate(
        () => (document.getElementById('scroller') as HTMLElement).scrollHeight,
      ),
    )
    .toBe(200);
  await page.evaluate(() => window.dispatchEvent(new Event('resize')));
  await expect(page.locator('#control')).toHaveCSS(
    '--astryx-hit-inset-bottom',
    '0px',
  );
});

test('a wrapped control at the content end drops its band when content after it collapses', async ({
  page,
}) => {
  await openPage(
    page,
    `<div id="scroller"><div id="content"><div class="spacer"></div>
       <div id="wrapper"><button id="control">Tap</button></div><div id="tail"></div>
     </div></div>`,
    `#scroller { width: 200px; height: 200px; overflow-y: auto; }
     #content .spacer { height: 168px; }
     #tail { height: 10px; }`,
  );
  await watchButtons(page);
  await expect(page.locator('#control')).toHaveCSS(
    '--astryx-hit-inset-bottom',
    '6px',
  );
  // Only the content box resizes: the scroller, the wrapper and the control
  // keep their size and place.
  await page.evaluate(() => {
    (document.getElementById('tail') as HTMLElement).style.height = '0px';
  });
  await expect(page.locator('#control')).toHaveCSS(
    '--astryx-hit-inset-bottom',
    '0px',
  );
  await expect
    .poll(async () =>
      page.evaluate(
        () => (document.getElementById('scroller') as HTMLElement).scrollHeight,
      ),
    )
    .toBe(200);
});

test('a fixed control clamps at a fitting scroller that is its containing block through any trigger', async ({
  page,
}) => {
  const triggers = [
    'will-change: transform',
    'will-change: translate',
    'will-change: scale',
    'will-change: rotate',
    'will-change: contain',
    'will-change: offset-path',
    'transform-style: preserve-3d',
    'content-visibility: auto',
  ];
  await openPage(
    page,
    `<div id="grid">${triggers
      .map(
        (trigger, index) =>
          `<div class="scroller" style="${trigger}"><div class="spacer"></div><button id="fixed-${index}">Tap</button></div>`,
      )
      .join('')}</div>`,
    `#grid { display: grid; grid-template-columns: repeat(4, 80px);
       gap: 8px; }
     .scroller { width: 80px; height: 80px; overflow-y: auto; }
     .scroller .spacer { height: 48px; }
     .scroller button { position: fixed; top: 48px; left: 0; }`,
  );
  await watchButtons(page);
  for (const index of triggers.keys()) {
    await expect(page.locator(`#fixed-${index}`)).toHaveCSS(
      '--astryx-hit-inset-bottom',
      '0px',
    );
  }
  const heights = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.scroller')].map(
      element => `${element.scrollHeight} / ${element.clientHeight}`,
    ),
  );
  expect(heights).toEqual(triggers.map(() => '80 / 80'));
});

test('a control in an open popover keeps its reach past a transformed scroller around it', async ({
  page,
}) => {
  await openPage(
    page,
    `<div id="scroller"><div id="layer" popover="manual"><button id="control">Tap</button></div></div>`,
    `#scroller { width: 200px; height: 100px; overflow-y: auto;
       transform: translateZ(0); }
     #layer { margin: 0; padding: 0; border: 0; inset: 68px auto auto 0;
       overflow: visible; }`,
  );
  await page.evaluate(() => {
    (document.getElementById('layer') as HTMLElement).showPopover();
  });
  await watchButtons(page);
  await expect(page.locator('#control')).toHaveCSS(
    '--astryx-hit-inset-bottom',
    '6px',
  );
});

test('a resize pass on a list scrolled to its end reads no layout after a write in any frame', async ({
  page,
}) => {
  await openPage(
    page,
    `<div id="list"><div class="spacer"></div><button id="last">Last</button></div>`,
    `#list { width: 200px; height: 200px; box-sizing: border-box;
       padding-bottom: 4px; overflow-y: auto; }
     #list .spacer { height: 364px; }`,
  );
  await page.evaluate(() => {
    (document.getElementById('list') as HTMLElement).scrollTop = 200;
  });
  await watchButtons(page);
  await expect(page.locator('#last')).toHaveCSS(
    '--astryx-hit-inset-bottom',
    '4px',
  );
  await page.evaluate(() => {
    const log: string[] = [];
    window.passLog = log;
    const logCalls = (owner: object, name: string, entry: string): void => {
      // Each wrapped call returns an object or nothing.
      type Call = (...args: unknown[]) => object | undefined;
      const record = owner as Record<string, Call>;
      const original = record[name];
      record[name] = function (this: unknown, ...args: unknown[]) {
        log.push(entry);
        return original.apply(this, args);
      };
    };
    const logGets = (owner: object, names: string[]): void => {
      for (const name of names) {
        const descriptor = Object.getOwnPropertyDescriptor(owner, name);
        const get = descriptor?.get;
        if (descriptor == null || get == null) {
          continue;
        }
        Object.defineProperty(owner, name, {
          ...descriptor,
          get(this: unknown): number {
            log.push('read');
            return get.call(this) as number;
          },
        });
      }
    };
    logCalls(Element.prototype, 'getBoundingClientRect', 'read');
    logCalls(window, 'getComputedStyle', 'read');
    logCalls(CSSStyleDeclaration.prototype, 'setProperty', 'write');
    logGets(Element.prototype, [
      'clientWidth',
      'clientHeight',
      'clientTop',
      'clientLeft',
      'scrollWidth',
      'scrollHeight',
      'scrollTop',
      'scrollLeft',
    ]);
    logGets(HTMLElement.prototype, ['offsetWidth', 'offsetHeight']);
    const requestFrame = window.requestAnimationFrame.bind(window);
    window.passFrames = async count =>
      new Promise(resolve => {
        const step = (left: number): void => {
          if (left === 0) {
            resolve();
          } else {
            requestFrame(() => step(left - 1));
          }
        };
        step(count);
      });
    window.requestAnimationFrame = callback =>
      requestFrame(time => {
        log.push('frame');
        callback(time);
      });
    window.dispatchEvent(new Event('resize'));
  });
  // The pass and its next-frame read both land within these frames.
  await page.evaluate(async () => window.passFrames(4));
  const frames = await page.evaluate(() => {
    const split: string[][] = [];
    for (const entry of window.passLog) {
      if (entry === 'frame') {
        split.push([]);
      } else {
        split.at(-1)?.push(entry);
      }
    }
    return split;
  });
  const writing = frames.filter(frame => frame.includes('write'));
  expect(writing.length).toBeGreaterThan(0);
  for (const frame of writing) {
    expect(frame.slice(frame.indexOf('write'))).not.toContain('read');
  }
  await expect(page.locator('#last')).toHaveCSS(
    '--astryx-hit-inset-bottom',
    '4px',
  );
  const list = await page.evaluate(() => {
    const element = document.getElementById('list') as HTMLElement;
    return {scrollHeight: element.scrollHeight, scrollTop: element.scrollTop};
  });
  expect(list).toEqual({scrollHeight: 400, scrollTop: 200});
});
