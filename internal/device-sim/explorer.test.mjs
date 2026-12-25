// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The Node resolver gives the contracts resolver's answers over the
 *   device explorer's facet grid, as the Rust generator's parity test does.
 */

import fs from 'node:fs';
import path from 'node:path';

import {describe, expect, it} from 'vitest';

import {readBlocks} from '../../scripts/check-contracts.mjs';

import {
  COMPONENTS,
  deviceScope,
  explorerTable,
  floor,
  legible,
  pair,
  profile,
  rulesFrom,
} from './explorer.mjs';

const here = import.meta.dirname;
const root = path.resolve(here, '../..');
const blocks = readBlocks(root);
const oracle = JSON.parse(
  fs.readFileSync(path.join(here, 'generator/tests/oracle-grid.json'), 'utf8'),
);
const KEYS = [
  'pointer',
  'keys',
  'buttons',
  'rotary',
  'voice',
  'scanning',
  'screen',
];

/** Every difference from the oracle, one line each. */
function differences() {
  const rules = rulesFrom(blocks);
  const component = name =>
    blocks.find(b => b.kind === 'component' && b.name === name)?.value;
  const out = [];
  for (const [key, [mask, leg, cellText]] of Object.entries(oracle.devices)) {
    const vals = key.split('|');
    const facets = Object.fromEntries(
      KEYS.map((k, i) => [
        k,
        ['rotary', 'voice', 'scanning'].includes(k) ? Number(vals[i]) : vals[i],
      ]),
    );
    const d = profile({facets});
    const scope = deviceScope(d);
    oracle.facts.forEach((f, i) => {
      const want = Math.floor(mask / 2 ** i) % 2 === 1;
      const got = scope(`device.${f}`) !== undefined;
      if (want !== got)
        out.push(`${key} fact ${f}: oracle ${want}, here ${got}`);
    });
    const got = d.display ? legible(d.display) : [];
    if (JSON.stringify(got) !== JSON.stringify(leg ?? [])) {
      out.push(
        `${key} legible: oracle ${JSON.stringify(leg)}, here ${JSON.stringify(got)}`,
      );
    }
    String(cellText)
      .split('; ')
      .forEach((cell, ci) => {
        const name = oracle.components[ci];
        const c = component(name);
        if (!c) {
          out.push(`${key} ${name}: no block`);
          return;
        }
        const [flags = '', ...parts] = cell.split(' ');
        const f = floor(d, c, c.uses !== undefined, rules);
        if (
          flags.startsWith('F') !== f.met ||
          (flags[1] === 'A') !== f.absent
        ) {
          out.push(
            `${key} ${name} floor: oracle ${flags}, here met ${f.met} absent ${f.absent} (${f.reach})`,
          );
        }
        const mine = pair(d, c, rules);
        const seen = [];
        for (const p of parts) {
          const [s, k] = p.split(':');
          const slot = oracle.slots[Number(s)];
          const want = k === '-' ? null : oracle.candidates[Number(k)];
          seen.push(slot);
          const hit = mine.find(x => x.slot === slot);
          const pick = hit?.picks[0] ?? null;
          if (!hit || pick !== want) {
            out.push(
              `${key} ${name} ${slot}: oracle ${want}, here ${hit ? pick : 'absent'}`,
            );
          }
        }
        for (const x of mine) {
          if (!seen.includes(x.slot)) {
            out.push(
              `${key} ${name} ${x.slot}: oracle absent, here ${x.picks[0]}`,
            );
          }
        }
      });
  }
  return out;
}

describe('device explorer resolver', () => {
  it('matches the contracts resolver on every device of the grid', () => {
    expect(Object.keys(oracle.devices)).toHaveLength(1008);
    expect(differences().slice(0, 40)).toEqual([]);
  });

  it('writes one result for every device and component of the grid', () => {
    const table = JSON.parse(explorerTable(blocks));
    expect(table.components).toEqual(COMPONENTS);
    expect(Object.keys(table.devices)).toHaveLength(1008);
    for (const row of Object.values(table.devices)) {
      expect(row.c).toHaveLength(COMPONENTS.length);
      expect(table.whole[row.d]).toBeDefined();
      for (const id of row.c) expect(table.cells[id]).toBeDefined();
    }
  });

  it('writes the same text on every run', () => {
    expect(explorerTable(blocks)).toBe(explorerTable(blocks));
  });
});
