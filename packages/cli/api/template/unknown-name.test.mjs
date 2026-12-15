// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The suggestions an unknown template name prints: the closest
 * templates first, and the list stops where the matches get weaker. A name
 * that shares no word with any template still lists every template.
 */

import {describe, it, expect} from 'vitest';
import * as path from 'node:path';
import {fileURLToPath} from 'node:url';
import {template} from './template.mjs';
import {nameWords} from '../../foundation/text/suggest-order.mjs';

const cwd = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../..',
);
const SLOW = 30_000;

/** @param {string} name */
async function suggested(name) {
  const error = await template(name, {cwd}).catch(e => e);
  expect(error.code).toBe('ERR_UNKNOWN_TEMPLATE');
  return error.suggestions.map((/** @type {{name: string}} */ s) => s.name);
}

describe('unknown template suggestions', () => {
  it(
    'lists only templates that carry the typed words when one carries them all',
    async () => {
      const all = await suggested('zzqx-nothing-like-it');
      const near = await suggested('settings-panel');
      expect(near.length).toBeGreaterThan(0);
      expect(near.length).toBeLessThan(all.length);
      for (const name of near.slice(1)) {
        const words = nameWords(name);
        expect(words).toContain('setting');
        expect(words).toContain('panel');
      }
    },
    SLOW,
  );

  it(
    'does not narrow the list on a one-letter word',
    async () => {
      const all = await suggested('zzqx-nothing-like-it');
      expect(await suggested('a11y')).toHaveLength(all.length);
    },
    SLOW,
  );

  it(
    'lists every template when no template shares a word with the name',
    async () => {
      const all = await suggested('zzqx-nothing-like-it');
      expect(new Set(all).size).toBe(all.length);
      expect(all.length).toBeGreaterThan(100);
    },
    SLOW,
  );

  it.each([
    ['AppShellContentOnxy', 'AppShellContentOnly'],
    ['AppShellCotnentOnly', 'AppShellContentOnly'],
    ['ApsPhellShowcase', 'AppShellShowcase'],
    ['ai-chat-ladning', 'ai-chat-landing'],
    ['dasbhoard', 'dashboard'],
  ])(
    'puts the template a typo of %s slips from first',
    async (typed, meant) => {
      expect((await suggested(typed))[0]).toBe(meant);
    },
    SLOW,
  );

  it(
    'keeps a template that carries every typed word ahead of its near-name siblings',
    async () => {
      // DragToSnapPointsCard carries drag, snap, point and card, and is also
      // two slips from the typed name; it keeps its full-match rank.
      expect((await suggested('drag-snap-point-card'))[0]).toBe(
        'DragToSnapPointsCard',
      );
    },
    SLOW,
  );
});

describe('a template left out by --type or --package', () => {
  /**
   * @param {string} name
   * @param {{type?: 'page' | 'block', package?: string}} filters
   */
  async function refused(name, filters) {
    const error = await template(name, {cwd, ...filters}).catch(e => e);
    expect(error.code).toBe('ERR_UNKNOWN_TEMPLATE');
    return error;
  }

  it(
    'names the --type, and lists the template it left out',
    async () => {
      const error = await refused('dashboard', {type: 'block'});
      expect(error.message).toBe('No block template "dashboard"');
      expect(error.suggestions).toEqual([
        {name: 'dashboard', reason: 'page template in @astryxdesign/core'},
      ]);
    },
    SLOW,
  );

  it(
    'names the --package, and lists the template it left out',
    async () => {
      const error = await refused('dashboard', {package: '@nope/x'});
      expect(error.message).toBe(
        'No template "dashboard" in package "@nope/x"',
      );
      expect(error.suggestions).toEqual([
        {name: 'dashboard', reason: 'page template in @astryxdesign/core'},
      ]);
    },
    SLOW,
  );

  it(
    'names both filters when both are given',
    async () => {
      const error = await refused('dashboard', {
        type: 'block',
        package: '@astryxdesign/core',
      });
      expect(error.message).toBe(
        'No block template "dashboard" in package "@astryxdesign/core"',
      );
      expect(error.suggestions).toEqual([
        {name: 'dashboard', reason: 'page template in @astryxdesign/core'},
      ]);
    },
    SLOW,
  );

  it(
    'refuses a --type that is not page or block, as --list does',
    async () => {
      const expectedSuggestions = [
        {name: 'page', reason: 'valid type'},
        {name: 'block', reason: 'valid type'},
      ];
      for (const type of ['pages', '']) {
        for (const options of [
          {cwd, type: /** @type {any} */ (type)},
          {cwd, skeleton: true, type: /** @type {any} */ (type)},
        ]) {
          const error = await template('dashboard', options).catch(e => e);
          expect(error.code).toBe('ERR_INVALID_ARGUMENT');
          expect(error.message).toBe(
            `Unknown template type "${type}". Valid types: page, block.`,
          );
          expect(error.suggestions).toEqual(expectedSuggestions);
        }
      }
      const listError = await template(undefined, {
        cwd,
        list: true,
        type: /** @type {any} */ (''),
      }).catch(e => e);
      expect(listError.code).toBe('ERR_INVALID_ARGUMENT');
    },
    SLOW,
  );

  it(
    'keeps the unknown-name answer for a name no template has',
    async () => {
      const error = await refused('dasbhoard', {type: 'block'});
      expect(error.message).toBe('Unknown template "dasbhoard"');
      expect(error.suggestions[0].name).toBe('dashboard');
    },
    SLOW,
  );
});
