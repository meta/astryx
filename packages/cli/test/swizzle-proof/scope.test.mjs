// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file scope.test.mjs
 * @input A change as the proof reads it: the changed paths (or none when git
 *   cannot read them), whether a toolchain path changed, the component
 *   source that changed, and whether the checkout has a parent commit
 * @output Proves which targets the swizzle proof checks for each kind of run
 *   (spec:AST-110 FR7)
 * @position Node test of scope.mjs's scope choice; the toolchain case walks
 *   the swizzle module graph from disk, and the rest read no files
 */

import {afterEach, describe, expect, it} from 'vitest';

import {
  docTargets,
  isProvenSource,
  proofPackages,
  proofScope,
  runScope,
  toolchainChange,
} from './scope.mjs';

const component = ['packages/core/src/Button/Button.tsx'];

describe('which targets the swizzle proof checks', () => {
  it('checks nothing when no component source and no toolchain path changed', () => {
    expect(
      proofScope({
        changed: ['docs/README.md'],
        toolchain: undefined,
        relevant: [],
        hasParent: true,
      }).mode,
    ).toBe('none');
  });

  it('checks the affected targets of a pull request that changes component source', () => {
    expect(
      proofScope({
        changed: component,
        toolchain: undefined,
        relevant: component,
        hasParent: true,
      }).mode,
    ).toBe('affected');
  });

  it("checks the affected targets of main's run, diffed against its parent", () => {
    expect(
      proofScope({
        changed: component,
        toolchain: undefined,
        relevant: component,
        hasParent: true,
      }).mode,
    ).toBe('affected');
  });

  it('checks every target when a toolchain path changed', () => {
    const scope = proofScope({
      changed: ['packages/build/src/babel.js'],
      toolchain: 'packages/build/src/babel.js',
      relevant: [],
      hasParent: true,
    });
    expect(scope.mode).toBe('all');
    expect(scope.reason).toContain('packages/build/src/babel.js');
  });

  it("counts the Build package's source as toolchain, but not its tests", () => {
    expect(toolchainChange(['packages/build/src/babel.js'], 'HEAD')).toBe(
      'packages/build/src/babel.js',
    );
    for (const test of [
      'packages/build/src/next.turbopack.test.mjs',
      'packages/build/src/vite.build.test.ts',
    ]) {
      expect(toolchainChange([test], 'HEAD'), test).toBeUndefined();
    }
  });

  it("checks no target for a change to Lab's source or manifest", () => {
    expect(isProvenSource('packages/lab/src/Carousel/Carousel.tsx')).toBe(
      false,
    );
    expect(
      toolchainChange(['packages/lab/package.json'], 'HEAD'),
    ).toBeUndefined();
    expect(isProvenSource('packages/core/src/Button/Button.tsx')).toBe(true);
    expect(toolchainChange(['packages/core/package.json'], 'HEAD')).toBe(
      'packages/core/package.json',
    );
  });

  it('checks every target of a pull request whose change git cannot read', () => {
    const scope = proofScope({
      changed: null,
      toolchain: undefined,
      relevant: [],
      hasParent: true,
    });
    expect(scope.mode).toBe('all');
    expect(scope.reason).toMatch(/could not be read/);
  });

  it('checks every target of a local run whose change git cannot read', () => {
    expect(
      proofScope({
        changed: null,
        toolchain: undefined,
        relevant: [],
        hasParent: true,
      }).mode,
    ).toBe('all');
  });

  it('checks nothing in a checkout without a parent commit, and says why', () => {
    const scope = proofScope({
      changed: null,
      toolchain: undefined,
      relevant: [],
      hasParent: false,
    });
    expect(scope.mode).toBe('none');
    expect(scope.reason).toMatch(/no parent commit/);
  });

  it('checks every target when git fails in a checkout that has a parent, such as a merge-queue run', () => {
    expect(
      proofScope({
        changed: null,
        toolchain: undefined,
        relevant: [],
        hasParent: true,
      }).mode,
    ).toBe('all');
  });

  it('checks every target when asked for all of them', () => {
    expect(
      proofScope({
        changed: null,
        toolchain: undefined,
        relevant: [],
        hasParent: true,
        all: true,
      }).mode,
    ).toBe('all');
  });
});

