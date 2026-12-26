// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file pickFiles.test.ts
 * @position TopoIcon playground upload; names, pairs and dropped folders
 */

import {describe, expect, it} from 'vitest';
import {filesOfDrop, groupFiles, MOST_FILES} from './pickFiles';

const pick = (...paths: string[]) =>
  paths.map(path => ({path, file: new File([], path)}));
const names = (...paths: string[]) =>
  groupFiles(pick(...paths)).icons.map(({name, outline, filled}) =>
    [name, outline.path, filled?.path].filter(Boolean).join(' < '),
  );

describe('groupFiles', () => {
  it('joins an outline and a filled file by the ending', () => {
    expect(names('heart-fill.svg', 'heart.svg', 'bell_solid.svg')).toEqual([
      'bell_solid < bell_solid.svg',
      'heart < heart.svg < heart-fill.svg',
    ]);
    expect(names('a-line.svg', 'a-filled.svg')).toEqual([
      'a < a-line.svg < a-filled.svg',
    ]);
  });

  it('joins them by the folder', () => {
    expect(names('set/outline/x.svg', 'set/solid/x.svg')).toEqual([
      'x < set/outline/x.svg < set/solid/x.svg',
    ]);
  });

  it('gives every other file an icon and a name of its own', () => {
    expect(names('16/x.svg', '20/x.svg', '20/x-bold.svg')).toEqual([
      '20/x < 20/x.svg',
      'x < 16/x.svg',
      'x-bold < 20/x-bold.svg',
    ]);
  });

  it('counts other files and files past the limit', () => {
    const many = Array.from({length: MOST_FILES + 3}, (_, i) => `${i}.svg`);
    expect(groupFiles(pick('a.png', 'LICENSE', ...many))).toMatchObject({
      otherFiles: 2,
      leftOut: 3,
      icons: {length: MOST_FILES},
    });
  });
});

describe('filesOfDrop', () => {
  it('finds the SVG files in dropped folders', async () => {
    const file = (fullPath: string) => ({
      isDirectory: false,
      name: fullPath.split('/').pop(),
      fullPath,
      file: (done: (f: File) => void) => done(new File([], fullPath)),
    });
    const folder = (...parts: object[][]) => ({
      isDirectory: true,
      createReader: () => ({
        readEntries: (done: (entries: object[]) => void) =>
          done(parts.shift() ?? []),
      }),
    });
    const root = folder(
      [file('/set/a.svg'), file('/set/readme.md')],
      [folder([file('/set/more/b.SVG')])],
    );
    const data = {files: [], items: [{webkitGetAsEntry: () => root}]};
    const found = await filesOfDrop(data as unknown as DataTransfer);
    expect(found.map(({path}) => path).sort()).toEqual([
      'set/a.svg',
      'set/more/b.SVG',
    ]);
  });
});
