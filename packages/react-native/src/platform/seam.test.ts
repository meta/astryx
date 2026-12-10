// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The seam split (platform boundary v2): host-implementer exports live in src/platform/seam.ts and the
 * `@astryxdesign/react-native/platform` subpath; the root barrel keeps each one for one build as a re-export marked
 * @deprecated (scripts/generate-index.mjs), and the app-facing names (public.ts) stay undeprecated. Only the names
 * frozen in scripts/seam-root-legacy.json keep that re-export; a seam name added later (drag-and-snap) is subpath-only,
 * unless public.ts promotes it to the root (the drag-ownership protocol, useNativeDragSnap, useNativeZoomPager and their
 * rules apps use): then the root exports the same binding, undeprecated.
 */
import fs from 'fs';
import path from 'path';
import * as root from '../index';
import * as platform from './index';
import * as seam from './seam';
import * as platformCore from '../../platform/src/core';
import * as publicApi from './public';
import {namedReExports} from '../../test/barrelExports';

const rootText = fs.readFileSync(path.join(__dirname, '../index.ts'), 'utf8');
// The root barrel's named re-exports, read from its syntax tree: layout, quoting and trailing commas do not count.
const rootExports = namedReExports(rootText);
const legacy = new Set<string>(
  JSON.parse(
    fs.readFileSync(
      path.join(__dirname, '../../scripts/seam-root-legacy.json'),
      'utf8',
    ),
  ).names,
);
const allSeamValues = Object.keys(seam).filter(
  name => !name.endsWith('Context'),
);
const seamValues = allSeamValues.filter(name => legacy.has(name));
const promoted = new Set<string>(Object.keys(publicApi));
const newSeamValues = allSeamValues.filter(
  name => !legacy.has(name) && !promoted.has(name),
);
const promotedSeamValues = allSeamValues.filter(
  name => !legacy.has(name) && promoted.has(name),
);

describe('platform seam exports', () => {
  it('the subpath exports every seam value, and the root re-export is the same binding', () => {
    expect(seamValues.length).toBeGreaterThan(40);
    for (const name of seamValues) {
      expect(platform).toHaveProperty(name);
      expect((root as Record<string, unknown>)[name]).toBe(
        (seam as Record<string, unknown>)[name],
      );
    }
  });

  it('a seam name added after the move is on the subpath only', () => {
    expect(newSeamValues).toEqual(
      expect.arrayContaining(['dragSnapHandoff', 'nativeDragSnapView']),
    );
    for (const name of newSeamValues) {
      expect(platform).toHaveProperty(name);
      expect(root).not.toHaveProperty(name);
    }
  });

  it('a later seam name public.ts promotes is at the root as the same binding, not deprecated', () => {
    expect(promotedSeamValues).toEqual(
      expect.arrayContaining([
        'useDragOwner',
        'useNativeDragSnap',
        'dragSnapRelease',
        'useNativeZoomPager',
      ]),
    );
    for (const name of promotedSeamValues) {
      expect((root as Record<string, unknown>)[name]).toBe(
        (seam as Record<string, unknown>)[name],
      );
      expect(
        rootExports.filter(entry => entry.name === name && entry.deprecated),
      ).toEqual([]);
    }
  });

  it('marks every seam name in the root barrel deprecated, and no app-facing name', () => {
    const deprecated = rootExports
      .filter(entry => entry.from === './platform/seam' && entry.deprecated)
      .map(entry => entry.name);
    expect(deprecated.length).toBeGreaterThan(40);
    // A name the native platform's core exports is public at the root, not a deprecated seam re-export.
    // A legacy seam name public.ts promotes (touchKey, with the drag-ownership protocol) is app-facing: undeprecated.
    for (const name of seamValues.filter(
      value => !(value in platformCore) && !promoted.has(value),
    ))
      expect(deprecated).toContain(name);
    for (const name of seamValues.filter(value => promoted.has(value)))
      expect(deprecated).not.toContain(name);
    for (const name of [
      'AstryxAppRoot',
      'HostServicesProvider',
      'useHaptics',
      'InsetsProvider',
      'AstryxCapabilitiesProvider',
    ]) {
      expect(deprecated).not.toContain(name);
      expect(root).toHaveProperty(name);
    }
  });
});
