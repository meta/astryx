// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Record hygiene: project status, pull request references, and Decider
 *   lines that name no account, in every knowledge record.
 * @input A record's Markdown text, or a repository root, its records and its
 *   baseline (and the base revision's baseline in a pull request)
 * @output Findings per record line; `pnpm check:knowledge` fails on a finding
 *   the baseline does not hold, on a baseline entry that no longer occurs,
 *   and on a baseline entry the base revision's baseline lacks, and warns on
 *   a status phrase that can also describe behavior
 * @position Record-writing check beside scripts/check-knowledge.mjs
 */

import fs from 'node:fs';
import path from 'node:path';

import {
  FAILING_STATUS_PHRASES,
  findStatusPhrases,
  isStatusCheckedPath,
  recordBodyLines,
} from './knowledge-status-phrases.mjs';

/** The shrink-only list of findings that existed when the check arrived. */
export const BASELINE_PATH = 'scripts/knowledge-record-hygiene.baseline.json';

// Pull request and issue references, in the spec-writing guide's forms only:
// a GitHub-shaped pull or issue URL or path (`github.com/o/r/pull/1`,
// `o/r/pull/1`), `owner/astryx#12`, `astryx#12`, "pull request", "PR" or a
// plural and a number of up to six digits after spaces, `#`, `:`, `(` or a
// dash (a run-on "PR1" is a rubric id unless it has three to six digits),
// "issue" or "issues" with `#` or a number of three to six digits ("issues 2
// requests" is a verb), the keyword and its number on one line, and a bare
// `#1234` or `#12345` that does not start with 0 (a color such as `#0008` or
// `#333` is not one, nor is a heading anchor such as `#inv3`), outside a code
// span. An underscore is a boundary, not a letter, so an italic written as
// `_…_` is read like any other text.
const PR_PATH =
  /(?<![\w.-])(?:https?:\/\/)?(?:www\.)?(?:github\.com\/)?[\w.-]+\/[\w.-]+\/(?:pull|issues)\/\d+/i;
const PR_NAMED =
  /(?<![A-Za-z0-9-])(?:[\w.-]+\/)?astryx#\d+(?![A-Za-z0-9])|(?<![A-Za-z0-9])(?:pull requests?|PRs?)(?:[\s#:(\-\u2013\u2014]+\d{1,6}|\d{3,6})(?![A-Za-z0-9])|(?<![A-Za-z0-9])issues?(?:[\s:(\-\u2013\u2014]*#\s*\d{1,6}|[\s:(\-\u2013\u2014]+\d{3,6}|\d{3,6})(?![A-Za-z0-9])/i;
const PR_BARE = /(?<![A-Za-z0-9/&#-])#[1-9]\d{3,4}(?![A-Za-z0-9-])/;

// A Decider label, in any letter case: Markdown bold whose words are letters,
// digits or hyphens, with "decider" as its last word and the colon right after
// it (`**Decider:**`, `**Co-decider:**`, `**Second amendment decider:**`),
// anywhere on a line or in a table cell that also holds the value, outside a
// code span; or a plain `Decider:` that starts a line or list item. Prose that
// says "The decider: …" is not a label. The value runs to the end of the line
// or of its table cell; the check reads one line at a time.
const DECIDER_BOLD =
  /\*\*(?:[\w-]+\s)*?(?:\w+-)?deciders?(?::\*\*|\*\*:)([^|]*)/i;
const DECIDER_PLAIN = /^\s*(?:[-*+]\s+|\d+[.)]\s+)?Deciders?:([^|]*)/i;
const PROPOSED = /^proposed\b/i;
const PLACEHOLDER = /^(?:pending|tbd)\b/i;
// A value made only of template placeholders, such as `<login>`, `<date>`.
const isTemplateValue = value =>
  /<[^>]*>/.test(value) &&
  value.replace(/`?<[^>]*>`?/g, '').replace(/[\s,;.]/g, '') === '';
const DATE = /^\d{4}(?:-\d{2}){0,2}$/;
// A record or claim id such as `DEC-18`, `AST-030`, `INV3`, `FR12` or `R7`.
const RECORD_ID = /^[A-Z]+-?\d+[a-z]?$/;

function bodyLines(content) {
  return recordBodyLines(content).filter(
    ({fenceMark, fenced}) => !fenceMark && !fenced,
  );
}

const withoutCodeSpans = text => text.replace(/(`+)[^`]*?\1/g, ' ');

/** Lines that name a pull request or an issue by number. */
export function findPullRequestReferences(content) {
  return bodyLines(content)
    .filter(
      ({text}) =>
        PR_PATH.test(text) ||
        PR_NAMED.test(text) ||
        PR_BARE.test(withoutCodeSpans(text)),
    )
    .map(({line, text}) => ({line, text: text.trim()}));
}

/**
 * Whether a Decider value names an account: a backtick-quoted or
 * `@`-prefixed login (not a date or a record id such as `DEC-18`), or a login one of the repository's owner files names,
 * anywhere in the value (so a role with a comma, a name with its login in
 * parentheses, and "`login` on <date>" all name one). A date is not a login.
 */
function namesAccount(value, knownAccounts) {
  const marked = [
    ...value.matchAll(
      /`@?([A-Za-z0-9][A-Za-z0-9-]{0,38})`|(?<![\w@])@([A-Za-z0-9][A-Za-z0-9-]{0,38})/g,
    ),
  ].map(match => match[1] ?? match[2]);
  if (marked.some(word => !DATE.test(word) && !RECORD_ID.test(word))) {
    return true;
  }
  return [...value.matchAll(/[A-Za-z0-9][A-Za-z0-9-]{0,38}/g)].some(match =>
    knownAccounts.has(match[0].toLowerCase()),
  );
}

function deciderValue(text) {
  // A label quoted in a code span is text about labels, not a label: find the
  // label with code spans blanked to the same length, then read the value from
  // the line as written.
  const blanked = text.replace(/(`+)[^`]*?\1/g, span =>
    ' '.repeat(span.length),
  );
  const match = blanked.match(DECIDER_BOLD) ?? blanked.match(DECIDER_PLAIN);
  if (!match) return null;
  const valueStart = match.index + match[0].length - match[1].length;
  return text.slice(valueStart).split('|')[0].trim();
}

/** Decider lines that name no account, such as an agent's ruling. */
export function findUnnamedDeciders(content, knownAccounts = new Set()) {
  const hits = [];
  for (const {line, text} of bodyLines(content)) {
    const value = deciderValue(text);
    if (value == null || value === '') continue;
    if (
      PROPOSED.test(value) ||
      PLACEHOLDER.test(value) ||
      isTemplateValue(value)
    ) {
      continue;
    }
    if (!namesAccount(value, knownAccounts)) {
      hits.push({line, text: text.trim()});
    }
  }
  return hits;
}

/**
 * Every finding in one record. A status phrase from FAILING_STATUS_PHRASES
 * fails; the other status phrases are warnings (`warning: true`). Status is
 * not read on a Decider line, which the Decider rule judges.
 */
export function findRecordHygiene(content, knownAccounts = new Set()) {
  const lines = String(content ?? '').split(/\r?\n/);
  const failing = new Set(FAILING_STATUS_PHRASES);
  return [
    ...findStatusPhrases(content)
      .filter(hit => deciderValue(lines[hit.line - 1] ?? '') == null)
      .map(hit => ({
        kind: 'status',
        line: hit.line,
        text: hit.text,
        detail: hit.phrase,
        warning: !failing.has(hit.phrase),
      })),
    ...findPullRequestReferences(content).map(hit => ({
      kind: 'pr-reference',
      ...hit,
    })),
    ...findUnnamedDeciders(content, knownAccounts).map(hit => ({
      kind: 'unnamed-decider',
      ...hit,
    })),
  ];
}

/** The logins the repository's owner files name. */
export function knownAccountsIn(root) {
  const accounts = new Set();
  for (const file of [
    '.github/CODEOWNERS',
    '.github/ENGOWNERS',
    '.github/DESIGNOWNERS',
  ]) {
    const full = path.join(root, file);
    if (!fs.existsSync(full)) continue;
    for (const line of fs.readFileSync(full, 'utf8').split(/\r?\n/)) {
      if (/^\s*#/.test(line)) continue;
      for (const match of line.matchAll(/@([\w-]+)/g)) {
        accounts.add(match[1].toLowerCase());
      }
    }
  }
  return accounts;
}

const key = entry => `${entry.path}\u0000${entry.kind}\u0000${entry.text}`;

function countByKey(entries) {
  const counts = new Map();
  for (const entry of entries) {
    counts.set(key(entry), (counts.get(key(entry)) ?? 0) + 1);
  }
  return counts;
}

/**
 * Findings across the records, with the baseline applied. A finding matches a
 * baseline entry by path, kind and line text, so a moved line still matches
 * and an edited line counts as new. With the base revision's baseline, an
 * entry it lacks fails, so the baseline only shrinks.
 */
export function recordHygieneProblems(root, recordPaths, baseBaseline = null) {
  const baselineFile = path.join(root, BASELINE_PATH);
  const baseline = fs.existsSync(baselineFile)
    ? JSON.parse(fs.readFileSync(baselineFile, 'utf8'))
    : [];
  const knownAccounts = knownAccountsIn(root);
  const findings = [];
  for (const filePath of recordPaths) {
    if (!isStatusCheckedPath(filePath)) continue;
    const content = fs.readFileSync(path.join(root, filePath), 'utf8');
    for (const hit of findRecordHygiene(content, knownAccounts)) {
      findings.push({path: filePath, ...hit});
    }
  }
  const problems = [];
  const warnings = findings.filter(finding => finding.warning);
  const remaining = countByKey(baseline);
  for (const finding of findings.filter(finding => !finding.warning)) {
    const k = key(finding);
    if ((remaining.get(k) ?? 0) > 0) {
      remaining.set(k, remaining.get(k) - 1);
      continue;
    }
    const why = {
      status: `states project status ("${finding.detail}"); describe the system as it is`,
      'pr-reference':
        'names a pull request or issue; a record states the system, and history stays in the pull request',
      'unnamed-decider':
        'has a Decider line that names no account; name the owner whose decision it records',
    }[finding.kind];
    problems.push(`${finding.path}:${finding.line}: ${why} (record hygiene).`);
  }
  for (const [k, count] of remaining) {
    if (count <= 0) continue;
    const [filePath, kind, text] = k.split('\u0000');
    problems.push(
      `${BASELINE_PATH}: the ${kind} entry for ${filePath} ("${text.slice(0, 80)}") no longer occurs; delete it from the baseline (it only shrinks).`,
    );
  }
  if (baseBaseline) {
    const allowed = countByKey(baseBaseline);
    for (const [k, count] of countByKey(baseline)) {
      const extra = count - (allowed.get(k) ?? 0);
      if (extra <= 0) continue;
      const [filePath, kind, text] = k.split('\u0000');
      problems.push(
        `${BASELINE_PATH}: the ${kind} entry for ${filePath} ("${text.slice(0, 80)}") is new against the base revision; fix the record line instead (the baseline only shrinks).`,
      );
    }
  }
  return {problems, findings, warnings};
}
