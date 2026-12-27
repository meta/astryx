// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file libraryInfo.ts
 * @output Exports the icon libraries of the playground: labels, stroke
 *   widths, model files and names that differ
 * @position TopoIcon playground; read by the page and by generate-shapes.mjs
 */

export type LibraryId = 'lucide' | 'heroicons' | 'phosphor';

/** A library on screen: one of the page, or the files that a person added. */
export type ShownLibraryId = LibraryId | 'uploaded';

export const LIBRARY_LABEL: Readonly<Record<ShownLibraryId, string>> = {
  lucide: 'Lucide',
  heroicons: 'Heroicons',
  phosphor: 'Phosphor',
  uploaded: 'Uploaded',
};

/** The stroke width that each library is drawn with, on the 24 unit grid. */
export const STROKE_WIDTH: Readonly<Record<LibraryId, number>> = {
  lucide: 2,
  heroicons: 1.5,
  phosphor: 1.5,
};

export const LIBRARY_IDS = Object.keys(STROKE_WIDTH) as LibraryId[];

/** The packed models, relative to this folder. libraries.ts imports the same files. */
export const MODEL_FILES: Readonly<Record<LibraryId, string>> = {
  lucide:
    '../../../../../../../packages/lab/src/topoicon/__fixtures__/lucide-tests.bin',
  heroicons: 'data/heroicons.bin',
  phosphor: 'data/phosphor.bin',
};

/** The icon to show when a library has no icon of the same meaning. */
export const FALLBACK_ICON = 'calendar';

/** One idea under the name that each library gives it. */
const SAME_ICON: ReadonlyArray<Record<LibraryId, string>> = [
  {lucide: 'mail', heroicons: 'envelope', phosphor: 'envelope'},
  {
    lucide: 'search',
    heroicons: 'magnifying-glass',
    phosphor: 'magnifying-glass',
  },
  {lucide: 'house', heroicons: 'home', phosphor: 'house'},
  {lucide: 'settings', heroicons: 'cog-6-tooth', phosphor: 'gear'},
  {lucide: 'lock', heroicons: 'lock-closed', phosphor: 'lock'},
  {
    lucide: 'message-circle',
    heroicons: 'chat-bubble-oval-left',
    phosphor: 'chat-circle',
  },
  {
    lucide: 'smartphone',
    heroicons: 'device-phone-mobile',
    phosphor: 'device-mobile',
  },
  {lucide: 'box', heroicons: 'cube', phosphor: 'cube'},
  {
    lucide: 'circle-check',
    heroicons: 'check-circle',
    phosphor: 'check-circle',
  },
  {lucide: 'info', heroicons: 'information-circle', phosphor: 'info'},
  {lucide: 'mic', heroicons: 'microphone', phosphor: 'microphone'},
  {lucide: 'video', heroicons: 'video-camera', phosphor: 'video-camera'},
  {lucide: 'menu', heroicons: 'bars-3', phosphor: 'list'},
  {lucide: 'sparkle', heroicons: 'sparkles', phosphor: 'sparkle'},
  {
    lucide: 'ellipsis',
    heroicons: 'ellipsis-horizontal',
    phosphor: 'dots-three',
  },
];

/** The name that `to` gives an icon of `from`. The library may not have it. */
export function translateName(
  name: string,
  from: LibraryId,
  to: LibraryId,
): string {
  return SAME_ICON.find(entry => entry[from] === name)?.[to] ?? name;
}

/** The icon of `names` that is nearest in meaning to an icon of `from`. */
export function sameIcon(
  name: string,
  from: ShownLibraryId,
  to: ShownLibraryId,
  names: readonly string[],
): string {
  // Uploaded icons can have the names of any library.
  const known = SAME_ICON.find(entry =>
    from === 'uploaded'
      ? Object.values(entry).includes(name)
      : entry[from] === name,
  );
  const same = !known
    ? []
    : to === 'uploaded'
      ? Object.values(known)
      : [known[to]];
  const wanted = [...same, name, FALLBACK_ICON];
  return wanted.find(option => names.includes(option)) ?? names[0];
}
