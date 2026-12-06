// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file no-component-effects.baseline.mjs
 * @description Writes (or, with --check, verifies) the baseline of Effects
 * that `@astryx/no-component-effects` allows: every Effect in a shipped
 * component file, and every Effect in a hook file without its reason comment,
 * as of today. Run it after a change removes Effects, so the list only ever
 * names Effects that still exist. With --counts it prints the totals per
 * package and per component folder.
 *
 *   node internal/eslint-plugin-astryx/no-component-effects.baseline.mjs [--check] [--counts]
 */

import fs from 'node:fs';
import path from 'node:path';
import {scope} from './no-component-effects.js';
import {runRuleBaseline} from './rule-baseline.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const baselineFile = path.join(
  import.meta.dirname,
  'no-component-effects.baseline.json',
);

await runRuleBaseline({
  ruleId: '@astryx/no-component-effects',
  scope,
  targets: fs
    .readdirSync(path.join(root, 'packages'))
    .filter(name => fs.existsSync(path.join(root, 'packages', name, 'src')))
    .map(name => `packages/${name}/src`),
  baselineFile,
  entryFromMessage: message => /^'([^']+)'/.exec(message)?.[1] ?? null,
  unique: false,
  noun: 'Effects',
});

if (process.argv.includes('--counts')) {
  const baseline = JSON.parse(fs.readFileSync(baselineFile, 'utf8'));
  const byPackage = new Map();
  const byFolder = new Map();
  let component = 0;
  let unreasoned = 0;
  for (const [file, entries] of Object.entries(baseline)) {
    const parts = file.split('/');
    const pkg = parts[1];
    const folder = parts.slice(0, Math.min(parts.length - 1, 4)).join('/');
    for (const entry of entries) {
      const kind = entry.split(':')[0];
      if (kind === 'component') component += 1;
      else unreasoned += 1;
      const p = byPackage.get(pkg) ?? {
        component: 0,
        unreasoned: 0,
        files: new Set(),
      };
      p[kind] += 1;
      p.files.add(file);
      byPackage.set(pkg, p);
      const f = byFolder.get(folder) ?? {component: 0, unreasoned: 0};
      f[kind] += 1;
      byFolder.set(folder, f);
    }
  }
  console.log(
    `Effects in component files: ${component}; Effects in hook files without a reason comment: ${unreasoned}; files: ${Object.keys(baseline).length}`,
  );
  for (const [pkg, p] of [...byPackage].sort())
    console.log(
      `package ${pkg}: component ${p.component}, unreasoned ${p.unreasoned}, files ${p.files.size}`,
    );
  for (const [folder, f] of [...byFolder].sort(
    (a, b) =>
      b[1].component + b[1].unreasoned - (a[1].component + a[1].unreasoned),
  ))
    console.log(
      `folder ${folder}: component ${f.component}, unreasoned ${f.unreasoned}`,
    );
}
