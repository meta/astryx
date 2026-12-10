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
import {createRequire} from 'node:module';
import path from 'node:path';

import {readDiff} from './review-diff.mjs';

const ts = createRequire(import.meta.url)('typescript');

const TEST_FILE = /(?:^|\/)__tests__\/|\.(?:test|spec)\.[cm]?[jt]sx?$/;
const KINDS = 'spec|component|module|architecture|family|design|theme';
const ID = '(?:(?:FR|INV|AR|PR|DR|ORD|AV|IR)\\d+[a-z]?|DEC-?\\d+[a-z]?)';
const ID_LIST = `${ID}(?:\\s*(?:(?:,\\s*and|,|and)\\s*${ID}|[\\u2013\\u2014-]\\s*(?:${ID}|\\d+[a-z]?)))*`;
const QUALIFIED = new RegExp(
  `(?<![\\w:])((?:${KINDS}):[A-Za-z0-9][\\w/.-]*?)\\s+(${ID_LIST})`,
  'g',
);
// A system spec cited without its `spec:` prefix: `AST-085 FR2`.
const SPEC_SHORT = new RegExp(`(?<![\\w:-])(AST-\\d+)\\s+(${ID_LIST})`, 'g');
const BARE = new RegExp(`(?<![\\w:/.-])(${ID_LIST})(?![\\w-])`, 'g');
const ID_LIST_GLOBAL = new RegExp(ID_LIST, 'g');
// Test calls, read from the TypeScript syntax tree so comments, strings and
// method calls such as `pattern.test(` are never titles. A test call is a
// call rooted at the identifier `it`, `test` or `describe`, through modifiers
// (`.skip`, `.only`, `test.describe`, `.serial`), a table (`.each`, `.for`,
// as a call or a tagged template) and a condition (`.skipIf(…)`,
// `.runIf(…)`); its title is its first argument when that is a string.
const TEST_ROOTS = new Set(['it', 'test', 'describe']);
// `.todo`, `.fails` and `.fixme` mark a placeholder or an expected failure,
// which is no evidence, so those calls are not read.
const TEST_MEMBERS = new Set([
  'skip',
  'only',
  'concurrent',
  'sequential',
  'slow',
  'serial',
  'parallel',
  'describe',
  'each',
  'for',
  'skipIf',
  'runIf',
]);

function isTestCallee(node) {
  for (;;) {
    if (ts.isIdentifier(node)) return TEST_ROOTS.has(node.text);
    if (ts.isPropertyAccessExpression(node)) {
      if (!TEST_MEMBERS.has(node.name.text)) return false;
      node = node.expression;
    } else if (ts.isCallExpression(node)) {
      node = node.expression;
    } else if (ts.isTaggedTemplateExpression(node)) {
      node = node.tag;
    } else {
      return false;
    }
  }
}

function titleText(node) {
  if (ts.isStringLiteralLike(node)) return node.text;
  if (ts.isTemplateExpression(node)) {
    return [
      node.head.text,
      ...node.templateSpans.map(s => s.literal.text),
    ].join(' ');
  }
  return null;
}

