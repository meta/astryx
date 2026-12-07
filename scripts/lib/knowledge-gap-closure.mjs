// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Gap lines a change leaves after its tests close the claim.
 * @input A repository root, a base revision, and the knowledge index
 * @output One problem per gap line (a requirement gap or a verification-map
 *   gap) that stays unchanged in a record while the change adds a test case
 *   whose title cites that claim
 * @position Diff check beside scripts/check-knowledge.mjs (`--base`)
 */

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const TEST_FILE = /(?:^|\/)__tests__\/|\.(?:test|spec)\.[cm]?[jt]sx?$/;
const KINDS = 'spec|component|module|architecture|family|design';
const ID = '(?:FR|INV|AR|PR|DR)\\d+[a-z]?';
const ID_LIST = `${ID}(?:\\s*(?:[\\u2013\\u2014-]|,|and)\\s*(?:${ID}|\\d+[a-z]?))*`;
const QUALIFIED = new RegExp(
  `(?<![\\w:])((?:${KINDS}):[A-Za-z0-9][\\w/.-]*?)\\s+(${ID_LIST})`,
  'g',
);
const BARE = new RegExp(`(?<![\\w:/.-])(${ID_LIST})(?![\\w-])`, 'g');
// A test case or suite title: `it(`, `test(`, `describe(`, and their
// `.each`, `.skip` and `.only` forms, opened with a string.
const TEST_TITLE =
  /\b(?:it|test|describe)(?:\.\w+)*(?:\([^)]*\))?\s*\(\s*[`'"]/;

/** The claim ids a written list names: `FR5–FR8`, `FR4, FR6 and INV2`. */
export function expandClaimIds(list) {
  const ids = [];
  let prefix = null;
  let previous = null;
  const tokens = list.split(/\s*(,|and|[\u2013\u2014-])\s*/);
  for (let index = 0; index < tokens.length; index += 2) {
    const token = tokens[index];
    const separator = tokens[index - 1];
    const match = token.match(/^((?:FR|INV|AR|PR|DR)?)(\d+)([a-z]?)$/);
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
 * The claims a test title cites: `<kind>:<Name> <ids>` anywhere, and bare
 * ids, which name claims of `defaultRecord` (the component record of the
 * test's folder) when one exists.
 */
export function claimsInTitle(line, defaultRecord = null) {
  const claims = [];
  const rest = line.replace(QUALIFIED, (_, record, list) => {
    for (const id of expandClaimIds(list)) claims.push({record, id});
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

/**
 * The lines that record `id` as unmet, with their line numbers: a requirement
 * gap (`<id> gap: …`) and a verification-map row whose first cell names `id`
 * and one of whose cells starts with `Gap:` or `Evidence gap:`.
 */
export function gapLinesFor(content, id) {
  const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const requirementGap = new RegExp(
    `(?:^|[\\s|(*])${escaped}(?:\\*\\*)?\\s+gap:`,
  );
  const out = [];
  String(content ?? '')
    .split(/\r?\n/)
    .forEach((text, index) => {
      let isGap = requirementGap.test(text);
      if (!isGap && /^\s*\|/.test(text)) {
        const cells = text
          .split('|')
          .slice(1, -1)
          .map(cell => cell.trim());
        isGap =
          cells.slice(1).some(cell => /^(?:evidence )?gap:/i.test(cell)) &&
          expandClaimIds((cells[0] ?? '').replace(/`/g, '')).includes(id);
      }
      if (isGap) out.push({line: index + 1, text: text.trim()});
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

function componentRecordFor(file, byId) {
  const match = file.match(/^packages\/[^/]+\/src\/([A-Z][\w]*)\//);
  if (!match) return null;
  const id = `component:${match[1]}`;
  return byId.has(id) ? id : null;
}

/**
 * Gap lines this change leaves in place while its new test cases cite the
 * same claim. A gap line the change adds or edits counts as handled.
 * Returns {problems, skipped}.
 */
export function gapLinesLeftByTests(root, baseRevision, index, head = 'HEAD') {
  let changed;
  try {
    changed = git(root, ['diff', '--name-only', baseRevision, head])
      .split('\n')
      .filter(Boolean);
  } catch {
    return {
      problems: [],
      skipped: `Gap-line check skipped: cannot diff ${baseRevision}..${head}.`,
    };
  }
  const cited = new Map();
  for (const file of changed.filter(f => TEST_FILE.test(f))) {
    let diff;
    try {
      diff = git(root, ['diff', '-U0', baseRevision, head, '--', file]);
    } catch {
      continue;
    }
    const defaultRecord = componentRecordFor(file, index.byId);
    for (const line of diff.split('\n')) {
      if (!line.startsWith('+') || line.startsWith('+++')) continue;
      if (!TEST_TITLE.test(line)) continue;
      for (const claim of claimsInTitle(line.slice(1), defaultRecord)) {
        const key = `${claim.record}\u0000${claim.id}`;
        if (!cited.has(key)) cited.set(key, {...claim, file});
      }
    }
  }
  const problems = [];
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
        new Set(text.split(/\r?\n/).map(l => l.trim())),
      );
    }
    for (const gap of gaps) {
      if (!baseText.get(target.path).has(gap.text)) continue;
      problems.push(
        `${target.path}:${gap.line}: a gap line for ${id} stays while this change adds a test case citing ${record} ${id} (${file}). Delete the gap if the tests close it, or edit it to say what stays unmet.`,
      );
    }
  }
  return {problems, skipped: null};
}
