// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file modelFile.test.ts
 * @position TopoIcon playground upload; files that are whole, damaged or hostile
 */

import {describe, expect, it} from 'vitest';
import {parse} from '../../../../../../../../packages/lab/src/topoicon/format/core';
import {encodeModel, packDrawing} from './encodeModel';
import {modelBytes, modelText, MOST_BYTES, readModel} from './modelFile';
import {RefusedSvg} from './readSvg';

const HOSTILE = [
  '*/ alert(1) /*',
  "'; throw 1; //",
  '`${globalThis.hacked = 1}`',
  '\n\u2028globalThis.hacked = 1',
  '</script><script>',
];
const variants = {
  outline: {
    drawing: packDrawing('M2 2H22V22H2ZM4 4H20V20H4Z')!,
    strokeWidth: 2,
  },
};
const encoded = (names: readonly string[]): Uint8Array<ArrayBuffer> =>
  encodeModel(names.map(name => ({name, variants})));
const BYTES = encoded(['box', '日本語', ...HOSTILE]);
const TEXT = modelText(BYTES, 7);

const bytesOf = (text: string): Uint8Array => new TextEncoder().encode(text);
const same = (a: Uint8Array, b: Uint8Array): boolean =>
  Buffer.from(a).equals(Buffer.from(b));

/** A repeatable stream of numbers from 0 to 1. */
function randomFrom(seed: number): () => number {
  let state = seed;
  return () => (state = (state * 48_271) % 2_147_483_647) / 2_147_483_647;
}

/** The result, or null when the file is refused. Any other error fails. */
function open(file: Uint8Array): ReturnType<typeof readModel> | null {
  try {
    return readModel(modelBytes(file));
  } catch (error) {
    expect(error).toBeInstanceOf(RefusedSvg);
    return null;
  }
}

describe('modelText', () => {
  it('is a module that gives the same bytes', async () => {
    const module = (await import(
      /* @vite-ignore */ `data:text/javascript;base64,${Buffer.from(TEXT).toString('base64')}`
    )) as {topoiconModel: Uint8Array};
    expect(Object.keys(module)).toEqual(['topoiconModel']);
    expect(same(module.topoiconModel, BYTES)).toBe(true);
    expect(Object.keys(parse(module.topoiconModel).icons)).toHaveLength(7);
    expect(globalThis).not.toHaveProperty('hacked');
  });

  it('has nothing of an icon name outside the base64 text', () => {
    const strip = (text: string): string =>
      text.replace(/'[A-Za-z0-9+/=]{40,}'/, '').replace(/Check: .*/, '');
    expect(strip(TEXT)).toBe(strip(modelText(encoded(HOSTILE), 7)));
    expect(TEXT).toMatch(/^[\x20-\x7e\n]+$/);
  });
});

describe('modelBytes', () => {
  it('finds the same bytes in both files', () => {
    expect(same(modelBytes(BYTES), BYTES)).toBe(true);
    expect(same(modelBytes(bytesOf(TEXT)), BYTES)).toBe(true);
    // A formatter can change the quotes and the line ends.
    const formatted = TEXT.replace(/=\n\s+'([^']+)'/, '= "$1"').replace(
      /\n/g,
      '\r\n',
    );
    expect(same(modelBytes(bytesOf(formatted)), BYTES)).toBe(true);
  });

  it.each([
    ['another file', 'export const a = 1;', 'it is not a TopoIcon file'],
    ['an empty file', '', 'it is not a TopoIcon file'],
    ['a text that ends early', TEXT.slice(0, 900), 'it is not complete'],
    ['no check', TEXT.replace(/\/\/ Check.*/, ''), 'it is not complete'],
    [
      'a changed letter',
      TEXT.replace(/'VFBPMw(.{30})./, "'VFBPMw$1_"),
      'its data is damaged',
    ],
    [
      'other data',
      TEXT.replace(/'VFBPMw(.{30})../, "'VFBPMw$1zz"),
      'its data is damaged',
    ],
    [
      'less data',
      TEXT.replace(/'VFBPMw.{4}/, "'VFBPMw"),
      'its data is damaged',
    ],
  ])('refuses %s', (_, text, reason) => {
    expect(() => modelBytes(bytesOf(text))).toThrow(reason);
  });

  it('refuses a large file before it reads it', () => {
    expect(() => modelBytes(new Uint8Array(MOST_BYTES * 2))).toThrow('larger');
  });
});

describe('readModel', () => {
  it('reads the drawings back, so they pack to the same file', () => {
    const {icons, refused} = readModel(BYTES);
    expect(refused).toEqual([]);
    const again = encodeModel(
      icons.map(({name, drawings, strokeWidth}) => ({
        name,
        variants: {
          outline: {drawing: packDrawing(drawings.outline ?? '')!, strokeWidth},
        },
      })),
    );
    expect(same(again, BYTES)).toBe(true);
  });

  it('refuses every file that ends early', () => {
    for (let length = 0; length < BYTES.length; length++) {
      expect(open(BYTES.slice(0, length))).toBeNull();
    }
  });

  it('survives random bytes and random changes', () => {
    const random = randomFrom(7);
    const byte = (): number => Math.floor(random() * 256);
    for (let round = 0; round < 4000; round++) {
      const file = BYTES.slice();
      if (round % 2) {
        for (let i = 4; i < file.length; i++) {
          file[i] = byte();
        }
      } else {
        for (let i = 0; i < 1 + (round % 4); i++) {
          file[4 + Math.floor(random() * (file.length - 4))] = byte();
        }
      }
      for (const {drawings} of open(file)?.icons ?? []) {
        expect(drawings.outline).toMatch(/^[-MLQCZ\d. ]+$/);
      }
    }
  });

  it('stops at counts that a file cannot hold', () => {
    const start = [0x54, 0x50, 0x4f, 0x33, 4, 24, 100, 0];
    const huge = [0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0x0f];
    for (const file of [
      [...start, ...huge],
      [...start, 0, ...huge],
      [...start, 0, 0, ...huge],
      [...start, 0, 0, 1, 4, ...huge],
      [...start, 0, 0, 0, ...huge],
    ]) {
      expect(open(Uint8Array.from([...file, ...Array(50_000).fill(0)]))).toBe(
        null,
      );
    }
  });

  it('leaves out an icon that repeats one contour too often', () => {
    const square = variants.outline.drawing.surfaces[0];
    const many = encodeModel([
      {
        name: 'many',
        variants: {
          outline: {
            drawing: {surfaces: Array(5000).fill(square)},
            strokeWidth: 2,
          },
        },
      },
      {name: 'box', variants},
    ]);
    const {icons, refused} = readModel(many);
    expect(icons.map(({name}) => name)).toEqual(['box']);
    expect(refused[0]).toEqual({
      name: 'many',
      reason: 'it has too many curves',
    });
  });
});
