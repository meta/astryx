// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Gap lines a change leaves after its tests close the claim.
 * @input A repository root, a base revision, and the knowledge index
 * @output One problem per verification cell that starts with a gap and
 *   stays unchanged in a record while the change adds a test case whose title
 *   cites that claim, and a warning for a requirement gap or a gap that starts
 *   a later sentence of a cell
 * @position Diff check beside scripts/check-knowledge.mjs (`--base`)
 */

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import {readDiff} from './review-diff.mjs';

const TEST_FILE = /(?:^|\/)__tests__\/|\.(?:test|spec)\.[cm]?[jt]sx?$/;
const KINDS = 'spec|component|module|architecture|family|design|theme';
const ID = '(?:(?:FR|INV|AR|PR|DR|ORD|AV|IR)\\d+[a-z]?|DEC-?\\d+[a-z]?)';
const ID_LIST = `${ID}(?:\\s*(?:[\\u2013\\u2014-]|,\\s*and|,|and)\\s*(?:${ID}|\\d+[a-z]?))*`;
const QUALIFIED = new RegExp(
  `(?<![\\w:])((?:${KINDS}):[A-Za-z0-9][\\w/.-]*?)\\s+(${ID_LIST})`,
  'g',
);
// A system spec cited without its `spec:` prefix: `AST-085 FR2`.
const SPEC_SHORT = new RegExp(`(?<![\\w:-])(AST-\\d+)\\s+(${ID_LIST})`, 'g');
const BARE = new RegExp(`(?<![\\w:/.-])(${ID_LIST})(?![\\w-])`, 'g');
const ID_LIST_GLOBAL = new RegExp(ID_LIST, 'g');
// The start of a test case or suite call: `it(`, `test(`, `describe(` and
// their `.skip`/`.only`/`.todo`/`.concurrent`/`.fails` forms, not a method
// such as `pattern.test(`. An `.each` table after it is skipped by bracket
// depth, so a table of any length is read; the title is the call's first
// string, also when Prettier moves it to the next line.
const TEST_CALL =
  /(?<![\w.$])(?:it|test|describe)(?:\.(?:skip|only|todo|concurrent|fails))*/g;

