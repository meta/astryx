// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file libraries.ts
 * @input The model files and the shape data of data/
 * @output Exports `loadLibrary`: an open library with its licence text
 * @position TopoIcon playground; the only module that loads icon data, one
 *   library at a time, when the page asks for it
 */

import heroiconsModel from './data/heroicons.bin?url';
import phosphorModel from './data/phosphor.bin?url';
import lucideModel from '../../../../../../../packages/lab/src/topoicon/__fixtures__/lucide-tests.bin?url';
import {openLibrary, type IconLibrary, type LibraryShapes} from './engine';
import {STROKE_WIDTH, type LibraryId} from './libraryInfo';

const MODEL_URL: Readonly<Record<LibraryId, string>> = {
  lucide: lucideModel,
  heroicons: heroiconsModel,
  phosphor: phosphorModel,
};

const SHAPES: Readonly<Record<LibraryId, () => Promise<{default: unknown}>>> = {
  lucide: () => import('./data/lucide.shapes.json'),
  heroicons: () => import('./data/heroicons.shapes.json'),
  phosphor: () => import('./data/phosphor.shapes.json'),
};

const LICENSE: Readonly<Record<LibraryId, () => Promise<{default: string}>>> = {
  lucide: () =>
    import('../../../../../../../packages/lab/src/topoicon/__fixtures__/LICENSE-lucide?raw'),
  heroicons: () => import('./data/LICENSE-heroicons?raw'),
  phosphor: () => import('./data/LICENSE-phosphor?raw'),
};

/** An open library with the licence text of its icons. */
export interface LoadedLibrary {
  id: LibraryId;
  library: IconLibrary;
  license: string;
}

const loaded = new Map<LibraryId, Promise<LoadedLibrary>>();

async function fetchLibrary(id: LibraryId): Promise<LoadedLibrary> {
  const [response, shapes, license] = await Promise.all([
    fetch(MODEL_URL[id]),
    SHAPES[id](),
    LICENSE[id](),
  ]);
  if (!response.ok) {
    throw new Error(`The ${id} model did not load: ${response.status}`);
  }
  return {
    id,
    library: openLibrary(
      new Uint8Array(await response.arrayBuffer()),
      STROKE_WIDTH[id],
      // generate-shapes.mjs writes the file in this form.
      shapes.default as LibraryShapes,
    ),
    license: license.default,
  };
}

/** Loads a library once. A failed load can be tried again. */
export function loadLibrary(id: LibraryId): Promise<LoadedLibrary> {
  let library = loaded.get(id);
  if (!library) {
    library = fetchLibrary(id);
    library.catch(() => loaded.delete(id));
    loaded.set(id, library);
  }
  return library;
}
