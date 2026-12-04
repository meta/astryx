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

import {describe, expect, it} from 'vitest';

import {isProvenSource, proofScope, toolchainChange} from './scope.mjs';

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
    expect(isProvenSource('packages/lab/src/Carousel/Carousel.tsx')).toBe(false);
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
