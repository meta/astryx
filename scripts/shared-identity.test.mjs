// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file shared-identity.test.mjs
 * @input The shipped source of the packages swizzle copies from, and
 *   scripts/shared-identity.baseline.json
 * @output Fails when a module keeps cross-module identity in module scope
 *   (a module-local symbol or registry) that the baseline does not list, or
 *   when the baseline lists one the source no longer has
 *   (spec:AST-110 FR3, FR7)
 * @position Node test over source; needs no build
 */

import fs from 'node:fs';
import path from 'node:path';
import {describe, expect, it} from 'vitest';

import {
  REPO,
  checkSharedSlots,
  findAll,
  findInSource,
  sharedSlots,
  slotsInSource,
} from './shared-identity.mjs';

const BASELINE = path.join(REPO, 'scripts/shared-identity.baseline.json');
const FIX =
  'Keep it under a registered key: sharedKey or realmValue from ' +
  'packages/core/src/utils/sharedRealm.ts, createSharedContext for a ' +
  'context, and for a type brand one optional phantom member typed never ' +
  '(spec:AST-110 FR3).';

describe('cross-module identity in module scope (spec:AST-110 FR3)', () => {
  it('flags a module-local symbol brand and passes a shared key', () => {
    const local = findInSource(
      'brand.ts',
      [
        `const brand: unique symbol = Symbol('Brand');`,
        `export interface Branded { readonly [brand]: true }`,
        `export function make(): Branded { return {[brand]: true}; }`,
      ].join('\n'),
    );
    expect(local.map(hit => hit.name)).toEqual(['brand']);
    const shared = findInSource(
      'brand.ts',
      [
        `import {sharedKey} from './sharedRealm';`,
        `const BRAND = sharedKey('brand', 1);`,
        `export interface Branded { readonly '@astryxdesign/core/brand/v1'?: never }`,
        `export function make(): Branded { return {[BRAND]: true} as Branded; }`,
      ].join('\n'),
    );
    expect(shared).toEqual([]);
  });

  it('flags a module-scope registry an exported function reads', () => {
    const hits = findInSource(
      'host.ts',
      [
        `let registered: unknown = null;`,
        `export function registerHost(host: unknown) { registered = host; }`,
      ].join('\n'),
    );
    expect(hits.map(hit => hit.name)).toEqual(['registered']);
  });

  it('flags state an export reaches through a private helper or an export list, including a literal it changes', () => {
    const hits = findInSource(
      'claims.ts',
      [
        `const held = new Map<number, string>();`,
        `const regions: WeakMap<Document, string> = new WeakMap();`,
        `const claims: Record<string, number[]> = {overflow: []};`,
        `function remember(id: number) { held.set(id, 'x'); claims.overflow.push(id); }`,
        `function claim(id: number) { remember(id); }`,
        `export {claim};`,
      ].join('\n'),
    );
    expect(hits.map(hit => [hit.name, hit.why])).toEqual([
      ['held', 'module state the exported claim uses'],
      ['claims', 'module state the exported claim uses'],
      ['regions', 'a per-document store in module scope'],
    ]);
  });

  it('flags state a function the module hands out at load reaches', () => {
    const hits = findInSource(
      'route.ts',
      [
        `import {installRoute} from './other';`,
        `const deferred = new WeakMap<object, string>();`,
        `function announce(scope: object) { deferred.set(scope, 'x'); }`,
        `installRoute({announce});`,
      ].join('\n'),
    );
    expect(hits.map(hit => hit.name)).toEqual(['deferred']);
  });

  it('lists every hit in the baseline, and nothing the source no longer has', () => {
    const baseline = JSON.parse(fs.readFileSync(BASELINE, 'utf8')).entries;
    const hits = findAll();
    const found = new Set(hits.map(hit => `${hit.file}:${hit.name}`));
    const unlisted = hits
      .filter(hit => !(`${hit.file}:${hit.name}` in baseline))
      .map(hit => `${hit.file}:${hit.name}: ${hit.why}. ${FIX}`);
    const stale = Object.keys(baseline).filter(key => !found.has(key));
    expect(unlisted, 'new module-scope identity').toEqual([]);
    expect(
      stale,
      'baseline entries the source no longer has; delete them',
    ).toEqual([]);
  });

  it('names every shared slot with a literal name and version, once unless a record shares it', () => {
    // A slot's name and version are its identity across copies: a computed
    // name could change with a file move, and two calls with one name would
    // share a slot by accident. A move keeps the name, or bumps the version.
    // A slot a record shares on purpose is listed in sharedSlots.
    const slots = sharedSlots();
    expect(
      slots
        .filter(slot => slot.slot == null)
        .map(slot => `${slot.file}:${slot.line} ${slot.helper}`),
      'shared slots named without a literal name and version',
    ).toEqual([]);
    const listed = JSON.parse(fs.readFileSync(BASELINE, 'utf8')).sharedSlots;
    const result = checkSharedSlots(slots, listed);
    expect(result.repeated, 'shared slots named twice').toEqual([]);
    expect(
      result.files,
      'shared slots declared in other files than sharedSlots lists',
    ).toEqual([]);
    expect(
      result.diverged,
      'shared slots declared with another helper, type or version',
    ).toEqual([]);
    expect(
      result.stale,
      'sharedSlots entries no longer shared; delete them',
    ).toEqual([]);
    expect(result.reasons, 'sharedSlots entries without a reason').toEqual([]);
  });

  describe('a slot shared on purpose (sharedSlots)', () => {
    const at = (
      file,
      line,
      version = '1',
      types = 'Element,number',
      helper = 'sharedWeakMap',
    ) => ({
      file,
      line,
      helper,
      slot: `motion/curve-ends/curve-ends/v${version}`,
      version,
      types,
    });
    const animator = 'packages/core/src/motion/animator.ts';
    const hold = 'packages/core/src/Layer/inputHold.ts';
    const entry = {
      files: [animator, hold],
      reason: 'INV16: the animator and the input hold share one map',
    };
    const listed = {'motion/curve-ends/curve-ends': entry};
    const none = {
      repeated: [],
      files: [],
      diverged: [],
      stale: [],
      reasons: [],
    };

    it('passes a repeat listed with exactly its files, one helper, type and version', () => {
      expect(checkSharedSlots([at(animator, 4), at(hold, 9)], listed)).toEqual(
        none,
      );
    });

    it('fails an unlisted repeat', () => {
      expect(
        checkSharedSlots([at(animator, 4), at(hold, 9)], {}).repeated,
      ).toEqual([
        `motion/curve-ends/curve-ends/v1: ${animator}:4 and ${hold}:9`,
      ]);
    });

    it('fails a declaration in a file the entry does not list, and a listed file without one', () => {
      const other = 'packages/core/src/Popover/Popover.tsx';
      const result = checkSharedSlots(
        [at(animator, 4), at(hold, 9), at(other, 2)],
        listed,
      );
      expect(result.files).toHaveLength(1);
      expect(result.files[0]).toContain(other);
      expect(
        checkSharedSlots([at(animator, 4), at(other, 2)], listed).files[0],
      ).toContain(`listed for ${[animator, hold].sort().join(', ')}`);
    });

    it('fails listed declarations whose version or value type differ', () => {
      expect(
        checkSharedSlots([at(animator, 4), at(hold, 9, '2')], listed).diverged,
      ).toHaveLength(1);
      expect(
        checkSharedSlots(
          [at(animator, 4), at(hold, 9, '1', 'Element,string')],
          listed,
        ).diverged[0],
      ).toContain('sharedWeakMap<Element,string>(v1)');
    });

    it('fails a stale entry: a listed slot declared once or not at all', () => {
      expect(checkSharedSlots([at(animator, 4)], listed).stale).toEqual([
        `motion/curve-ends/curve-ends: listed, but declared only at ${animator}:4`,
      ]);
      expect(checkSharedSlots([], listed).stale).toHaveLength(1);
    });

    it('fails a second declaration inside a listed file', () => {
      expect(
        checkSharedSlots(
          [at(animator, 4), at(animator, 6), at(hold, 9)],
          listed,
        ).files,
      ).toEqual([
        `motion/curve-ends/curve-ends: declared more than once in ${animator}; a shared slot is declared once in each listed file`,
      ]);
    });

    it('fails an entry that lists fewer than two distinct files', () => {
      expect(
        checkSharedSlots([at(animator, 4), at(animator, 9)], {
          'motion/curve-ends/curve-ends': {
            files: [animator, animator],
            reason: entry.reason,
          },
        }).files,
      ).toEqual([
        'motion/curve-ends/curve-ends: lists 1 distinct file; a slot shared across modules lists two or more',
      ]);
    });

    it('fails listed declarations made with another helper', () => {
      expect(
        checkSharedSlots(
          [at(animator, 4), at(hold, 9, '1', 'Element,number', 'sharedMap')],
          listed,
        ).diverged[0],
      ).toContain('sharedMap<Element,number>(v1)');
    });

    it('fails an entry with no reason', () => {
      expect(
        checkSharedSlots([at(animator, 4), at(hold, 9)], {
          'motion/curve-ends/curve-ends': {files: entry.files, reason: ' '},
        }).reasons,
      ).toEqual(['motion/curve-ends/curve-ends: no reason']);
    });

    it("reads a declaration's helper, version and type arguments, without whitespace", () => {
      const [slot] = slotsInSource(
        'curve.ts',
        `const ends = sharedWeakMap<Element, Map<string,  number>>('motion/curve-ends/curve-ends', 1);`,
      );
      expect(slot).toMatchObject({
        helper: 'sharedWeakMap',
        slot: '@astryxdesign/core/motion/curve-ends/curve-ends/v1',
        version: '1',
        types: 'Element,Map<string,number>',
      });
    });

    it('reads a registered key written as a versioned literal, with its version and no type arguments', () => {
      const [slot] = slotsInSource(
        'host.ts',
        `const HOST: unique symbol = Symbol.for('@astryxdesign/core/swipe/host/v2');`,
      );
      expect(slot).toMatchObject({
        helper: 'Symbol.for',
        slot: '@astryxdesign/core/swipe/host/v2',
        version: '2',
        types: '',
      });
    });
  });

  it('reads the slot names of every helper kind, Charts included', () => {
    // The uniqueness check above passes vacuously for a helper it cannot see.
    const helpers = new Set(sharedSlots().map(slot => slot.helper));
    expect(helpers).toContain('chartsSlot');
    expect(helpers).toContain('chartsKey');
  });

  it('reads a registered key written as a literal, by its full key', () => {
    const slots = sharedSlots();
    // Swipe's host is a Symbol.for literal that a release shipped unversioned.
    expect(slots).toContainEqual(
      expect.objectContaining({
        file: 'packages/core/src/Swipe/swipeHost.ts',
        helper: 'Symbol.for',
        slot: '@astryxdesign/core/swipe/host',
        version: null,
        types: '',
      }),
    );
    // A helper call is spelled as its full registered key too.
    expect(
      slots.filter(slot => slot.helper === 'chartsSlot' && slot.slot != null),
    ).not.toHaveLength(0);
    for (const slot of slots) {
      if (slot.slot != null) {
        expect(slot.slot, `${slot.file}:${slot.line}`).toMatch(
          /^@astryxdesign\/[a-z-]+\//,
        );
      }
    }
  });

  it('gives every allowed entry a reason and every open entry a fix group, and every shared slot its reason and files', () => {
    const file = JSON.parse(fs.readFileSync(BASELINE, 'utf8'));
    for (const [name, entry] of Object.entries(file.sharedSlots)) {
      expect(entry.reason, name).toMatch(/\S/);
      expect(new Set(entry.files ?? []).size, name).toBeGreaterThanOrEqual(2);
    }
    const baseline = file.entries;
    for (const [key, entry] of Object.entries(baseline)) {
      if (entry.status === 'allowed') {
        expect(entry.reason, key).toMatch(/\S/);
      } else {
        expect(entry.status, key).toBe('open');
        expect(entry.group, key).toMatch(/\S/);
      }
    }
  });
});
