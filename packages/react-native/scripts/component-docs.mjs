// Copyright (c) Meta Platforms, Inc. and affiliates.

// Upkeep of the component docs' web-text reviews (scripts/component-docs-web-text-reviewed.json).
//
//   node scripts/component-docs.mjs --update-reviewed-digests
//
// Each review digests its sentence and the code at its `where` lines (component-docs-contract.mjs `citedDigest`): each
// syntax unit a code token on those lines belongs to, whole; a function, class, interface or enum header gives its
// signature plus the units of its body on the cited lines; a comment line gives its own text. Code that appears more than
// once in its file digests the whole top-level declaration around it instead, or the whole file when there is none or
// the code is that whole statement. A review never stays current when the code it cites changes; it may also go stale when
// nearby code changes or when repeated code moves. For each review the command:
//   - leaves a current review as it is;
//   - moves `where` to other lines of the same file that give the same digest;
//   - writes a new digest for any other stale review, and lists it: read its sentence against the code at `where` again
//     before you commit, and fix the sentence, the verdict or `where` when they no longer hold.
// It exits 1, and writes nothing, when a review cites a file or lines that are not there.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {reviewStatus, webTextDigest, citeIndex, citedDigest, parseWhere} from './component-docs-contract.mjs';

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
 * The reviews brought up to date, as a new record, with one line per change. `restamped` lists the reviews whose cited
 * code changed; `broken` the ones whose `where` names no code.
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
      if (status.state === 'moved') {
        moved.push(`${component}: ${entry.where} -> ${status.where}: ${sentence}`);
        entry.where = status.where;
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
  if (moved.length) console.log(`Moved (cited code unchanged, \`where\` updated):\n${moved.map(line => `  ${line}`).join('\n')}`);
  if (restamped.length) console.log(`Stale (cited or nearby code changed): read each sentence against its code again before you commit:\n${restamped.map(line => `  ${line}`).join('\n')}`);
  if (moved.length || restamped.length) fs.writeFileSync(REVIEWED, `${JSON.stringify(next, null, 2)}\n`);
  console.log(`${restamped.length} review(s) re-stamped, ${moved.length} moved, ${Object.values(record.components).reduce((sum, entries) => sum + Object.keys(entries).length, 0) - restamped.length - moved.length} current.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
