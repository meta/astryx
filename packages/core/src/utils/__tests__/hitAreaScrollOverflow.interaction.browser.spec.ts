// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file hitAreaScrollOverflow.interaction.browser.spec.ts
 * @input The hit-area runtime and logical scroll geometry bundled for a
 *   phone-sized touch page
 * @output Proves a coarse hit band stops at reachable scroll container edges
 *   (vertical, horizontal, RTL, padded, fitting, scrolling, stale-band,
 *   collapsing content, fixed/absolute triggers, box-less/inline wrappers,
 *   open shadow/slot, open popover, scale/zoom) with no read after a write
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
  button { position: relative; display: block; width: 32px; height: 32px;
    margin: 0; padding: 0; border: 0; box-sizing: border-box; }
  @media (pointer: coarse) {
    button::after {
      content: ""; position: absolute;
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
  await page.setContent(
    `<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>html, body, .spacer, .row, .item { margin: 0; padding: 0; } ${HIT_BAND_CSS} ${css}</style>${body}`,
  );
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

async function expectInset(
  page: Page,
  selector: string,
  value: string,
  side: 'top' | 'right' | 'bottom' | 'left' = 'bottom',
): Promise<void> {
  await expect(page.locator(selector)).toHaveCSS(
    `--astryx-hit-inset-${side}`,
    value,
  );
}

async function scrollRatios(
  page: Page,
  selector: string,
  axis: 'y' | 'x' = 'y',
): Promise<string[]> {
  return page.evaluate(
    ({selector, axis}) =>
      [...document.querySelectorAll<HTMLElement>(selector)].map(el =>
        axis === 'x'
          ? `${el.scrollWidth} / ${el.clientWidth}`
          : `${el.scrollHeight} / ${el.clientHeight}`,
      ),
    {selector, axis},
  );
}

test('a fitting ScrollableArea pattern stays clipped, unpromoted and tappable', async ({
  page,
}) => {
  await openPage(
    page,
    `<div id="viewport"><div data-scroll-content><div class="spacer"></div><button id="control">Tap</button></div></div>`,
    `#viewport { width: 200px; height: 200px; overflow: clip; }
     [data-scroll-content] { min-width: 100%; min-height: 100%; box-sizing: border-box; }
     .spacer { height: 168px; }`,
  );
  await watchButtons(page);
  await expectInset(page, '#control', '0px');
  const state = await page.evaluate(() => {
    const viewport = document.getElementById('viewport') as HTMLElement;
    const {writingMode, direction} = getComputedStyle(viewport);
    const sg = window.scrollGeometryProof;
    const mapping = sg.getLogicalAxisMapping(writingMode, direction);
    if (
      sg.measureLogicalOverflowGeometry(viewport, 'block', mapping) === true ||
      sg.measureLogicalScrollAxis(viewport, 'block', mapping)?.isScrollable ===
        true
    ) {
      viewport.style.overflowY = 'auto';
      viewport.setAttribute('data-scrollable-block', 'true');
      viewport.tabIndex = 0;
    }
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
  await expectInset(page, '#control', '6px', 'top');
  await page.evaluate(() => {
    window.controlClicks = 0;
    document
      .getElementById('control')
      ?.addEventListener('click', () => window.controlClicks++);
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
    `<div id="fitting" class="box"><div class="spacer"></div><button id="edge">Tap</button></div>
     <div id="sheet" class="box">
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
  await expectInset(page, '#edge', '0px');
  await expectInset(page, '#last-row', '0px');
  expect(await scrollRatios(page, '.box')).toEqual(['200 / 200', '192 / 192']);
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
  await expectInset(page, '#mid-button', '6px');
  await expectInset(page, '#end-button', '0px');
  expect(await scrollRatios(page, '.scroller')).toEqual([
    '400 / 200',
    '400 / 200',
  ]);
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
  await expectInset(page, '#ltr-button', '0px', 'right');
  await expectInset(page, '#rtl-button', '0px', 'left');
  expect(await scrollRatios(page, '.horizontal', 'x')).toEqual([
    '200 / 200',
    '200 / 200',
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
  await expectInset(page, '#control', '4px');
  expect(await scrollRatios(page, '#padded')).toEqual(['200 / 200']);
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
  await expectInset(page, '#control', '6px');
  await page.evaluate(() => {
    (document.getElementById('spacer') as HTMLElement).style.height = '168px';
  });
  expect(await scrollRatios(page, '#scroller')).toEqual(['206 / 200']);
  await page.evaluate(() => window.dispatchEvent(new Event('resize')));
  await expectInset(page, '#control', '0px');
  await expect
    .poll(async () => scrollRatios(page, '#scroller'))
    .toEqual(['200 / 200']);
  await page.evaluate(() => window.dispatchEvent(new Event('resize')));
  await expectInset(page, '#control', '0px');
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
  await expectInset(page, '#control', '6px');
  // Only the content box resizes: the scroller, the wrapper and the control
  // keep their size and place.
  await page.evaluate(() => {
    (document.getElementById('tail') as HTMLElement).style.height = '0px';
  });
  await expectInset(page, '#control', '0px');
  await expect
    .poll(async () => scrollRatios(page, '#scroller'))
    .toEqual(['200 / 200']);
});

test('a fixed or absolute control clamps at a fitting scroller that is its containing block through any trigger', async ({
  page,
}) => {
  const fixedTriggers = [
    ...'transform: translateZ(0)|translate: 1px|scale: 1|rotate: 1deg|perspective: 100px|transform-style: preserve-3d|filter: blur(0)|backdrop-filter: blur(0)|content-visibility: auto|offset-path: ray(0deg); offset-rotate: 0deg|offset-position: 10px 10px'.split(
      '|',
    ),
    ...'layout paint strict content'.split(' ').map(v => `contain: ${v}`),
    ...'transform translate scale rotate perspective transform-style filter backdrop-filter contain offset offset-path offset-position -webkit-transform -webkit-perspective -webkit-filter -webkit-transform-style TRANSFORM'
      .split(' ')
      .concat('opacity, rotate')
      .map(name => `will-change: ${name}`),
  ];
  const triggers: [string, string][] = [
    ...fixedTriggers.map((t): [string, string] => ['fixed', t]),
    ['absolute', 'will-change: position'],
  ];
  await openPage(
    page,
    `<div id="grid">${triggers
      .map(
        ([position, trigger], index) =>
          `<div class="scroller" style="${trigger}"><div class="spacer"></div><button id="escape-${index}" class="${position}">Tap</button></div>`,
      )
      .join('')}</div>`,
    `#grid { display: grid; grid-template-columns: repeat(6, 56px); gap: 4px; }
     .scroller { width: 56px; height: 56px; overflow-y: auto; }
     .scroller .spacer { height: 24px; }
     .scroller button { top: 24px; left: 0; }
     .scroller button.fixed { position: fixed; }
     .scroller button.absolute { position: absolute; }`,
  );
  await watchButtons(page);
  for (const index of triggers.keys()) {
    await expectInset(page, `#escape-${index}`, '0px');
  }
  expect(await scrollRatios(page, '.scroller')).toEqual(
    triggers.map(() => '56 / 56'),
  );
});

test('a fixed control keeps its reach past a scroller whose will-change names no containing-block trigger', async ({
  page,
}) => {
  await openPage(
    page,
    `<div id="scroller"><div class="spacer"></div><button id="control">Tap</button></div>`,
    `#scroller { width: 200px; height: 100px; overflow-y: auto;
       will-change: transform-origin, transform-box, perspective-origin,
         offset-rotate, contain-intrinsic-size, -webkit-backdrop-filter; }
     #scroller .spacer { height: 68px; }
     #control { position: fixed; top: 68px; left: 0; }`,
  );
  await watchButtons(page);
  await expectInset(page, '#control', '6px');
});

test('display: contents and non-replaced inline wrappers follow Chromium containing-block rules', async ({
  page,
}) => {
  const cases: ReadonlyArray<[string, string, boolean, string]> = [
    ['contents; will-change: transform', 'fixed', true, '6px'],
    ['contents; filter: blur(0)', 'fixed', true, '6px'],
    ['contents; position: relative', 'absolute', true, '6px'],
    ['contents; position: fixed', 'static', false, '0px'],
    ['inline; transform: translateZ(0)', 'fixed', true, '6px'],
    ['inline; contain: layout', 'fixed', true, '6px'],
    ['inline; filter: blur(0)', 'fixed', false, '0px'],
    ['inline; position: relative', 'absolute', false, '0px'],
    ['inline list-item; transform: translateZ(0)', 'fixed', true, '6px'],
    ['inline list-item; will-change: transform', 'fixed', true, '6px'],
    ['inline list-item; contain: layout', 'fixed', true, '6px'],
    ['inline list-item; filter: blur(0)', 'fixed', false, '0px'],
  ];
  await openPage(
    page,
    `<div id="grid">${cases
      .map(([wrapperStyle, pos, escapes], index) => {
        const top = Math.floor(index / 4) * 96 + 48;
        const left = (index % 4) * 96;
        const btnStyle = escapes
          ? `position: ${pos}; top: ${top}px; left: ${left}px`
          : pos === 'static'
            ? 'position: relative'
            : `position: ${pos}; top: 0; left: 0`;
        return `<div class="scroller"><div class="spacer"></div><span style="display: ${wrapperStyle}"><button id="wrap-${index}" style="${btnStyle}">Tap</button></span></div>`;
      })
      .join('')}</div>`,
    `#grid { display: grid; grid-template-columns: repeat(4, 80px); gap: 16px; }
     .scroller { width: 80px; height: 80px; overflow-y: auto; font-size: 0;
       line-height: 0; }
     .scroller span { list-style: none; }
     .scroller .spacer { height: 48px; }`,
  );
  await watchButtons(page);
  for (const [index, [, , , expectedInset]] of cases.entries()) {
    await expectInset(page, `#wrap-${index}`, expectedInset);
  }
  expect(await scrollRatios(page, '.scroller')).toEqual(
    cases.map(() => '80 / 80'),
  );
});

test('a control in an open shadow tree clamps at the fitting scroller around its host or its slot', async ({
  page,
}) => {
  await openPage(
    page,
    `<div id="outer" class="scroller"><div id="inner-host"></div></div>
     <div id="slot-host"><div class="spacer"></div><button id="slotted">Tap</button></div>`,
    `.scroller { width: 200px; height: 200px; overflow-y: auto; }
     .spacer { height: 168px; }`,
  );
  await page.evaluate(hitBandCss => {
    const inner = (
      document.getElementById('inner-host') as HTMLElement
    ).attachShadow({mode: 'open'});
    inner.innerHTML = `<style>${hitBandCss} .spacer { height: 168px; margin: 0; }</style><div class="spacer"></div><button id="shadowed">Tap</button>`;
    const slotHost = (
      document.getElementById('slot-host') as HTMLElement
    ).attachShadow({mode: 'open'});
    slotHost.innerHTML = `<style>#slot-scroller { width: 200px; height: 200px; overflow-y: auto; }</style><div id="slot-scroller"><slot></slot></div>`;
    const {watchHitArea, writeHitInsets} = window.hitAreaProof;
    for (const control of [
      inner.getElementById('shadowed'),
      document.getElementById('slotted'),
    ] as HTMLElement[]) {
      watchHitArea(control, insets => writeHitInsets(control, insets));
    }
  }, HIT_BAND_CSS);
  await expectInset(page, '#shadowed', '0px');
  await expectInset(page, '#slotted', '0px');
  const heights = await page.evaluate(() =>
    [
      document.getElementById('outer') as HTMLElement,
      document
        .getElementById('slot-host')
        ?.shadowRoot?.getElementById('slot-scroller') as HTMLElement,
    ].map(element => `${element.scrollHeight} / ${element.clientHeight}`),
  );
  expect(heights).toEqual(['200 / 200', '200 / 200']);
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
  await expectInset(page, '#control', '6px');
});

test('scale and zoom on a container or a subtree between container and control clamp in screen px', async ({
  page,
}) => {
  const cases: ReadonlyArray<[string, string, number, string]> = [
    ['', 'transform: scale(0.5); transform-origin: 0 0;', 100, '6px'],
    ['', 'transform: scale(2); transform-origin: 0 0;', 68, '0px'],
    ['', 'zoom: 0.5;', 100, '6px'],
    ['', 'zoom: 2;', 68, '0px'],
    ['transform: scale(0.5); transform-origin: 0 0;', '', 168, '0px'],
  ];
  await openPage(
    page,
    cases
      .map(
        ([outerCss, wrapCss, spacerH], i) =>
          `<div class="cell" style="${outerCss}"><div class="scroller"><div style="${wrapCss}"><div style="height:${spacerH}px"></div><button id="sc-${i}">Tap</button></div></div></div>`,
      )
      .join(''),
    `body { display: grid; grid-template-columns: repeat(2, 160px); gap: 8px; }
     .scroller { width: 150px; height: 200px; overflow-y: auto; }`,
  );
  await watchButtons(page);
  for (const [i, [, , , expected]] of cases.entries()) {
    await expectInset(page, `#sc-${i}`, expected);
  }
  expect(await scrollRatios(page, '.scroller')).toEqual(
    cases.map(() => '200 / 200'),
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
  await expectInset(page, '#last', '4px');
  await page.evaluate(() => {
    const log: string[] = [];
    window.passLog = log;
    const logCalls = (owner: object, name: string, entry: string): void => {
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
        const d = Object.getOwnPropertyDescriptor(owner, name);
        const get = d?.get;
        if (d != null && get != null) {
          Object.defineProperty(owner, name, {
            ...d,
            get(this: unknown): number {
              log.push('read');
              return get.call(this) as number;
            },
          });
        }
      }
    };
    logCalls(Element.prototype, 'getBoundingClientRect', 'read');
    logCalls(window, 'getComputedStyle', 'read');
    logCalls(CSSStyleDeclaration.prototype, 'setProperty', 'write');
    logGets(
      Element.prototype,
      'clientWidth clientHeight clientTop clientLeft scrollWidth scrollHeight scrollTop scrollLeft'.split(
        ' ',
      ),
    );
    logGets(HTMLElement.prototype, ['offsetWidth', 'offsetHeight']);
    const requestFrame = window.requestAnimationFrame.bind(window);
    window.passFrames = async count =>
      new Promise(resolve => {
        const step = (left: number): void =>
          left === 0 ? resolve() : void requestFrame(() => step(left - 1));
        step(count);
      });
    window.requestAnimationFrame = cb =>
      requestFrame(time => (log.push('frame'), cb(time)));
    window.dispatchEvent(new Event('resize'));
  });
  // The pass and its next-frame read both land within these frames.
  await page.evaluate(async () => window.passFrames(4));
  const frames = await page.evaluate(() =>
    window.passLog.reduce<string[][]>(
      (split, entry) => (
        entry === 'frame' ? split.push([]) : split.at(-1)?.push(entry),
        split
      ),
      [],
    ),
  );
  const writing = frames.filter(frame => frame.includes('write'));
  expect(writing.length).toBeGreaterThan(0);
  for (const frame of writing) {
    expect(frame.slice(frame.indexOf('write'))).not.toContain('read');
  }
  await expectInset(page, '#last', '4px');
  const list = await page.evaluate(() => {
    const element = document.getElementById('list') as HTMLElement;
    return {scrollHeight: element.scrollHeight, scrollTop: element.scrollTop};
  });
  expect(list).toEqual({scrollHeight: 400, scrollTop: 200});
});
