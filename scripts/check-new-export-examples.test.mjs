// Copyright (c) Meta Platforms, Inc. and affiliates.

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {afterEach, describe, expect, it} from 'vitest';
import {
  findAllExportGaps,
  findNewExportGaps,
} from './check-new-export-examples.mjs';

/** @type {string[]} */
const roots = [];
afterEach(() => {
  for (const root of roots.splice(0)) {
    fs.rmSync(root, {recursive: true, force: true});
  }
});

/** @param {string} root @param {Record<string, string | null>} files */
function write(root, files) {
  for (const [file, text] of Object.entries(files)) {
    const full = path.join(root, file);
    if (text == null) {
      fs.rmSync(full, {force: true});
      continue;
    }
    fs.mkdirSync(path.dirname(full), {recursive: true});
    fs.writeFileSync(full, text);
  }
}

const BLOCKS = 'packages/cli/assets/templates/blocks/components';

/** A repository whose base exports Button, which has no docsite example. */
const BASE = {
  'apps/docsite/package.json': JSON.stringify({
    name: 'docsite',
    dependencies: {'@astryxdesign/core': '*'},
  }),
  'apps/docsite/astryx.config.mjs': 'export default {integrations: []};\n',
  'packages/core/package.json': JSON.stringify({
    name: '@astryxdesign/core',
    exports: {'.': {source: './src/index.ts'}},
  }),
  'packages/core/src/index.ts': "export * from './Button/Button';\n",
  'packages/core/src/Button/Button.tsx':
    'export function Button() { return null; }\n',
  'packages/core/src/Button/Button.doc.mjs':
    "export const docs = {name: 'Button', props: []};\n",
};

/** The head adds Chip, its doc, and a live example block for it. */
const CHIP = {
  'packages/core/src/index.ts':
    "export * from './Button/Button';\nexport * from './Chip/Chip';\n",
  'packages/core/src/Chip/Chip.tsx': [
    'export const Chip = forwardRef(() => null);',
    "export const CHIP_SIZES = ['sm'];",
    'export type ChipProps = {};',
  ].join('\n'),
  'packages/core/src/Chip/Chip.doc.mjs':
    "export const docs = {name: 'Chip', props: [{name: 'label'}]};\n",
  [`${BLOCKS}/Chip/ChipBasic.doc.mjs`]:
    "export const doc = {type: 'block', name: 'Chip basic', exampleFor: 'Chip'};\n",
  [`${BLOCKS}/Chip/ChipBasic.tsx`]:
    "import {Chip} from '@astryxdesign/core';\nexport default () => <Chip />;\n",
};

/**
 * Commits `BASE` and writes `head` over it in the working tree.
 * @param {Record<string, string | null>} head
 */
function repository(head) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'new-export-examples-'));
  roots.push(root);
  write(root, BASE);
  const git = (/** @type {string[]} */ ...args) =>
    execFileSync('git', ['-C', root, ...args], {encoding: 'utf8'}).trim();
  git('init', '-q');
  git('add', '-A');
  git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'base');
  write(root, head);
  return {root, base: git('rev-parse', 'HEAD')};
}

/** @param {Record<string, string | null>} head */
async function gapsFor(head) {
  const {root, base} = repository(head);
  return (await findNewExportGaps(root, base)).map(
    gap => `${gap.kind} ${gap.name}: ${gap.problem.split(':')[0]}`,
  );
}

describe('new public components and hooks need a docsite example', () => {
  it('passes a new component with a doc and a live example block', async () => {
    expect(await gapsFor(CHIP)).toEqual([]);
  });

  it('fails a new component whose page has no example', async () => {
    expect(
      await gapsFor({
        ...CHIP,
        [`${BLOCKS}/Chip/ChipBasic.doc.mjs`]: null,
        [`${BLOCKS}/Chip/ChipBasic.tsx`]: null,
      }),
    ).toEqual([
      'component Chip: its page (packages/core/src/Chip/Chip.doc.mjs) has no example',
    ]);
  });

  it('fails a new component with no docsite page', async () => {
    expect(
      await gapsFor({...CHIP, 'packages/core/src/Chip/Chip.doc.mjs': null}),
    ).toEqual(['component Chip: no docsite page']);
  });

  it('fails when the only block imports a package the docsite lacks', async () => {
    const [gap] = await (async () => {
      const {root, base} = repository({
        ...CHIP,
        [`${BLOCKS}/Chip/ChipBasic.tsx`]:
          "import {Chart} from '@astryxdesign/vega';\nexport default () => null;\n",
      });
      return findNewExportGaps(root, base);
    })();
    expect(gap.problem).toContain(
      'the docsite does not install @astryxdesign/vega',
    );
  });

  it('counts a block that lists the export in alsoExampleFor', async () => {
    expect(
      await gapsFor({
        ...CHIP,
        [`${BLOCKS}/Chip/ChipBasic.doc.mjs`]:
          "export const doc = {type: 'block', name: 'Row', exampleFor: 'Button', alsoExampleFor: ['Chip']};\n",
      }),
    ).toEqual([]);
  });

  it('accepts a setup example for a component, never for a hook', async () => {
    const setup = "examples: [{label: 'App setup', kind: 'setup', code: 'x'}]";
    expect(
      await gapsFor({
        ...CHIP,
        'packages/core/src/index.ts':
          "export * from './Button/Button';\nexport * from './Chip/Chip';\nexport * from './hooks/useChip';\n",
        'packages/core/src/Chip/Chip.doc.mjs': `export const docs = {name: 'Chip', props: [], ${setup}};\n`,
        [`${BLOCKS}/Chip/ChipBasic.doc.mjs`]: null,
        [`${BLOCKS}/Chip/ChipBasic.tsx`]: null,
        'packages/core/src/hooks/useChip.ts': 'export function useChip() {}\n',
        'packages/core/src/hooks/useChip.doc.mjs': `export const docs = {name: 'useChip', params: [], ${setup}};\n`,
      }),
    ).toEqual([
      'hook useChip: its page (packages/core/src/hooks/useChip.doc.mjs) has no example',
    ]);
  });

  it('does not count a doc under a utils folder as a page', async () => {
    expect(
      await gapsFor({
        ...CHIP,
        'packages/core/src/Chip/Chip.doc.mjs': null,
        'packages/core/src/utils/Chip.doc.mjs':
          "export const docs = {name: 'Chip', props: []};\n",
      }),
    ).toEqual(['component Chip: no docsite page']);
  });

  it('counts an unlabelled setup example for a component', async () => {
    expect(
      await gapsFor({
        ...CHIP,
        'packages/core/src/Chip/Chip.doc.mjs':
          "export const docs = {name: 'Chip', props: [], examples: [{kind: 'setup', code: 'x'}]};\n",
        [`${BLOCKS}/Chip/ChipBasic.doc.mjs`]: null,
        [`${BLOCKS}/Chip/ChipBasic.tsx`]: null,
      }),
    ).toEqual([]);
  });

  it('ignores a new name for an existing export and an existing gap', async () => {
    expect(
      await gapsFor({
        'packages/core/src/index.ts':
          "export * from './Button/Button';\nexport {Button as LegacyButton} from './Button/Button';\n",
      }),
    ).toEqual([]);
  });

  it('lists every public component and hook with no example', async () => {
    const {root} = repository(CHIP);
    expect(
      (await findAllExportGaps(root)).map(gap => `${gap.kind} ${gap.name}`),
    ).toEqual(['component Button']);
  });
});
