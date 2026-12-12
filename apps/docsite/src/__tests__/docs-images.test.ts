// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The docs images build check: every file a docs picture names is a
 * still PNG, JPEG, or WebP of a known size, an `@2x` file has even
 * dimensions, a dark file matches its light one, and no file in
 * public/docs-images goes unnamed. Expected sizes and messages are written by
 * hand from those rules.
 */

import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {deflateSync} from 'node:zlib';
import {afterEach, beforeEach, describe, expect, it} from 'vitest';
import {
  collectDocImages,
  docImageUses,
  ignoredFileNames,
  isAnimated,
} from '../../scripts/lib/docs-images.mjs';

let publicDir = '';

beforeEach(() => {
  publicDir = fs.mkdtempSync(path.join(os.tmpdir(), 'docs-images-'));
});

afterEach(() => {
  fs.rmSync(publicDir, {recursive: true, force: true});
});

function crc32(bytes: Buffer): number {
  let crc = ~0;
  for (const byte of bytes) {
    crc ^= byte;
    for (let k = 0; k < 8; k++) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }
  return ~crc >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

/** A solid PNG of `width`×`height`; `animated` adds an APNG `acTL` chunk. */
function png(width: number, height: number, animated = false): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8);
  const rows = Buffer.alloc((width * 3 + 1) * height);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    ...(animated ? [chunk('acTL', Buffer.alloc(8))] : []),
    chunk('IDAT', deflateSync(rows)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** A WebP header with the VP8X animation flag set. */
function animatedWebp(): Buffer {
  const bytes = Buffer.alloc(30);
  bytes.write('RIFF', 0, 'latin1');
  bytes.write('WEBP', 8, 'latin1');
  bytes.write('VP8X', 12, 'latin1');
  bytes[20] = 0x02;
  return bytes;
}

/** A RIFF chunk: its type, little-endian size, data, and a pad byte if odd. */
function riffChunk(type: string, data: Buffer): Buffer {
  const size = Buffer.alloc(4);
  size.writeUInt32LE(data.length);
  const pad = data.length % 2 === 1 ? [Buffer.alloc(1)] : [];
  return Buffer.concat([Buffer.from(type, 'latin1'), size, data, ...pad]);
}

/** A WebP file holding `chunks`. */
function webp(...chunks: Buffer[]): Buffer {
  const body = Buffer.concat([Buffer.from('WEBP', 'latin1'), ...chunks]);
  const size = Buffer.alloc(4);
  size.writeUInt32LE(body.length);
  return Buffer.concat([Buffer.from('RIFF', 'latin1'), size, body]);
}

/** A VP8X chunk with `flags`: 0x08 has EXIF, 0x02 is animated. */
function vp8x(flags: number): Buffer {
  const data = Buffer.alloc(10);
  data[0] = flags;
  return riffChunk('VP8X', data);
}

function write(site: string, bytes: Buffer) {
  const file = path.join(publicDir, ...site.split('/').filter(Boolean));
  fs.mkdirSync(path.dirname(file), {recursive: true});
  fs.writeFileSync(file, bytes);
}

const where = '/docs/pics › One';

describe('collectDocImages', () => {
  it('gives each file its CSS size, halving an @2x file', () => {
    write('/docs-images/pics/a@2x.png', png(640, 320));
    write('/docs-images/pics/a@2x.dark.png', png(640, 320));
    write('/docs-images/pics/b.png', png(200, 100));
    expect(
      collectDocImages(publicDir, [
        {
          src: '/docs-images/pics/a@2x.png',
          darkSrc: '/docs-images/pics/a@2x.dark.png',
          where,
        },
        {src: '/docs-images/pics/b.png', where},
      ]),
    ).toEqual({
      '/docs-images/pics/a@2x.dark.png': {width: 320, height: 160},
      '/docs-images/pics/a@2x.png': {width: 320, height: 160},
      '/docs-images/pics/b.png': {width: 200, height: 100},
    });
  });

  const cases: [
    string,
    () => Parameters<typeof collectDocImages>[1],
    RegExp,
  ][] = [
    [
      'a missing file',
      () => [{src: '/docs-images/pics/none.png', where}],
      /names no file/,
    ],
    [
      'an unreadable size',
      () => {
        write('/docs-images/pics/t.png', Buffer.from('not a png'));
        return [{src: '/docs-images/pics/t.png', where}];
      },
      /cannot read its pixel size/,
    ],
    [
      'an APNG',
      () => {
        write('/docs-images/pics/m.png', png(10, 10, true));
        return [{src: '/docs-images/pics/m.png', where}];
      },
      /is animated/,
    ],
    [
      'an odd @2x file',
      () => {
        write('/docs-images/pics/o@2x.png', png(11, 10));
        return [{src: '/docs-images/pics/o@2x.png', where}];
      },
      /an @2x file has even pixel dimensions/,
    ],
    [
      'a dark file of another density',
      () => {
        write('/docs-images/pics/d@2x.png', png(20, 10));
        write('/docs-images/pics/d.dark.png', png(20, 10));
        return [
          {
            src: '/docs-images/pics/d@2x.png',
            darkSrc: '/docs-images/pics/d.dark.png',
            where,
          },
        ];
      },
      /differ in density/,
    ],
    [
      'a dark file of another size',
      () => {
        write('/docs-images/pics/s.png', png(20, 10));
        write('/docs-images/pics/s.dark.png', png(22, 10));
        return [
          {
            src: '/docs-images/pics/s.png',
            darkSrc: '/docs-images/pics/s.dark.png',
            where,
          },
        ];
      },
      /a dark file matches its light one/,
    ],
    [
      'a file no image names',
      () => {
        write('/docs-images/pics/a.png', png(10, 10));
        write('/docs-images/pics/stray.png', png(10, 10));
        return [{src: '/docs-images/pics/a.png', where}];
      },
      /\/docs-images\/pics\/stray\.png: no docs image names this file/,
    ],
    [
      'a dotfile no image names',
      () => {
        write('/docs-images/pics/a.png', png(10, 10));
        write('/docs-images/pics/.stray.png', png(10, 10));
        return [{src: '/docs-images/pics/a.png', where}];
      },
      /\/docs-images\/pics\/\.stray\.png: no docs image names this file/,
    ],
  ];
  for (const [name, uses, message] of cases) {
    it(`fails the build on ${name}`, () => {
      expect(() => collectDocImages(publicDir, uses())).toThrow(message);
    });
  }

  it("passes over a file name the repository ignores, such as Finder's .DS_Store, but not another dotfile", () => {
    expect(ignoredFileNames()).toContain('.DS_Store');
    write('/docs-images/pics/a.png', png(10, 10));
    write('/docs-images/pics/.DS_Store', Buffer.from('finder metadata'));
    const uses = [{src: '/docs-images/pics/a.png', where}];
    expect(collectDocImages(publicDir, uses)).toEqual({
      '/docs-images/pics/a.png': {width: 10, height: 10},
    });
    write('/docs-images/pics/.stray.png', png(10, 10));
    expect(() => collectDocImages(publicDir, uses)).toThrow(
      /\/docs-images\/pics\/\.stray\.png: no docs image names this file/,
    );
  });

  it('reads an animated WebP as animated', () => {
    expect(isAnimated(animatedWebp())).toBe(true);
    expect(isAnimated(png(4, 4))).toBe(false);
    expect(isAnimated(png(4, 4, true))).toBe(true);
  });

  it('reads a WebP with an ANIM chunk as animated, even with no VP8X flag', () => {
    expect(isAnimated(webp(vp8x(0), riffChunk('ANIM', Buffer.alloc(6))))).toBe(
      true,
    );
  });

  it('reads a still WebP whose EXIF text holds "ANIM" as still', () => {
    const exif = Buffer.from('Exif\0\0Description: ANIMAL ANIM test', 'latin1');
    const still = webp(
      vp8x(0x08),
      riffChunk('VP8L', Buffer.alloc(5)),
      riffChunk('EXIF', exif),
    );
    expect(still.includes('ANIM', 12, 'latin1')).toBe(true);
    expect(isAnimated(still)).toBe(false);
  });
});

describe('docImageUses', () => {
  it("names every image block and every do or don't item's image", () => {
    expect(
      docImageUses([
        {
          topic: 'pics',
          sections: [
            {
              title: 'One',
              content: [
                {type: 'image', src: '/docs-images/pics/a.png', alt: 'A.'},
                {
                  type: 'list',
                  style: 'do',
                  items: [
                    'Plain.',
                    {
                      text: 'Pictured.',
                      image: {
                        src: '/docs-images/pics/b.png',
                        darkSrc: '/docs-images/pics/b.dark.png',
                        alt: 'B.',
                      },
                    },
                  ],
                },
              ],
            },
          ],
        },
      ]),
    ).toEqual([
      {src: '/docs-images/pics/a.png', darkSrc: undefined, where},
      {
        src: '/docs-images/pics/b.png',
        darkSrc: '/docs-images/pics/b.dark.png',
        where,
      },
    ]);
  });
});
