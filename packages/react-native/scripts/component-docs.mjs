// Copyright (c) Meta Platforms, Inc. and affiliates.

// Upkeep of the component docs' web-text reviews (scripts/component-docs-web-text-reviewed.json).
//
//   node scripts/component-docs.mjs --update-reviewed-digests
//
// Each review digests its sentence, the text of its `where` lines, their line offset in the whole top-level declaration
// they sit in and that declaration (or the whole file outside any): component-docs-contract.mjs `citedDigest`. A review
// never stays current when the code it cites changes (spacing and trailing commas aside); it also goes stale when anything else in that declaration changes
// or when lines are added or removed above the cited lines, unless an identical copy of the cited lines slides into
// its place. For each review the command:
//   - leaves a current review as it is;
//   - moves `where` when exactly one other place in the file gives the review's digest (the same lines at the same
//     offset in the same declaration), and lists it;
//   - otherwise writes a new digest at the old `where`, and lists it: `where` may now name other code.
// Read each listed sentence against the code at its `where` before you commit, and fix the sentence, the verdict or
// `where` when they no longer hold. It exits 1, and writes nothing, when a review cites a file that is gone or lines past
// its end.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {reviewStatus, proposedWhere, webTextDigest, citeIndex, citedDigest, parseWhere} from './component-docs-contract.mjs';

const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REVIEWED = path.join(PACKAGE_ROOT, 'scripts/component-docs-web-text-reviewed.json');

const USAGE = 'usage: node scripts/component-docs.mjs --update-reviewed-digests';

/** The digest a review gets for its sentence and the code at its `where` today, or null when that code is not there. */
function digestNow(sentence, entry) {
  if (!entry.where) return webTextDigest(sentence, '');
  const at = parseWhere(entry.where);
  const file = at && path.join(PACKAGE_ROOT, at.file);
  if (!file || !fs.existsSync(file)) return null;
  return citedDigest(sentence, citeIndex(at.file, fs.readFileSync(file, 'utf8')), at.first, at.last);
}

/**
 * The reviews brought up to date, as a new record, with one line per change. `moved` lists the reviews given a new
 * `where` (`proposedWhere`), `restamped` the ones given a new digest, `broken` the ones whose `where` names no code.
 */
export function updateReviewedDigests(record) {
  const next = structuredClone(record);
  const cache = new Map();
  const moved = [];
  const restamped = [];
  const broken = [];
  for (const [component, entries] of Object.entries(next.components)) {
    for (const [sentence, entry] of Object.entries(entries)) {
      const status = reviewStatus(sentence, entry, undefined, cache);
      if (status.state === 'current') continue;
      const where = proposedWhere(sentence, entry, undefined, cache);
      if (where) {
        moved.push(`${component}: ${entry.where} -> ${where}: ${sentence}`);
        entry.where = where;
        continue;
      }
      const digest = digestNow(sentence, entry);
      if (digest == null) {
        broken.push(`${component}: ${entry.where}: no such file or lines: ${sentence}`);
        continue;
      }
      restamped.push(`${component}: ${entry.where ?? '(no code)'}: ${sentence}`);
      entry.digest = digest;
    }
  }
  return {record: next, moved, restamped, broken};
}

function main() {
  const args = process.argv.slice(2);
  if (args.length !== 1 || args[0] !== '--update-reviewed-digests') {
    console.error(USAGE);
    process.exit(2);
  }
  const record = JSON.parse(fs.readFileSync(REVIEWED, 'utf8'));
  const {record: next, moved, restamped, broken} = updateReviewedDigests(record);
  if (broken.length) {
    console.error(`Reviews whose \`where\` names no code (fix \`where\`, then run this again):\n${broken.map(line => `  ${line}`).join('\n')}`);
    process.exit(1);
  }
  if (moved.length) console.log(`Moved (exactly one other place gives the review's digest; read each at its new \`where\` before you commit):\n${moved.map(line => `  ${line}`).join('\n')}`);
  if (restamped.length) console.log(`Stale (cited code or its declaration changed): check that each \`where\` still names the cited code, then read the sentence against it before you commit:\n${restamped.map(line => `  ${line}`).join('\n')}`);
  if (moved.length || restamped.length) fs.writeFileSync(REVIEWED, `${JSON.stringify(next, null, 2)}\n`);
  console.log(`${restamped.length} review(s) re-stamped, ${moved.length} moved, ${Object.values(record.components).reduce((sum, entries) => sum + Object.keys(entries).length, 0) - restamped.length - moved.length} current.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