/** The test titles in `source`, each with its 1-based line. */
export function testTitleNodes(source, fileName = 'test.tsx') {
  // TypeScript picks the script kind from the file name, so a `.ts` file's
  // generic arrow (`<T>(value: T) => value`) is not read as JSX.
  const file = ts.createSourceFile(
    fileName,
    source,
    ts.ScriptTarget.Latest,
    true,
  );
  const titles = [];
  const visit = node => {
    if (
      ts.isCallExpression(node) &&
      node.arguments.length > 0 &&
      isTestCallee(node.expression)
    ) {
      const title = titleText(node.arguments[0]);
      if (title != null) {
        const {line} = file.getLineAndCharacterOfPosition(
          node.arguments[0].getStart(file),
        );
        titles.push({title, line: line + 1});
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return titles;
}

/** The test title strings in `source`. */
export function testTitles(source, fileName) {
  return testTitleNodes(source, fileName).map(node => node.title);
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
    // A bare number is a range end (`FR1-3`), never a count (`FR1, 6 sizes`).
    if (!match[1] && !(separator && /[\u2013\u2014-]/.test(separator)))
      continue;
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

/** True when a first cell names claim ids only, with no part label. */
function onlyIds(cell) {
  return /^[\s,]*(?:and[\s,]*)*$/.test(
    cell.replace(/`/g, '').replace(ID_LIST_GLOBAL, ' '),
  );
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
 * and one of whose other cells records a gap. A row is `strict` only when its
 * first cell names claim ids with no part label, its verification cell (the
 * second) starts with the gap, and no other row of the claim names evidence:
 * then the row says the claim has no evidence, which a test that cites it
 * changes. A gap that starts a later sentence often names one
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
  const rows = [];
  const lines = String(content ?? '').split(/\r?\n/);
  // The header of the table each row sits in: the row above its `| --- |` line.
  let header = [];
  lines.forEach((text, index) => {
    const line = index + 1;
    if (
      /^\s*\|/.test(text) &&
      /^\s*\|[\s:|-]+\|\s*$/.test(lines[index + 1] ?? '')
    ) {
      header = text
        .split('|')
        .slice(1, -1)
        .map(cell => cell.trim());
    } else if (!/^\s*\|/.test(text)) {
      header = [];
    }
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
    rows.push({
      line,
      text: text.trim(),
      cells,
      isVerification: /verif|evidence/i.test(header[1] ?? ''),
    });
  });
  // A verification-map row of the claim (its table's second column reads
  // Verification or Evidence) that names evidence: then a gap row of the same
  // claim is about one part of it.
  const evidenceElsewhere = rows.some(
    ({cells, isVerification}) =>
      isVerification &&
      !CELL_START_GAP.test(cells[1] ?? '') &&
      !/^(?:—|-|)$/.test(cells[1] ?? ''),
  );
  for (const {line, text, cells} of rows) {
    const rest = cells.slice(1);
    const startsWithGap = CELL_START_GAP.test(rest[0] ?? '');
    if (
      !startsWithGap &&
      !rest.some(cell => CELL_START_GAP.test(cell) || SENTENCE_GAP.test(cell))
    ) {
      continue;
    }
    const strict =
      startsWithGap && onlyIds(cells[0] ?? '') && !evidenceElsewhere;
    out.push({line, text, strict});
  }
  return out.sort((a, b) => a.line - b.line);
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
  const stem = path.basename(file).split('.')[0];
  const id = `component:${stem}`;
  return byId.has(id) ? id : null;
}

// Table padding that Prettier changes when another row widens is not an edit.
const collapseSpace = text => text.trim().replace(/\s+/g, ' ');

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
  const read = (revision, file) => {
    try {
      return revision === 'HEAD'
        ? fs.readFileSync(path.join(root, file), 'utf8')
        : git(root, ['show', `${revision}:${file}`]);
    } catch {
      return null;
    }
  };
  // A claim counts when the change raises the number of test titles that cite
  // it across the test files it touches, and one of its added titles cites
  // it. A reworded, reflowed or moved title, or a test replaced by another
  // for the same claim, leaves the number as it was.
  const baseCount = new Map();
  const headCount = new Map();
  const addedCite = new Map();
  const {files, oldPathByFile, deletedFiles, everyAddedLine} = readDiff(diff);
  for (const changed of files) {
    const oldPath = oldPathByFile[changed] ?? null;
    const newPath = deletedFiles.includes(changed) ? null : changed;
    const added = new Set(
      everyAddedLine.filter(row => row.file === changed).map(row => row.line),
    );
    const sides = [
      [oldPath, baseRevision, baseCount, null],
      [newPath, head, headCount, added],
    ];
    for (const [file, revision, counts, addedLines] of sides) {
      if (!file || !TEST_FILE.test(file)) continue;
      const source = read(revision, file);
      if (source == null) continue;
      const defaultRecord = componentRecordFor(file, index.byId);
      for (const {title, line} of testTitleNodes(source, file)) {
        for (const claim of claimsInTitle(title, defaultRecord)) {
          const key = `${claim.record}\u0000${claim.id}`;
          counts.set(key, (counts.get(key) ?? 0) + 1);
          if (addedLines?.has(line) && !addedCite.has(key)) {
            addedCite.set(key, {...claim, file});
          }
        }
      }
    }
  }
  const cited = new Map(
    [...addedCite].filter(
      ([key]) => (headCount.get(key) ?? 0) > (baseCount.get(key) ?? 0),
    ),
  );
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
