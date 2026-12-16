// Copyright (c) Meta Platforms, Inc. and affiliates.

import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import jscodeshift from 'jscodeshift';
import {describe, expect, it} from 'vitest';
import {runCodeCodemod} from '../../../run-codemod.mjs';
import transform, {meta} from '../rename-hover-trigger-values.mjs';

async function applyTransform(source) {
  const jscodeshift = (await import('jscodeshift')).default;
  const j = jscodeshift.withParser('tsx');
  const api = {jscodeshift: j, stats: () => {}, report: () => {}};
  return transform({source, path: 'test.tsx'}, api) ?? source;
}

describe('rename-hover-trigger-values', () => {
  it('renames never to none and tap to always on Tooltip and HoverCard', async () => {
    const output =
      await applyTransform(`import {Tooltip} from '@astryxdesign/core/Tooltip';
import {HoverCard} from '@astryxdesign/core';
const a = <Tooltip content="x" focusTrigger="never" touchTrigger="tap"><b /></Tooltip>;
const b = <HoverCard content="x" focusTrigger={'never'} touchTrigger={"tap"}><b /></HoverCard>;`);

    // A rewritten value prints in the file's single quotes.
    expect(output.match(/focusTrigger=\{?'none'\}?/g)).toHaveLength(2);
    expect(output.match(/touchTrigger=\{?'always'\}?/g)).toHaveLength(2);
    expect(output).not.toMatch(/never|"tap"|'tap'/);
  });

  it('leaves the other values alone', async () => {
    const source = `import {Tooltip} from '@astryxdesign/core/Tooltip';
const a = <Tooltip content="x" focusTrigger="always" touchTrigger="none"><b /></Tooltip>;
const b = <Tooltip content="x" focusTrigger="auto" touchTrigger="auto"><b /></Tooltip>;`;
    expect(await applyTransform(source)).toBe(source);
  });

  it('follows aliases, namespaces and the React Native package', async () => {
    const output =
      await applyTransform(`import {Tooltip as Tip} from '@astryxdesign/core';
import * as RN from '@astryxdesign/react-native';
const a = <Tip focusTrigger="never" />;
const b = <RN.HoverCard touchTrigger="tap" />;`);

    expect(output).toContain("<Tip focusTrigger='none' />");
    expect(output).toContain("<RN.HoverCard touchTrigger='always' />");
  });

  it('renames the same keys in an object literal passed to useTooltip or useHoverCard', async () => {
    const output =
      await applyTransform(`import {useTooltip} from '@astryxdesign/core/Tooltip';
import * as Core from '@astryxdesign/core';
const a = useTooltip({focusTrigger: 'never', touchTrigger: 'tap', delay: 0});
const b = Core.useHoverCard({'touchTrigger': 'tap'});`);

    expect(output).toContain("focusTrigger: 'none'");
    expect(output).toContain("touchTrigger: 'always'");
    expect(output).toContain("'touchTrigger': 'always'");
    expect(output).toContain('delay: 0');
  });

  it('renames touchTrigger in an object literal passed to useTouchTrigger', async () => {
    const output =
      await applyTransform(`import {useTouchTrigger} from '@astryxdesign/core/Layer';
const touch = useTouchTrigger({touchTrigger: 'tap', isEnabled: true, focusTrigger: 'never'});`);

    expect(output).toContain("touchTrigger: 'always'");
    // useTouchTrigger has no focusTrigger, so that key is not its prop.
    expect(output).toContain("focusTrigger: 'never'");
  });

  it('renames each string branch of a conditional, with no TODO', async () => {
    const output =
      await applyTransform(`import {Tooltip} from '@astryxdesign/core';
const a = <Tooltip touchTrigger={isPhone ? 'tap' : 'none'} />;
const b = <Tooltip touchTrigger={isPhone ? 'auto' : 'none'} />;`);

    expect(output).toContain("touchTrigger={isPhone ? 'always' : 'none'}");
    expect(output).toContain("touchTrigger={isPhone ? 'auto' : 'none'}");
    expect(output).not.toContain('TODO');
  });

  it('leaves a TODO on a computed value, once', async () => {
    const source = `import {Tooltip, useTooltip} from '@astryxdesign/core';
const a = <Tooltip touchTrigger={mode} />;
const b = useTooltip({focusTrigger});`;
    const once = await applyTransform(source);
    expect(once.match(/TODO\(astryx upgrade\)/g)).toHaveLength(2);
    expect(once).toContain('touchTrigger={mode}');
    expect(await applyTransform(once)).toBe(once);
  });

  it('does not touch a component or hook from another package, or a shadowed name', async () => {
    const source = `import {Tooltip} from 'some-other-lib';
import {useTooltip} from './local';
const a = <Tooltip focusTrigger="never" touchTrigger="tap" />;
const b = useTooltip({touchTrigger: 'tap'});`;
    expect(await applyTransform(source)).toBe(source);

    const shadowed = `import {Tooltip} from '@astryxdesign/core';
function F({Tooltip}) { return <Tooltip touchTrigger="tap" />; }`;
    expect(await applyTransform(shadowed)).toBe(shadowed);
  });

  it('leaves a TODO on a spread or an options object it cannot read, once', async () => {
    const source = `import {Tooltip, HoverCard, useTooltip, useHoverCard} from '@astryxdesign/core';
const a = <Tooltip content="x" {...props} />;
const b = useTooltip(opts);
const c = useHoverCard({...rest, delay: 0});
const d = <HoverCard {...rest} focusTrigger="none" touchTrigger="always" />;
const e = useTooltip({...rest, focusTrigger: 'auto', touchTrigger: 'auto'});`;
    const once = await applyTransform(source);
    // d and e write both props after the spread, so no spread can set them.
    expect(once.match(/TODO\(astryx upgrade\)/g)).toHaveLength(3);
    expect(once).toContain('{...props}');
    expect(await applyTransform(once)).toBe(once);
  });

  it('marks a spread through the upgrade runner in a file that names neither prop', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hover-trigger-'));
    try {
      const file = path.join(dir, 'Wrapper.tsx');
      fs.writeFileSync(
        file,
        `import {Tooltip} from '@astryxdesign/core';\nexport const W = (p) => <Tooltip content="x" {...p} />;\n`,
      );
      const log = {
        step() {},
        info() {},
        success() {},
        warn() {},
        error() {},
        message() {},
      };
      const result = runCodeCodemod(
        {
          id: 'rename-hover-trigger-values',
          type: 'code',
          package: 'core',
          codemod: {
            title: meta.title,
            transform,
            mentions: meta.mentions,
          },
        },
        [file],
        {apply: true, log, jscodeshift, root: dir},
      );
      expect(result.filesChanged).toBe(1);
      expect(fs.readFileSync(file, 'utf8')).toContain('TODO(astryx upgrade)');
    } finally {
      fs.rmSync(dir, {recursive: true, force: true});
    }
  });

  it('changes nothing on a second run', async () => {
    const source = `import {Tooltip} from '@astryxdesign/core/Tooltip';
const a = <Tooltip focusTrigger="never" touchTrigger="tap" />;`;
    const once = await applyTransform(source);
    expect(await applyTransform(once)).toBe(once);
  });
});
