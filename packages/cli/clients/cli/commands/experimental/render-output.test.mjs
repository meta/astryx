// Copyright (c) Meta Platforms, Inc. and affiliates.

import {afterEach, describe, expect, it, vi} from 'vitest';
import {printRendered} from './render-output.mjs';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('the text a render prints', () => {
  it('names the first ten remote images and counts the rest, as it does files', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const fetched = Array.from(
      {length: 12},
      (_, i) => `https://cdn.example.com/fetched-${i}.png`,
    );
    const failed = Array.from({length: 13}, (_, i) => ({
      url: `https://cdn.example.com/failed-${i}.png`,
      reason: 'no answer in time',
    }));
    printRendered(
      /** @type {any} */ ({
        input: 'page.tsx',
        output: 'page.html',
        bytes: 2048,
        cssBytes: 1024,
        markupBytes: 512,
        sourceBytes: 256,
        classes: 3,
        images: 25,
        files: ['page.tsx'],
        stylesheets: [],
        scriptBytes: 4096,
        scriptModules: 2,
        warnings: [],
        remoteImages: {fetched, failed},
        checks: {outside: [], roundTrip: {exact: true, files: 1, differs: []}},
      }),
      'astryx',
    );
    const out = log.mock.calls.map(call => call.join(' ')).join('\n');
    expect(out).toContain('fetched-9.png, ... and 2 more');
    expect(out).not.toContain('fetched-10.png');
    expect(out.match(/failed-\d+\.png/g)).toHaveLength(10);
    expect(out).toContain('... and 3 more');
  });
});

/**
 * A render's answer, with `esbuild` when a script was built.
 * @param {{build: string, version: string | null, reason: string}} [esbuild]
 */
const rendered = esbuild =>
  /** @type {any} */ ({
    input: 'page.tsx',
    output: 'page.html',
    bytes: 2048,
    cssBytes: 1024,
    markupBytes: 512,
    sourceBytes: 256,
    classes: 3,
    images: 0,
    files: ['page.tsx'],
    stylesheets: [],
    scriptBytes: 4096,
    scriptModules: 2,
    warnings: [],
    checks: {outside: [], roundTrip: {exact: true, files: 1, differs: []}},
    ...(esbuild ? {esbuild} : {}),
  });

/**
 * The text's esbuild lines, read back into the JSON's shape.
 * @param {object} data
 */
function esbuildLines(data) {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  printRendered(/** @type {any} */ (data), 'astryx');
  const out = log.mock.calls.map(call => call.join(' ')).join('\n');
  log.mockRestore();
  return out
    .split('\n')
    .filter(line => /^build:/.test(line))
    .map(line => {
      const parts = /^build:\s+(\S+)(?: (\S+))? \((.*)\)$/.exec(line);
      return parts
        ? {build: parts[1], version: parts[2] ?? null, reason: parts[3]}
        : {unread: line};
    });
}

describe("the text's esbuild line", () => {
  it.each([
    [
      'a native esbuild',
      {
        build: 'esbuild',
        version: '0.28.9',
        reason: "the project's esbuild satisfies ^0.28.2",
      },
    ],
    [
      'esbuild-wasm',
      {
        build: 'esbuild-wasm',
        version: '0.28.2',
        reason:
          "the project's esbuild 0.25.12 is outside ^0.28.2; the esbuild beside the CLI 0.25.12 is outside ^0.28.2",
      },
    ],
    [
      'an esbuild-wasm with no readable version',
      {
        build: 'esbuild-wasm',
        version: null,
        reason:
          "the CLI's esbuild-wasm has no readable version, so no native esbuild can be checked",
      },
    ],
  ])('is exactly one line that says what the JSON says, for %s', (_, esbuild) => {
    expect(esbuildLines(rendered(esbuild))).toEqual([esbuild]);
  });

  it('is absent when the answer carries no esbuild, as a markup-only render does', () => {
    expect(esbuildLines(rendered())).toEqual([]);
  });
});
