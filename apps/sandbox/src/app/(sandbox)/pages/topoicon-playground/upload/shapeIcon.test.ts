// Copyright (c) Meta Platforms, Inc. and affiliates.
// @vitest-environment jsdom

/**
 * @file shapeIcon.test.ts
 * @position TopoIcon playground upload; from SVG text to an icon that morphs
 */

import fs from 'node:fs';
import {createRequire} from 'node:module';
import initPathKit, {type PathKit} from 'pathkit-wasm';
import {beforeAll, describe, expect, it, vi} from 'vitest';
import {countParts} from '../../../../../../../../packages/lab/src/topoicon/generate/topology';
import type * as Engine from '../engine';
import {
  AS_DRAWN,
  buildIcon,
  centrelines,
  strokeWidthOf,
  type Settings,
} from '../engine';
import {RASTER, rasterize} from '../precompute';
import {readModel} from './modelFile';
import {limitMemory, outlineOf, strokeWidthIn} from './outline';
import {readSvg, type SvgDrawing} from './readSvg';
import {shapeIcon} from './shapeIcon';
import {addIcon, emptyLibrary, finishLibrary} from './uploadedLibrary';

/** An icon with this name cannot be built while it has a filled drawing. */
const BAD_FILL = 'bad fill';
vi.mock('../engine', async importOriginal => {
  const engine = await importOriginal<typeof Engine>();
  return {
    ...engine,
    buildIcon: (...[library, name, settings]: Parameters<typeof buildIcon>) => {
      if (name === BAD_FILL && engine.hasStyle(library, name, 'filled')) {
        throw new Error('broken');
      }
      return engine.buildIcon(library, name, settings);
    },
  };
});

let kit: PathKit;
beforeAll(async () => {
  const file = createRequire(import.meta.url).resolve(
    'pathkit-wasm/bin/pathkit.wasm',
  );
  kit = await initPathKit({wasmBinary: new Uint8Array(fs.readFileSync(file))});
});

const LINE = 'fill="none" stroke="currentColor" stroke-width="2"';
const svg = (body: string, attributes = ''): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" ${attributes}>${body}</svg>`;

function convert(outline: string, filled?: string) {
  const drawing = readSvg(outline);
  const {icon, failed} = shapeIcon({
    name: 'icon',
    drawings: {
      outline: outlineOf(kit, drawing) ?? '',
      ...(filled && {filled: outlineOf(kit, readSvg(filled)) ?? ''}),
    },
    strokeWidth: strokeWidthIn(drawing),
  });
  const library = emptyLibrary();
  if (icon) {
    addIcon(library, icon);
  }
  return {icon, failed, library: finishLibrary(library)};
}

/** The area of an icon's ink in square units, and whether points have ink. */
function inkOf(source: string, change: Partial<Settings> = {}) {
  const {library} = convert(source);
  const {ink} = buildIcon(library, 'icon', {...AS_DRAWN, ...change});
  const cells = rasterize([{d: ink, rule: 'evenodd'}]);
  const perUnit = RASTER / 24;
  return {
    area: cells.reduce((sum, v) => sum + v, 0) / perUnit ** 2,
    at: (x: number, y: number) =>
      cells[Math.floor(y * perUnit) * RASTER + Math.floor(x * perUnit)] === 1,
    count: countParts([{d: ink, rule: 'evenodd'}]),
  };
}

