// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file engine.test.ts
 * @input The models and the shape data that the playground loads
 * @output Fails when the icon list or the calendar and bell shape data do not
 *   fit a model or the Lab code, or when an icon does not build
 * @position TopoIcon playground; runs in the repository's node Vitest project
 */

import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {describe, expect, it} from 'vitest';
import {frameOverflow} from '../../../../../../../packages/lab/src/topoicon/__tests__/harness';
import {parse} from '../../../../../../../packages/lab/src/topoicon/generate/modulate';
import {flattenSegment} from '../../../../../../../packages/lab/src/topoicon/generate/strokeGraph';
import {countParts} from '../../../../../../../packages/lab/src/topoicon/generate/topology';
import {AS_DRAWN, buildIcon, openLibrary, type Settings} from './engine';
import {
  LIBRARY_IDS,
  MODEL_FILES,
  STROKE_WIDTH,
  translateName,
  type LibraryId,
} from './libraryInfo';
import {precompute} from './precompute';

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (file: string) => fs.readFileSync(path.join(here, file));

function open(id: LibraryId) {
  const bytes = new Uint8Array(read(MODEL_FILES[id]));
  const shapes = JSON.parse(read(`data/${id}.shapes.json`).toString());
  return {bytes, shapes, library: openLibrary(bytes, STROKE_WIDTH[id], shapes)};
}

const STYLES: ReadonlyArray<Partial<Settings>> = [
  {},
  {sharpness: -1, weight: 300},
  {sharpness: 1, squareEnds: 1},
  {style: 'filled', sharpness: 1, squareEnds: 1},
  {style: 'duotone', sharpness: 0.5},
  {style: 'duotone', isPixel: true, size: 16, isThickenedWhenSmall: true},
];

describe.each(LIBRARY_IDS)('TopoIcon playground: %s', id => {
  const {bytes, shapes, library} = open(id);

  it('has shape data that the Lab code still produces', () => {
    expect(Object.keys(shapes.strokes).sort()).toEqual(library.names);
    const names = ['calendar', 'bell'];
    const fresh = precompute(bytes, STROKE_WIDTH[id], names);
    for (const name of names) {
      expect(fresh.strokes[name]).toEqual(shapes.strokes[name]);
      expect(fresh.fills[name]).toEqual(shapes.fills[name]);
    }
  });

  it.each(STYLES)('builds every icon with %o', change => {
    for (const name of library.names) {
      const {ink} = buildIcon(library, name, {...AS_DRAWN, ...change});
      expect(ink, name).toMatch(/^M/);
      expect(ink, name).not.toMatch(/NaN|undefined|Infinity/);
    }
  });

  it('keeps every part and hole when corners and ends get sharp', () => {
    const count = (name: string, change: Partial<Settings>) =>
      countParts([
        {
          rule: 'evenodd',
          d: buildIcon(library, name, {...AS_DRAWN, ...change}).ink,
        },
      ]);
    for (const name of library.names) {
      expect(count(name, {sharpness: 1, squareEnds: 1}), name).toEqual(
        count(name, {}),
      );
    }
  });

  it.each([-1, 0.95])('keeps heavy icons in the frame at %d', sharpness => {
    for (const name of library.names) {
      for (const style of ['outline', 'filled'] as const) {
        const {ink} = buildIcon(library, name, {
          ...AS_DRAWN,
          style,
          sharpness,
          weight: 700,
        });
        const outline = parse(ink).flatMap(s =>
          s.kind === 'Z' ? [] : s.kind === 'M' ? [s.end] : flattenSegment(s),
        );
        expect(frameOverflow([outline]), `${name} ${style}`).toBeLessThan(0.01);
      }
    }
  });

  it('has the icons of the samples', () => {
    for (const name of ['mail', 'folder-plus', 'heart', 'search', 'calendar']) {
      expect(library.names).toContain(translateName(name, 'lucide', id));
    }
  });
});