describe('the packages a run proves (SWIZZLE_PROOF_PACKAGES)', () => {
  const saved = {...process.env};
  afterEach(() => {
    for (const key of ['SWIZZLE_PROOF_PACKAGES', 'SWIZZLE_PROOF_CHANGED']) {
      if (saved[key] == null) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });
  const scopeOf = (changed, packages) => {
    process.env.SWIZZLE_PROOF_CHANGED = changed.join(',');
    if (packages) process.env.SWIZZLE_PROOF_PACKAGES = packages;
    else delete process.env.SWIZZLE_PROOF_PACKAGES;
    return runScope();
  };

  it('proves every component package by default, and only the named ones when set', () => {
    delete process.env.SWIZZLE_PROOF_PACKAGES;
    expect(proofPackages()).toEqual(['core', 'charts', 'richtext', 'vega']);
    process.env.SWIZZLE_PROOF_PACKAGES = 'core, nonsense';
    expect(proofPackages()).toEqual(['core']);
  });

  it('proves a Core change of an unlabelled pull request: a new hook', () => {
    const run = scopeOf(['packages/core/src/hooks/useNew.ts'], 'core');
    expect(run.scope.mode).toBe('affected');
    expect(run.relevant).toEqual(['packages/core/src/hooks/useNew.ts']);
  });

  it('proves a Core component change with its doc example: both count, and the component is a doc target', () => {
    const component = [
      'packages/core/src/Divider/Divider.tsx',
      'packages/core/src/Divider/Divider.doc.mjs',
    ];
    const run = scopeOf(component, 'core');
    expect(run.scope.mode).toBe('affected');
    expect(run.relevant).toEqual(component);
    expect([...docTargets(run.relevant)]).toEqual([
      '@astryxdesign/core:Divider',
    ]);
  });

  it("counts no Lab hook target's doc: the proof does not cover Lab (lab__useTableInfinityMeasuredRows)", () => {
    const doc = [
      'packages/lab/src/TableInfinity/useTableInfinityMeasuredRows.doc.mjs',
    ];
    expect([...docTargets(doc)]).toEqual([
      '@astryxdesign/lab:useTableInfinityMeasuredRows',
    ]);
    // Lab is outside every scope, with the label too.
    expect(scopeOf(doc, undefined).scope.mode).toBe('none');
    expect(scopeOf(doc, 'core').scope.mode).toBe('none');
  });

  it('starts no leg for a Core snapshot or Markdown file: neither ships in a copy', () => {
    expect(
      scopeOf(
        ['packages/core/src/Button/__snapshots__/Button.test.tsx.snap'],
        'core',
      ).scope.mode,
    ).toBe('none');
    expect(
      scopeOf(['packages/core/src/Table/README.md'], 'core').scope.mode,
    ).toBe('none');
    expect(
      scopeOf(['packages/core/src/Button/Button.tsx'], 'core').scope.mode,
    ).toBe('affected');
  });

  it("counts a Core target's doc that sits in another folder: Heading's doc is Text/Heading.doc.mjs", () => {
    const doc = ['packages/core/src/Text/Heading.doc.mjs'];
    expect([...docTargets(doc)]).toEqual(['@astryxdesign/core:Heading']);
    expect(scopeOf(doc, 'core').scope.mode).toBe('affected');
  });

  it('counts a component manifest as toolchain only for a package the run proves', () => {
    expect(scopeOf(['packages/lab/package.json'], 'core').scope.mode).toBe(
      'none',
    );
    expect(scopeOf(['packages/core/package.json'], 'core').scope.mode).toBe(
      'all',
    );
    expect(scopeOf(['packages/lab/package.json'], undefined).scope.mode).toBe(
      'none',
    );
  });

  it("counts no Core hook's or helper's doc: Core's targets are its capitalized folders (swizzle --list)", () => {
    for (const doc of [
      'packages/core/src/hooks/useFocusTrap.doc.mjs',
      'packages/core/src/Theme/useTheme.doc.mjs',
    ]) {
      expect(scopeOf([doc], 'core').scope.mode, doc).toBe('none');
      expect([...docTargets([doc])], doc).toEqual([]);
    }
  });

  it("proves a target whose own doc alone changed: its copy renders from the doc's playground defaults", () => {
    const doc = ['packages/core/src/Divider/Divider.doc.mjs'];
    expect(scopeOf(doc, 'core').scope.mode).toBe('affected');
    expect([...docTargets(doc)]).toEqual(['@astryxdesign/core:Divider']);
    // A Lab doc is outside Core-only scope.
    expect(
      scopeOf(['packages/lab/src/Pill/Pill.doc.mjs'], 'core').scope.mode,
    ).toBe('none');
  });

  it('proves nothing for a docs-only change', () => {
    expect(scopeOf(['docs/README.md'], 'core').scope.mode).toBe('none');
  });

  it('proves nothing for a Lab-only change, under Core-only scope or with every package', () => {
    const lab = ['packages/lab/src/Pill/Pill.tsx'];
    expect(scopeOf(lab, 'core').scope.mode).toBe('none');
    expect(scopeOf(lab, undefined).scope.mode).toBe('none');
  });

  it('still proves every target for a toolchain change, whatever the packages', () => {
    expect(
      scopeOf(['packages/cli/test/swizzle-proof/proof.mjs'], 'core').scope.mode,
    ).toBe('all');
  });
});
