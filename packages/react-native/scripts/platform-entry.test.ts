// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The deprecated `@astryxdesign/react-native/platform` entry (removed in 0.2.0) against the package root, from the
 * public exports snapshot (public-exports.json, `npm run generate`): every name it exports is at the root or on the
 * documented internal list (scripts/platform-entry-internal.json), and the list is exactly the difference, so a new
 * `./platform`-only name has to be promoted (src/platform/public.ts) or listed with its replacement, and a promoted name
 * leaves the list. A listed `entry` really exports the name; the names apps used are at the root.
 */
import fs from 'node:fs';
import path from 'node:path';

const PACKAGE_ROOT = path.resolve(__dirname, '..');

type Entries = Record<
  string,
  Record<string, {deprecated?: boolean; removedIn?: string}>
>;
type Group = {why: string; use: string; entry: string | null; names: string[]};

const entries = (
  JSON.parse(
    fs.readFileSync(path.join(PACKAGE_ROOT, 'public-exports.json'), 'utf8'),
  ) as {entries: Entries}
).entries;
const groups = (
  JSON.parse(
    fs.readFileSync(
      path.join(PACKAGE_ROOT, 'scripts/platform-entry-internal.json'),
      'utf8',
    ),
  ) as {groups: Group[]}
).groups;
const root = entries['.'] ?? {};
const platform = entries['./platform'] ?? {};
const listed = groups.flatMap(group => group.names);

test('every ./platform name is at the root or on the documented internal list', () => {
  const listedSet = new Set(listed);
  expect(
    Object.keys(platform).filter(
      name => !(name in root) && !listedSet.has(name),
    ),
  ).toEqual([]);
});

test('the internal list is exactly ./platform minus the root: no root name, no name ./platform lacks, no duplicate', () => {
  expect(listed.filter(name => name in root)).toEqual([]);
  expect(listed.filter(name => !(name in platform))).toEqual([]);
  expect(listed.filter((name, i) => listed.indexOf(name) !== i)).toEqual([]);
});

/** A Preview entry absent from this tree (the open package's export leaves the Preview code out). */
const PREVIEW_ENTRIES = new Set([
  './preview',
  './preview/host',
  './safe-area-context',
  './metro',
]);
const absentPreviewEntry = (entry: string): boolean =>
  PREVIEW_ENTRIES.has(entry) && !(entry in entries);

test('each group names why and its public replacement; a group’s entry exports every name it lists', () => {
  for (const group of groups) {
    expect(group.why.trim()).not.toBe('');
    expect(group.use.trim()).not.toBe('');
    if (group.entry !== null && !absentPreviewEntry(group.entry)) {
      expect(entries[group.entry]).toBeDefined();
      expect(
        group.names.filter(
          name => !(name in (entries[group.entry as string] ?? {})),
        ),
      ).toEqual([]);
    }
  }
});

test('the names apps used from ./platform are public at the root, not deprecated', () => {
  const used = [
    'Pressable',
    'usePressFeedback',
    'useRowPressFeedback',
    'useMotion',
    'useStackAtLargeText',
    'STACK_AT_TEXT_SCALE',
    'useScreenReaderEnabled',
    'useHitSlopLayout',
    'shadowStyle',
    'useDragOwner',
    'ownsFrom',
    'DragOwner',
    'DragOwnerFrameProps',
    'useNativeDragSnap',
    'DRAG_SNAP_FREE',
    'DragSnapThresholdEvent',
    'dragSnapBand',
    'dragSnapRelease',
    'useNativeZoomPager',
    'ZOOM_DECELERATION_RATES',
    'zoomBounds',
    'zoomPan',
    'zoomSettle',
    'pinchZoom',
    'pagerRelease',
    'usePressControl',
    'textPressProps',
    'LONG_PRESS_MS',
    'BottomAccessoryProvider',
    'useBottomAccessoryTop',
    'useOwnerFrameComponent',
  ];
  expect(
    used.filter(name => !(name in root) || root[name]?.deprecated),
  ).toEqual([]);
});
