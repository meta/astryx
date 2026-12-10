// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Keeps src/contract/additions.ts equal to the vendored upstream contract model
 * (upstream/native/src/contract/{types,fromComponentDoc}.ts, upstream/native/src/platforms.ts). Library sources
 * may not import upstream/, so the types are restated there; this compiles a probe that asserts each pair is
 * the same type, and fails when either side changes alone. Also checks the vendored copies' bytes.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import * as ts from 'typescript';

const PACKAGE_ROOT = path.resolve(__dirname, '../..');
// The vendored core copies under upstream/; a checkout without them (the open repository reads Core from its workspace)
// skips these checks.
const describeUpstream = fs.existsSync(
  path.join(PACKAGE_ROOT, 'upstream/UPSTREAM.json'),
)
  ? describe
  : describe.skip;

function probeDiagnostics(text: string): string[] {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rn-types-drift-'));
  try {
    const file = path.join(dir, 'probe.ts');
    fs.writeFileSync(file, text);
    const program = ts.createProgram([file], {
      strict: true,
      noEmit: true,
      skipLibCheck: true,
      types: [],
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
    });
    const source = program.getSourceFile(file);
    return [
      ...program.getSyntacticDiagnostics(source),
      ...program.getSemanticDiagnostics(source),
    ].map(d => ts.flattenDiagnosticMessageText(d.messageText, '\n'));
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
}

const upstream = (relative: string) =>
  JSON.stringify(path.join(PACKAGE_ROOT, 'upstream/native/src', relative));
const mirror = JSON.stringify(
  path.join(PACKAGE_ROOT, 'src/contract/additions.ts'),
);
const base = JSON.stringify(path.join(PACKAGE_ROOT, 'src/contract/base.ts'));
const PAIRS = [
  'PropType',
  'PropSpec',
  'PropMap',
  'BaseTarget',
  'WebOnlyProp',
  'ComponentContract',
];

function probe(mirrorPath: string): string {
  return [
    `import type * as U from ${upstream('contract/types.ts')};`,
    `import type {NativeAdditions as UA, SlotKind as US} from ${upstream('contract/fromComponentDoc.ts')};`,
    `import type {NativePlatform as UP} from ${upstream('platforms.ts')};`,
    `import type * as M from ${mirrorPath};`,
    `import type {BaseTarget as B} from ${base};`,
    'type Equals<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;',
    ...PAIRS.map(
      name => `export const same${name}: Equals<U.${name}, M.${name}> = true;`,
    ),
    'export const sameNativeAdditions: Equals<UA, M.NativeAdditions> = true;',
    'export const sameSlotKind: Equals<US, M.SlotKind> = true;',
    'export const sameNativePlatform: Equals<UP, M.NativePlatform> = true;',
    'export const sameBaseTargetAsBase: Equals<U.BaseTarget, B> = true;',
    "export const rnExtends: M.RNAdditions extends Omit<UA, 'doc'> ? true : false = true;",
    '',
  ].join('\n');
}

describeUpstream(
  'src/contract/additions.ts mirrors the vendored upstream contract model',
  () => {
    it('declares the same types', () => {
      expect(probeDiagnostics(probe(mirror))).toEqual([]);
    });

    it('notices a mirror that drifts', () => {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rn-types-mirror-'));
      try {
        const source = fs.readFileSync(
          path.join(PACKAGE_ROOT, 'src/contract/additions.ts'),
          'utf8',
        );
        // The union and the import in any layout (either quoting, a wrapped union with its leading `|`); each edit must
        // apply, so the drift the probe sees is the dropped `icon` and nothing else.
        const SLOT_KIND =
          /export type SlotKind\s*=\s*\|?\s*(['"])text\1\s*\|\s*(['"])content\2\s*\|\s*(['"])icon\3\s*;/;
        const BASE_IMPORT = /from\s*(['"])\.\/base\1/g;
        expect(source).toMatch(SLOT_KIND);
        expect(source.match(BASE_IMPORT)).not.toBeNull();
        const drifted = source
          .replace(SLOT_KIND, "export type SlotKind = 'text' | 'content';")
          .replace(BASE_IMPORT, `from ${base}`);
        // Without the drift the same probe is clean: the diagnostics below are the dropped member's.
        const undrifted = source.replace(BASE_IMPORT, `from ${base}`);
        fs.writeFileSync(path.join(dir, 'undrifted.ts'), undrifted);
        expect(
          probeDiagnostics(
            probe(JSON.stringify(path.join(dir, 'undrifted.ts'))),
          ),
        ).toEqual([]);
        fs.writeFileSync(path.join(dir, 'additions.ts'), drifted);
        const diagnostics = probeDiagnostics(
          probe(JSON.stringify(path.join(dir, 'additions.ts'))),
        );
        expect(diagnostics.length).toBeGreaterThan(0);
      } finally {
        fs.rmSync(dir, {recursive: true, force: true});
      }
    });
  },
);

describeUpstream('vendored upstream copies', () => {
  it('match the bytes recorded in UPSTREAM.json', () => {
    const result = spawnSync(
      process.execPath,
      [path.join(__dirname, 'vendor.mjs'), '--check'],
      {cwd: PACKAGE_ROOT, encoding: 'utf8'},
    );
    expect(`${result.stdout}${result.stderr}`).toMatch(
      /^vendor --check: PASS \(\d+ files at 01b75141fcfb\)/,
    );
    expect(result.status).toBe(0);
  });

  it('record the pinned commit and package versions (rn-library.md D20)', () => {
    const record = JSON.parse(
      fs.readFileSync(
        path.join(PACKAGE_ROOT, 'upstream/UPSTREAM.json'),
        'utf8',
      ),
    );
    expect(record.commit).toBe('01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746');
    expect(record.corePackageVersion).toBe('0.7.17');
    expect(record.pinnedPackageVersions).toEqual({
      '@astryxdesign/core': '0.7.17',
      '@astryxdesign/native': '0.1.0',
      '@astryxdesign/theme-neutral': '0.7.17',
      '@astryxdesign/theme-y2k': '0.7.17',
    });
    expect(record.manifestPin).toEqual({
      corePackageVersion: '0.7.3',
      commit: 'f701ca633a41c0497db6f8d604f57279f63b21ee',
    });
    // The doc app's component manifest (the folder the repository root's `.doc-app` file names), when the checkout has one.
    const docAppFile = path.join(PACKAGE_ROOT, '../../.doc-app');
    const manifestFile = fs.existsSync(docAppFile)
      ? path.join(
          path.dirname(docAppFile),
          fs.readFileSync(docAppFile, 'utf8').split('\n')[0]?.trim() ?? '',
          'src/data/component-manifest.json',
        )
      : null;
    const manifest = manifestFile
      ? JSON.parse(fs.readFileSync(manifestFile, 'utf8'))
      : {components: []};
    const vendored = new Set(
      record.vendoredFiles.map((file: {upstream: string}) => file.upstream),
    );
    for (const entry of manifest.components)
      if (entry.docSource) expect(vendored.has(entry.docSource)).toBe(true);
    // Names with no manifest docSource (G22): their core source is vendored so a hand-written contract can be
    // re-checked, and so is any checkout doc that documents them (LayerProvider → Layer.doc.mjs).
    for (const entry of manifest.components)
      if (!entry.docSource && !entry.aliasOf)
        expect(vendored.has(entry.source.path)).toBe(true);
    for (const file of [
      'packages/core/src/Layer/LayerProvider.tsx',
      'packages/core/src/SizeContext/SizeContext.ts',
      'packages/core/src/Layer/Layer.doc.mjs',
      'packages/core/src/Indicator/Indicator.doc.mjs',
    ]) {
      expect(vendored.has(file)).toBe(true);
    }
    for (const file of [
      'packages/native/src/icons/defaults.ts',
      'packages/native/src/platforms.ts',
      'packages/native/src/contract/fromComponentDoc.ts',
      'LICENSE',
    ]) {
      expect(vendored.has(file)).toBe(true);
    }
  });
});