/** The title strings of the test calls in `source`. */
export function testTitles(source) {
  const titles = [];
  for (const call of source.matchAll(TEST_CALL)) {
    let index = call.index + call[0].length;
    if (source.startsWith('.each', index)) {
      index += '.each'.length;
      while (/\s/.test(source[index] ?? '')) index++;
      if (source[index] === '`') {
        const end = source.indexOf('`', index + 1);
        if (end === -1) continue;
        index = end + 1;
      } else if (source[index] === '(') {
        let depth = 0;
        let quote = null;
        for (; index < source.length; index++) {
          const char = source[index];
          if (quote) {
            if (char === '\\') index++;
            else if (char === quote) quote = null;
          } else if (char === '"' || char === "'" || char === '`') {
            quote = char;
          } else if (char === '(' || char === '[' || char === '{') {
            depth++;
          } else if (char === ')' || char === ']' || char === '}') {
            depth--;
            if (depth === 0) {
              index++;
              break;
            }
          }
        }
      } else {
        continue;
      }
    }
    const open = /^\s*\(\s*([`'"])((?:\\.|(?!\1)[^\\])*)\1/.exec(
      source.slice(index, index + 2000),
    );
    if (open) titles.push(open[2]);
  }
  return titles;
}

/** The claim ids a written list names: `FR5–FR8`, `FR4, FR6 and INV2`. */
export function expandClaimIds(list) {
  const ids = [];
  let prefix = null;
  let previous = null;
  // A decision id is written `DEC-5`; read it as one token, `DEC5`.
  const tokens = list
    .replace(/\bDEC-(?=\d)/g, 'DEC')
    .split(/\s*(,\s*and|,|and|[\u2013\u2014-])\s*/);
  for (let index = 0; index < tokens.length; index += 2) {
    const token = tokens[index];
    const separator = tokens[index - 1];
    const match = token.match(
      /^((?:FR|INV|AR|PR|DR|ORD|AV|IR|DEC)?)(\d+)([a-z]?)$/,
    );
    if (!match) continue;
    const kind = match[1] || prefix;
    if (!kind) continue;
    const number = Number(match[2]);
    if (
      separator &&
      /[\u2013\u2014-]/.test(separator) &&
      previous &&
      previous.kind === kind &&
      !match[3] &&
      number > previous.number &&
      number - previous.number <= 50
    ) {
      for (let n = previous.number + 1; n < number; n++)
        ids.push(`${kind}${n}`);
    }
    ids.push(`${kind}${number}${match[3]}`);
    prefix = kind;
    previous = {kind, number};
  }
  return ids;
}

/**
 * The claims a test title cites: `<kind>:<Name> <ids>` and `AST-<n> <ids>`
 * anywhere, and bare ids, which name claims of `defaultRecord` (the component
 * record of the test's folder) when one exists.
 */
export function claimsInTitle(line, defaultRecord = null) {
  const claims = [];
  const rest = line
    .replace(QUALIFIED, (_, record, list) => {
      for (const id of expandClaimIds(list)) claims.push({record, id});
      return ' ';
    })
    .replace(SPEC_SHORT, (_, spec, list) => {
      for (const id of expandClaimIds(list)) {
        claims.push({record: `spec:${spec}`, id});
      }
      return ' ';
    });
  if (defaultRecord) {
    for (const match of rest.matchAll(BARE)) {
      for (const id of expandClaimIds(match[1])) {
        claims.push({record: defaultRecord, id});
      }
    }
  }
  return claims;
}

/** Every claim id a verification row's first cell names, labels aside. */
function idsInCell(cell) {
  return [...cell.replace(/`/g, '').matchAll(ID_LIST_GLOBAL)].flatMap(match =>
    expandClaimIds(match[0]),
  );
}

// A gap a verification cell records: `Gap:` or `Evidence gap:` that starts
// the cell, or that starts a later sentence in it.
const CELL_START_GAP = /^(?:evidence )?gap:/i;
const SENTENCE_GAP = /[.;:]\s+(?:evidence )?gap:/i;

/**
 * The lines that record `id` as unmet, with their line numbers: a requirement
 * gap (`<id> gap: …`) and a verification-map row whose first cell names `id`
 * and one of whose other cells records a gap. Only a cell that starts with
 * the gap is `strict`: there the claim has no evidence at all, which a test
 * that cites it changes. A gap that starts a later sentence often names one
 * part of the evidence, and a requirement gap names behavior the system lacks,
 * which a test of another part of the same claim does not change; neither is
 * strict.
 */
export function gapLinesFor(content, id) {
  const escaped = id
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/^DEC(?=\d)/, 'DEC-?');
  const requirementGap = new RegExp(
    `(?:^|[\\s|(*])${escaped}(?:\\*\\*)?\\s+gap:`,
  );
  const out = [];
  String(content ?? '')
    .split(/\r?\n/)
    .forEach((text, index) => {
      const line = index + 1;
      if (requirementGap.test(text)) {
        out.push({line, text: text.trim(), strict: false});
        return;
      }
      if (!/^\s*\|/.test(text)) return;
      const cells = text
        .split('|')
        .slice(1, -1)
        .map(cell => cell.trim());
      if (!idsInCell(cells[0] ?? '').includes(id)) return;
      const rest = cells.slice(1);
      if (rest.some(cell => CELL_START_GAP.test(cell))) {
        out.push({line, text: text.trim(), strict: true});
      } else if (rest.some(cell => SENTENCE_GAP.test(cell))) {
        out.push({line, text: text.trim(), strict: false});
      }
    });
  return out;
}

function git(root, args) {
  return execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
    maxBuffer: 256 * 1024 * 1024,
  });
}

