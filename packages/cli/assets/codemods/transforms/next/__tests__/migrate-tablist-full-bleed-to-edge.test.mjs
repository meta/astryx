// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, expect, it} from 'vitest';

import manifest from '../index.mjs';
import transform, {
  REMOVAL_TODOS,
} from '../migrate-tablist-full-bleed-to-edge.mjs';
import deprecationTransform from '../../v0.7.23/migrate-tablist-full-bleed-to-edge.mjs';

/** @param {Function} fn @param {string} source */
async function applyTransform(fn, source) {
  const jscodeshift = (await import('jscodeshift')).default;
  const j = jscodeshift.withParser('tsx');
  const api = {jscodeshift: j, stats: () => {}, report: () => {}};
  return fn({source, path: 'test.tsx'}, api) ?? source;
}

const SOURCE = `import {TabList} from '@astryxdesign/core/TabList';
const a = <TabList isFullBleed />;
const b = <TabList isFullBleed={flag} />;
const c = <TabList {...props} isFullBleed />;
const d = <TabList edge="outset" isFullBleed />;
const e = <TabList edge={edge} isFullBleed />;
const f = <TabList hasDivider isFullBleed={false} />;`;

const REMOVAL_TEXTS = [
  REMOVAL_TODOS.dynamic,
  REMOVAL_TODOS.bothSet,
  REMOVAL_TODOS.spread,
];

describe('migrate-tablist-full-bleed-to-edge in the release that removes isFullBleed', () => {
  it('is the transform the manifest runs', () => {
    const entry = manifest.find(
      ({name}) => name === 'migrate-tablist-full-bleed-to-edge',
    );
    expect(entry?.transform).toBe(transform);
    expect(entry?.meta.mentions).toEqual(['isFullBleed']);
  });

  it('makes the static rewrites', async () => {
    const output = await applyTransform(transform, SOURCE);

    expect(output).toContain("const a = <TabList edge='bleed' />;");
    expect(output).toContain('const d = <TabList edge="outset" />;');
    expect(output).toContain('const f = <TabList hasDivider />;');
  });

  it('leaves TODOs that say TabList no longer accepts isFullBleed', async () => {
    const output = await applyTransform(transform, SOURCE);

    for (const text of REMOVAL_TEXTS) {
      expect(output).toContain(`/*${text}*/`);
    }
    expect(output.match(/TODO\(astryx upgrade\)/g)).toHaveLength(3);
    expect(output).not.toContain('deprecated');
    expect(output).not.toContain('still applies');
  });

  it('replaces the TODOs a 0.7.23 run left', async () => {
    const earlier = await applyTransform(deprecationTransform, SOURCE);
    expect(earlier).toContain('isFullBleed is deprecated');

    const output = await applyTransform(transform, earlier);

    for (const text of REMOVAL_TEXTS) {
      expect(output).toContain(`/*${text}*/`);
    }
    expect(output.match(/TODO\(astryx upgrade\)/g)).toHaveLength(3);
    expect(output).not.toContain('deprecated');
  });

  it('changes nothing on a second run', async () => {
    const once = await applyTransform(transform, SOURCE);
    const twice = await applyTransform(transform, once);

    expect(twice).toBe(once);
  });
});
