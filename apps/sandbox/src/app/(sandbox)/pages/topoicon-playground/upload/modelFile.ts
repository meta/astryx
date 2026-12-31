// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file modelFile.ts
 * @input The bytes of a TopoIcon model, or a file that a person chose
 * @output Exports `modelText`, the model as a source file, `modelBytes`, which
 *   finds the model in either file, and `readModel`, which reads its drawings
 * @position TopoIcon playground upload; saves and opens the icons
 *
 * A chosen file is not trusted. The text file is never run or imported: only
 * its base64 text is read.
 */

import {
  isV3Bytes,
  parse,
} from '../../../../../../../../packages/lab/src/topoicon/format/core';
import type {
  LoopRecord,
  Model,
  Point,
} from '../../../../../../../../packages/lab/src/topoicon/format/types';
import type {DrawnStyle} from '../engine';
import {strokeOfWeight} from './encodeModel';
import {LIMITS, RefusedSvg} from './readSvg';

/** The largest model that the page opens. */
export const MOST_BYTES = 8 * 1024 * 1024;
/** The source file is base64 with a header. */
export const MOST_FILE_BYTES = Math.ceil((MOST_BYTES * 4) / 3) + 4096;
const MOST_ICONS = 1000;
const MOST_NAME = 1000;
/** How far outside the frame a point may be, in units. */
const MOST_OUTSIDE = 24;

// --------------------------------------------------------------- write

function checksum(bytes: Uint8Array): string {
  // CRC-32. It finds damage, not a person who wants to deceive.
  let crc = ~0;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (~crc >>> 0).toString(16).padStart(8, '0');
}