describe('outlineOf and shapeIcon', () => {
  it.each([
    ['path', '<path d="M4 4H20V20H4Z"/>', 128],
    ['rect', '<rect x="4" y="4" width="16" height="16"/>', 128],
    ['circle', '<circle cx="12" cy="12" r="8"/>', 2 * Math.PI * 8 * 2],
    ['line', '<line x1="4" y1="12" x2="20" y2="12"/>', 32],
    ['polyline', '<polyline points="4,4 4,20 20,20"/>', 64],
    ['polygon', '<polygon points="4,4 4,20 20,20 20,4"/>', 128],
    ['ellipse', '<ellipse cx="12" cy="12" rx="8" ry="8"/>', 100.5],
  ])('outlines the stroke of a %s', (_, body, area) => {
    expect(inkOf(svg(`<g ${LINE}>${body}</g>`)).area).toBeCloseTo(area, -0.5);
  });

  it('draws the three line caps', () => {
    const line = (cap: string) =>
      inkOf(svg(`<path ${LINE} stroke-linecap="${cap}" d="M6 12h12"/>`));
    expect(line('butt').at(5.5, 12)).toBe(false);
    expect(line('square').at(5.2, 11.2)).toBe(true);
    expect(line('round').at(5.5, 12)).toBe(true);
    expect(line('round').at(5.1, 11.1)).toBe(false);
  });

  it('draws the three line joins, and the miter limit', () => {
    const corner = (join: string) =>
      inkOf(
        svg(
          `<path ${LINE} stroke-width="4" ${join} d="M6 20V6H20"/>`.replace(
            ' stroke-width="2"',
            '',
          ),
        ),
      );
    expect(corner('stroke-linejoin="miter"').at(4.2, 4.2)).toBe(true);
    expect(corner('stroke-linejoin="round"').at(4.2, 4.2)).toBe(false);
    expect(corner('stroke-linejoin="round"').at(4.8, 4.8)).toBe(true);
    expect(corner('stroke-linejoin="bevel"').at(4.8, 4.8)).toBe(false);
    expect(corner('stroke-miterlimit="1"').at(4.2, 4.2)).toBe(false);
  });

  it('draws a dot, which is a line without length', () => {
    const dot = inkOf(
      svg(`<path ${LINE} stroke-linecap="round" d="M12 12h.01"/>`),
    );
    expect(dot.count).toEqual({parts: 1, holes: 0});
    expect(dot.area).toBeCloseTo(Math.PI, 0);
  });

  it('keeps both fill rules', () => {
    const squares = 'd="M4 4h16v16h-16zM8 8h8v8h-8z"';
    expect(inkOf(svg(`<path ${squares}/>`)).count.holes).toBe(0);
    expect(
      inkOf(svg(`<path fill-rule="evenodd" ${squares}/>`)).count.holes,
    ).toBe(1);
  });

  it('scales a view box and strokes with it, and cuts at its edge', () => {
    const source = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <circle cx="128" cy="128" r="96" ${LINE.replace('"2"', '"16"')}/></svg>`;
    expect(convert(source).icon?.strokeWidth).toBe(1.5);
    const wide = inkOf(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 12"><path d="M4-6h16v30H4z"/></svg>',
    );
    expect(wide.area).toBeCloseTo(16 * 12, 0);
  });

  it('bends a stroke with its transform', () => {
    const ink = inkOf(
      svg(
        `<path ${LINE} transform="translate(12 12) scale(1 3)" d="M-6 0h12"/>`,
      ),
    );
    expect(ink.area).toBeCloseTo(12 * 6, 0);
  });

  it('joins strokes and fills into one drawing', () => {
    const {count} = inkOf(
      svg(`<g ${LINE}><path d="M4 12h16"/><path d="M12 4v16"/>
        <circle cx="12" cy="12" r="3" fill="currentColor"/></g>`),
    );
    expect(count).toEqual({parts: 1, holes: 0});
  });

  const HOUSE = `<g ${LINE} stroke-linecap="round" stroke-linejoin="round">
    <path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-6h4v6"/></g>`;

  it('keeps every part and hole on every axis', () => {
    const {count} = inkOf(svg(HOUSE));
    for (const change of [
      {sharpness: 1, squareEnds: 1},
      {sharpness: -1},
      {weight: 300},
      {weight: 700},
    ]) {
      expect(inkOf(svg(HOUSE), change).count, JSON.stringify(change)).toEqual(
        count,
      );
    }
    expect(inkOf(svg(HOUSE), {style: 'filled'}).area).toBeGreaterThan(
      inkOf(svg(HOUSE)).area * 1.5,
    );
    const {library} = convert(svg(HOUSE));
    const {wash} = buildIcon(library, 'icon', {...AS_DRAWN, style: 'duotone'});
    expect(wash).toMatch(/^M/);
    expect(centrelines(library, 'icon').nodes.length).toBeGreaterThan(0);
  });

  it.each([1, 1.5, 3])(
    'reads a stroke of %d and scales the weight by it',
    width => {
      const source = svg(
        `<circle cx="12" cy="12" r="8" ${LINE.replace('"2"', `"${width}"`)}/>`,
      );
      const {icon, library} = convert(source);
      expect(icon?.strokeWidth).toBe(width);
      expect(strokeWidthOf(library, 'icon')).toBe(width);
      const ratio = inkOf(source, {weight: 700}).area / inkOf(source).area;
      expect(ratio).toBeCloseTo(1.25, 1);
    },
  );

  it('measures the stroke of a filled outline, and finds none in a solid', () => {
    const ring = svg(
      '<path fill-rule="evenodd" d="M4 4h16v16H4zM5.5 5.5h13v13h-13z"/>',
    );
    expect(convert(ring).icon?.strokeWidth).toBeCloseTo(1.5, 1);
    const {icon} = convert(svg('<circle cx="12" cy="12" r="9"/>'));
    expect(icon).toMatchObject({strokeWidth: null, fill: null});
  });

  it('uses the filled drawing where one exists', () => {
    const ring = svg(`<circle cx="12" cy="12" r="8" ${LINE}/>`);
    const {icon} = convert(ring, svg('<circle cx="12" cy="12" r="9"/>'));
    expect(icon?.fill?.overlap).toBeGreaterThan(0.97);
    expect(icon?.drawings.filled?.surfaces).toHaveLength(1);
  });

  it('merges the many short curves that joining makes', () => {
    const {icon} = convert(svg(`<circle cx="12" cy="12" r="8" ${LINE}/>`));
    const [ring] = icon?.drawings.outline?.surfaces ?? [];
    expect(ring.holes).toHaveLength(1);
    expect(ring.outer.segments.length).toBeLessThanOrEqual(6);
  });
});

it('keeps the outline when the filled drawing breaks the icon', () => {
  const outline = 'M4 4H20V20H4ZM6 6V18H18V6Z';
  const job = {name: BAD_FILL, strokeWidth: 2};
  const {icon, failed} = shapeIcon({
    ...job,
    drawings: {outline, filled: 'M4 4H20V20H4Z'},
  });
  expect(failed).toEqual(['filled']);
  expect(icon).toEqual(shapeIcon({...job, drawings: {outline}}).icon);
});

it('keeps hostile names away from the prototype', () => {
  const {icon} = convert(svg('<circle cx="12" cy="12" r="9"/>'));
  const library = emptyLibrary();
  for (const name of ['toString', 'constructor']) {
    addIcon(library, {...icon!, name});
    expect(buildIcon(library, name, AS_DRAWN).ink).toMatch(/^M/);
    expect(
      buildIcon(finishLibrary(library), name, {...AS_DRAWN, weight: 700}).ink,
    ).toMatch(/^M/);
  }
  expect(Object.keys(library.model.icons)).toHaveLength(2);
  expect(({} as Record<string, unknown>).variants).toBeUndefined();
});

it.each([
  [
    'a stroke',
    `<circle cx="12" cy="12" r="8" ${LINE.replace('"2"', '"1.37"')}/>`,
  ],
  [
    'a stroke that is measured',
    '<path fill-rule="evenodd" d="M4 4h16v16H4zM5.37 5.37h13.26v13.26H5.37z"/>',
  ],
  ['a solid', '<path d="M4 4H20V20H4ZM12 6L18 18H6Z"/>'],
])('gives the same shapes again from a file, for %s', (_, body) => {
  const {library} = convert(svg(body));
  const [opened] = readModel(library.bytes!).icons;
  const again = emptyLibrary();
  addIcon(again, shapeIcon(opened).icon!);
  const reopened = finishLibrary(again);
  expect(reopened.bytes).toEqual(library.bytes);
  expect(reopened.shapes).toEqual(library.shapes);
  expect(reopened.strokeWidth).toBe(library.strokeWidth);
});

it('shows an icon whose strokes the graph cannot read', () => {
  const {icon} = convert(svg('<path d="M4 4H20V20H4Z"/>'));
  const library = emptyLibrary();
  addIcon(library, {...icon!, strokes: {}, strokeWidth: null});
  for (const change of [{}, {sharpness: 1, squareEnds: 1}, {weight: 800}]) {
    expect(
      buildIcon(finishLibrary(library), 'icon', {...AS_DRAWN, ...change}).ink,
    ).toMatch(/^M/);
  }
});

describe('what Skia returns', () => {
  const square: SvgDrawing = readSvg(svg('<path d="M4 4H20V20H4Z"/>'));
  /** A kit whose outlines all have this path data. */
  const returning = (text: string): PathKit => ({
    ...kit,
    NewPath: () =>
      Object.assign(Object.create(kit.NewPath()), {
        toSVGString: () => text,
        delete: () => {},
      }),
    FromSVGString: d =>
      Object.assign(Object.create(kit.FromSVGString(d)), {
        toSVGString: () => text,
        delete: () => {},
      }),
  });

  it.each([
    ['not a number', 'M0 0LNaN 5L5 5Z'],
    ['far away', 'M0 0L9e30 5L5 5Z'],
    ['other text', 'M0 0<script>'],
    ['too many segments', `M0 0${'L1 1L0 0'.repeat(30_000)}`],
  ])('is refused when it has %s', (_, text) => {
    expect(() => outlineOf(returning(text), square)).toThrow(RangeError);
  });

  it('cannot take more memory than the limit', () => {
    const {grow} = WebAssembly.Memory.prototype;
    try {
      limitMemory(4 * 65_536);
      const memory = new WebAssembly.Memory({initial: 1, maximum: 100});
      expect(memory.grow(3)).toBe(1);
      expect(() => memory.grow(1)).toThrow(RangeError);
    } finally {
      WebAssembly.Memory.prototype.grow = grow;
    }
  });
});
