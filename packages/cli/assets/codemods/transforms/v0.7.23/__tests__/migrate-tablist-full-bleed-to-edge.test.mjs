// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, expect, it} from 'vitest';
import transform from '../migrate-tablist-full-bleed-to-edge.mjs';

async function applyTransform(source) {
  const jscodeshift = (await import('jscodeshift')).default;
  const j = jscodeshift.withParser('tsx');
  const api = {jscodeshift: j, stats: () => {}, report: () => {}};
  return transform({source, path: 'test.tsx'}, api) ?? source;
}

describe('migrate-tablist-full-bleed-to-edge', () => {
  it("renames isFullBleed and isFullBleed={true} to edge='bleed'", async () => {
    const output =
      await applyTransform(`import {TabList, Tab} from '@astryxdesign/core/TabList';
const a = <TabList value={v} onChange={f} isFullBleed><Tab value="a" label="A" /></TabList>;
const b = <TabList hasDivider isFullBleed={true} />;`);

    expect(output).not.toContain('isFullBleed');
    expect(output.match(/edge='bleed'/g)).toHaveLength(2);
    expect(output).toContain('hasDivider');
  });

  it('follows aliases and the package root import', async () => {
    const output =
      await applyTransform(`import {TabList as Tabs} from '@astryxdesign/core';
const a = <Tabs isFullBleed />;`);

    expect(output).toContain("<Tabs edge='bleed' />");
  });

  it('removes isFullBleed={false}, the default', async () => {
    const output =
      await applyTransform(`import {TabList} from '@astryxdesign/core/TabList';
const a = <TabList hasDivider isFullBleed={false} />;`);

    expect(output).not.toContain('isFullBleed');
    expect(output).not.toContain('edge');
    expect(output).toContain('<TabList hasDivider />');
  });

  it('drops isFullBleed beside an edge string, whatever its value', async () => {
    const output =
      await applyTransform(`import {TabList} from '@astryxdesign/core/TabList';
const a = <TabList edge="outset" isFullBleed />;
const b = <TabList edge={'padded'} isFullBleed={flag} />;
const c = <TabList {...rest} edge="bleed" isFullBleed />;`);

    // c: the spread comes before edge, so it cannot override it.
    expect(output).toContain('edge="outset"');
    expect(output).toContain("edge={'padded'}");
    expect(output).toContain('edge="bleed"');
    expect(output).not.toContain('isFullBleed');
    expect(output).not.toContain('TODO');
  });

  it('leaves a TODO where edge may be undefined at runtime', async () => {
    const output =
      await applyTransform(`import {TabList} from '@astryxdesign/core/TabList';
const a = <TabList edge={edge} isFullBleed />;
const b = <TabList edge="outset" {...rest} isFullBleed />;
const c = <TabList edge={props.edge} isFullBleed={flag} />;`);

    // a and c: a computed edge falls back to the old prop when undefined.
    // b: the spread after edge may set it to undefined.
    expect(output.match(/TODO\(astryx upgrade\)/g)).toHaveLength(3);
    expect(output.match(/isFullBleed/g)?.length).toBeGreaterThanOrEqual(3);
    expect(output).toContain('edge={edge}');
    expect(output).toContain('edge={props.edge}');
  });

  it('leaves a TODO on a dynamic value and keeps it working', async () => {
    const output =
      await applyTransform(`import {TabList} from '@astryxdesign/core/TabList';
const a = <TabList isFullBleed={flag} />;
const b = <TabList isFullBleed={inHeader && !isCompact} />;`);

    expect(output.match(/TODO\(astryx upgrade\)/g)).toHaveLength(2);
    expect(output).toContain('isFullBleed={flag}');
    expect(output).toContain('isFullBleed={inHeader && !isCompact}');
  });

  it('keeps isFullBleed with a TODO when the TabList also spreads props', async () => {
    const output =
      await applyTransform(`import {TabList} from '@astryxdesign/core/TabList';
const a = <TabList {...rest} isFullBleed />;
const b = <TabList isFullBleed {...rest} />;
const c = <TabList {...rest} isFullBleed={flag} />;
const d = <TabList {...props} />;
const e = <TabList {...rest} edge="outset" />;`);

    // a: an edge in the spread wins today, and a new edge would override
    // it. b: the spread may override either prop. c: a dynamic value and a
    // spread, one TODO. d: no evidence of the old prop, so unchanged. e: no
    // old prop.
    expect(output.match(/TODO\(astryx upgrade\)/g)).toHaveLength(3);
    const code = output.replace(/\/\*[\s\S]*?\*\//g, '');
    expect(code).not.toContain("edge='bleed'");
    expect(code.match(/isFullBleed/g)).toHaveLength(3);
    expect(output).toContain('const d = <TabList {...props} />;');
    expect(output).toContain('edge="outset"');
  });

  it('leaves ScrollableArea, Divider, other packages, and unrelated spreads alone', async () => {
    const source = `import {ScrollableArea} from '@astryxdesign/core/ScrollableArea';
import {Divider} from '@astryxdesign/core/Divider';
import {TabList as Other} from 'some-other-package';
const a = <ScrollableArea isFullBleed {...props} />;
const b = <Other isFullBleed {...props} />;
const c = <div {...props} />;
const d = <Divider isFullBleed />;`;
    expect(await applyTransform(source)).toBe(source);
  });

  it('changes nothing on a second run', async () => {
    const once =
      await applyTransform(`import {TabList} from '@astryxdesign/core/TabList';
const a = <TabList isFullBleed />;
const b = <TabList isFullBleed={flag} />;
const c = <TabList {...props} isFullBleed />;
const d = <TabList edge="outset" isFullBleed />;
const e = <TabList edge={edge} isFullBleed />;`);
    const twice = await applyTransform(once);

    expect(twice).toBe(once);
    expect(twice.match(/TODO\(astryx upgrade\)/g)).toHaveLength(3);
  });
});