function base64Of(bytes: Uint8Array): string {
  let text = '';
  // A call takes a limited number of arguments.
  for (let i = 0; i < bytes.length; i += 0x8000) {
    text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(text);
}

/**
 * The model as a source file without type syntax, so it is TypeScript and
 * JavaScript. It has no icon name outside the base64 text: a name comes from a
 * file and could hold code.
 */
export function modelText(bytes: Uint8Array, iconCount: number): string {
  return `// TopoIcon model: ${Number(iconCount)} icons, format version ${Number(bytes[4])}.
// Check: ${bytes.length} bytes, CRC-32 ${checksum(bytes)}
//
// Made in the browser with the Astryx TopoIcon playground. TopoIcon is an
// experiment in @astryxdesign/lab, and the format can change.
//
//   import {IconNext, topoiconGlyphs} from '@astryxdesign/lab';
//   import {topoiconModel} from './topoicon-icons';
//
//   const glyphs = topoiconGlyphs(topoiconModel);
//   <IconNext icon={glyphs['icon-name']} weight={500} variant="outline" />
//
// Lab draws a stroke of 2 units at weight 500, and 0.25 units more or less for
// each 100. This file can also have the ending .js.

const MODEL =
  '${base64Of(bytes)}';

export const topoiconModel = Uint8Array.from(atob(MODEL), character =>
  character.charCodeAt(0),
);
`;
}

// ---------------------------------------------------------------- read

function refuse(reason: string): never {
  throw new RefusedSvg(reason);
}

/** The bytes of a model from a binary file or from the text of a source file. */
export function modelBytes(file: Uint8Array): Uint8Array {
  if (file.length > MOST_FILE_BYTES) {
    refuse(`it is larger than ${MOST_BYTES / 1024 / 1024} MB`);
  }
  if (isV3Bytes(file)) {
    return file;
  }
  const text = new TextDecoder().decode(file);
  const start = /\bMODEL\s*=\s*(["'`])/.exec(text);
  if (!start) {
    return refuse('it is not a TopoIcon file');
  }
  const from = start.index + start[0].length;
  const end = text.indexOf(start[1], from);
  const check = /^\/\/ Check: (\d+) bytes, CRC-32 ([0-9a-f]{8})\s*$/m.exec(
    text,
  );
  if (end < 0 || !check) {
    return refuse('it is not complete');
  }
  let binary: string;
  try {
    binary = atob(text.slice(from, end));
  } catch {
    return refuse('its data is damaged');
  }
  const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
  return bytes.length === Number(check[1]) && checksum(bytes) === check[2]
    ? bytes
    : refuse('its data is damaged');
}

/** One icon of a file. Its path data is written here, from checked numbers. */
export interface ModelDrawings {
  name: string;
  drawings: Partial<Record<DrawnStyle, string>>;
  /** Null where the file gives no stroke. */
  strokeWidth: number | null;
}

export interface OpenedModel {
  icons: ModelDrawings[];
  /** Icons and variants that are left out, with the reason. */
  refused: Array<{name: string; reason: string}>;
}

/** Path data of the loops that a drawing names, or an error. */
function pathOf(
  {loops, quant}: Model,
  surfaces: ReadonlyArray<{outer: number; holes: number[]}>,
): string {
  let left: number = LIMITS.segments;
  const write = (points: readonly Point[]): string =>
    points
      .flat()
      .map(value => {
        const at = value / quant;
        return at >= -MOST_OUTSIDE && at <= 24 + MOST_OUTSIDE
          ? at
          : refuse('a number is out of range');
      })
      .join(' ');
  const contour = (index: number): string => {
    const loop: LoopRecord | undefined = loops[index];
    if (!loop) {
      return refuse('a contour is missing');
    }
    left -= loop.segments.length + 1;
    if (left < 0) {
      refuse('it has too many curves');
    }
    return `M${write([loop.start])}${loop.segments
      .map(([verb, points]) => 'LQC'[verb] + write(points))
      .join('')}Z`;
  };
  let d = '';
  for (const {outer, holes} of surfaces) {
    d += contour(outer);
    for (const hole of holes) {
      d += contour(hole);
    }
  }
  return d || refuse('it has no contours');
}

/**
 * Reads the drawings of a model. Lab's reader takes at least one byte for each
 * thing that a file announces, so the size limit is a limit on its work too.
 */
export function readModel(bytes: Uint8Array): OpenedModel {
  if (bytes.length > MOST_BYTES) {
    refuse(`it is larger than ${MOST_BYTES / 1024 / 1024} MB`);
  }
  let model: Model;
  try {
    model = parse(bytes);
  } catch {
    return refuse(
      'it is damaged, or it has a format that this page cannot read',
    );
  }
  if (model.grid !== 24 || !(model.quant >= 1 && model.quant <= 1000)) {
    refuse('its grid is not 24 units');
  }
  const names = Object.keys(model.icons);
  if (!names.length) {
    refuse('it has no icons');
  }
  if (names.length > MOST_ICONS) {
    refuse(`it has more than ${MOST_ICONS} icons`);
  }
  const refused: OpenedModel['refused'] = [];
  const icons = names.flatMap((name): ModelDrawings[] => {
    const shown = name.slice(0, 100);
    if (!name || name.length > MOST_NAME || /\p{Surrogate}/u.test(name)) {
      refused.push({name: shown, reason: 'its name is not valid'});
      return [];
    }
    const drawings: ModelDrawings['drawings'] = {};
    let strokeWidth: number | null = null;
    for (const [style, variant] of Object.entries(model.icons[name].variants)) {
      if (style !== 'outline' && style !== 'filled') {
        refused.push({
          name: shown,
          reason: 'only its outline and filled drawings are read',
        });
      } else if ('surfaces' in variant) {
        try {
          drawings[style] = pathOf(model, variant.surfaces);
          const weight = variant.axes?.weight;
          // Weight 1 is also what thinner strokes get.
          if (style === 'outline' && weight && weight > 1 && weight <= 2000) {
            strokeWidth = strokeOfWeight(weight);
          }
        } catch (error) {
          if (!(error instanceof RefusedSvg)) {
            throw error;
          }
          refused.push({name: shown, reason: error.message});
        }
      }
    }
    if (!drawings.outline) {
      refused.push({name: shown, reason: 'it has no outline drawing'});
      return [];
    }
    return [{name, drawings, strokeWidth}];
  });
  return {icons, refused};
}