// The record a test file's bare ids name: the component record whose name is
// the file's stem (`SegmentedControl.test.tsx`, `Button.a11y.test.tsx`). A
// file whose stem names no record, such as `ToggleButtonGroupTracking.test.tsx`
// in the ToggleButton folder, names none, because a folder can hold the tests
// of several records.
function componentRecordFor(file, byId) {
  if (!/^packages\/[^/]+\/src\//.test(file)) return null;
  const stem = path.basename(file).split('.')[0];
  const id = `component:${stem}`;
  return byId.has(id) ? id : null;
}

// Table padding that Prettier changes when another row widens is not an edit.
const collapseSpace = text => text.trim().replace(/\s+/g, ' ');

/** The lines a unified diff removes, by the file's old path. */
function removedLinesByFile(diff) {
  const out = {};
  let file = null;
  let inHunk = false;
  for (const line of diff.split('\n')) {
    if (line.startsWith('diff --git ')) {
      file = null;
      inHunk = false;
      continue;
    }
    if (line.startsWith('@@')) {
      inHunk = file != null;
      continue;
    }
    if (!inHunk) {
      if (line.startsWith('--- a/')) file = line.slice(6);
      continue;
    }
    if (line.startsWith('-')) (out[file] ??= []).push(line.slice(1));
  }
  return out;
}

/**
 * Gap lines this change leaves in place while its new test cases cite the
 * same claim. A gap line the change adds or edits counts as handled.
 * A verification cell that starts with a gap fails; a requirement gap and a
 * gap that starts a later sentence of a cell are warnings. Returns {problems, warnings, skipped}.
 */
export function gapLinesLeftByTests(root, baseRevision, index, head = 'HEAD') {
  let diff;
  try {
    diff = git(root, [
      'diff',
      '--no-color',
      '--no-ext-diff',
      '-M',
      '--src-prefix=a/',
      '--dst-prefix=b/',
      baseRevision,
      head,
    ]);
  } catch {
    return {
      problems: [],
      warnings: [],
      skipped: `Gap-line check skipped: cannot diff ${baseRevision}..${head}.`,
    };
  }
  const {addedByFile} = readDiff(diff);
  // Claims a removed title line already cited: a reworded, reflowed or moved
  // title adds no test case, so its claims do not count.
  const removedByFile = removedLinesByFile(diff);
  const alreadyCited = new Set();
  for (const [file, removed] of Object.entries(removedByFile)) {
    if (!TEST_FILE.test(file) || !removed.length) continue;
    const defaultRecord = componentRecordFor(file, index.byId);
    for (const title of testTitles(removed.join('\n'))) {
      for (const claim of claimsInTitle(title, defaultRecord)) {
        alreadyCited.add(`${claim.record}\u0000${claim.id}`);
      }
    }
  }
  const cited = new Map();
  for (const [file, added] of Object.entries(addedByFile)) {
    if (!TEST_FILE.test(file) || !added.length) continue;
    const defaultRecord = componentRecordFor(file, index.byId);
    for (const title of testTitles(added.join('\n'))) {
      for (const claim of claimsInTitle(title, defaultRecord)) {
        const key = `${claim.record}\u0000${claim.id}`;
        if (alreadyCited.has(key)) continue;
        if (!cited.has(key)) cited.set(key, {...claim, file});
      }
    }
  }
  const problems = [];
  const warnings = [];
  const baseText = new Map();
  for (const {record, id, file} of cited.values()) {
    const target = index.byId.get(record);
    if (!target) continue;
    let headContent = '';
    try {
      headContent =
        head === 'HEAD'
          ? fs.readFileSync(path.join(root, target.path), 'utf8')
          : git(root, ['show', `${head}:${target.path}`]);
    } catch {
      continue;
    }
    const gaps = gapLinesFor(headContent, id);
    if (!gaps.length) continue;
    if (!baseText.has(target.path)) {
      let text = '';
      try {
        text = git(root, ['show', `${baseRevision}:${target.path}`]);
      } catch {
        text = '';
      }
      baseText.set(
        target.path,
        new Set(text.split(/\r?\n/).map(collapseSpace)),
      );
    }
    for (const gap of gaps) {
      if (!baseText.get(target.path).has(collapseSpace(gap.text))) continue;
      const where = `${target.path}:${gap.line}`;
      const shown = id.replace(/^DEC(?=\d)/, 'DEC-');
      if (gap.strict) {
        problems.push(
          `${where}: a gap line for ${shown} stays while this change adds a test case citing ${record} ${shown} (${file}). Delete the gap if the tests close it, or edit it to say what stays unmet.`,
        );
      } else {
        warnings.push(
          `${where}: the gap for ${shown} may be closed by a new test citing ${record} ${shown} (${file}); delete or edit it if so.`,
        );
      }
    }
  }
  return {problems, warnings, skipped: null};
}
