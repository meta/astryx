// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Colocated tests for the hook.detail leaf, run against the real
 * @astryxdesign/core registry. The list leaf is covered end-to-end by
 * cli/commands/detail-levels.test.mjs; this covers the single-hook detail
 * projection (envelope shape + the ERR_UNKNOWN_HOOK fuzzy-suggestion path).
 */

import {describe, it, expect} from 'vitest';
import * as path from 'node:path';
import {fileURLToPath} from 'node:url';
import {detail} from './detail.mjs';

// api/hook/detail/ -> up 5 = repo root (has packages/core, which findCoreDir walks to).
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../..');

const SLOW = 30_000;

describe('hook.detail leaf', () => {
  it('resolves a real hook into a hook.detail envelope', async () => {
    const res = await detail('useMediaQuery', {cwd: REPO});
    expect(res.type).toBe('hook.detail');
    expect(res.data.name).toBe('useMediaQuery');
    // The full authored doc is projected verbatim, so params/returns arrays exist.
    expect(Array.isArray(res.data.params)).toBe(true);
    expect(Array.isArray(res.data.returns)).toBe(true);
  }, SLOW);

  it('resolves useCombobox from the Selector entry point with its field props and the requirements it names', async () => {
    const res = await detail('useCombobox', {cwd: REPO});
    expect(res.data.importPath).toBe('@astryxdesign/core/Selector');
    expect(res.data.returns.map(entry => entry.name)).toEqual(
      expect.arrayContaining(['getFieldProps', 'getListboxProps', 'getOptionProps']),
    );
    expect(res.data.usage.accessibility?.map(entry => entry.requirement)).toEqual(
      [1, 2, 3, 4, 5, 6, 7].map(n => `AST-075 FR${n}`),
    );
  }, SLOW);

  it('throws ERR_UNKNOWN_HOOK with fuzzy suggestions for an unknown hook', async () => {
    let err;
    try {
      await detail('useNope', {cwd: REPO});
    } catch (e) {
      err = e;
    }
    expect(err).toBeDefined();
    expect(err.code).toBe('ERR_UNKNOWN_HOOK');
    expect(err.message).toBe('No hook named "useNope"');
    expect(Array.isArray(err.suggestions)).toBe(true);
  }, SLOW);

  it('throws ERR_UNKNOWN_HOOK instead of falling back for near hook names', async () => {
    let modalErr;
    try {
      await detail('useModal', {cwd: REPO});
    } catch (e) {
      modalErr = e;
    }
    expect(modalErr).toBeDefined();
    expect(modalErr.code).toBe('ERR_UNKNOWN_HOOK');

    let layersErr;
    try {
      await detail('useLayers', {cwd: REPO});
    } catch (e) {
      layersErr = e;
    }
    expect(layersErr).toBeDefined();
    expect(layersErr.code).toBe('ERR_UNKNOWN_HOOK');
    expect(layersErr.suggestions[0]?.name).toBe('useLayer');
  }, SLOW);

  it('throws ERR_UNKNOWN_HOOK for a component name instead of answering with its doc', async () => {
    let err;
    try {
      await detail('Button', {cwd: REPO});
    } catch (e) {
      err = e;
    }
    expect(err).toBeDefined();
    expect(err.code).toBe('ERR_UNKNOWN_HOOK');

    const res = await detail('Layer', {cwd: REPO});
    expect(res.data.name).toBe('useLayer');
  }, SLOW);
});
