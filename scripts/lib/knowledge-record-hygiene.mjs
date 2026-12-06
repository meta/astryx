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
} from './knowledge-status-phrases.mjs';

/** The shrink-only list of findings that existed when the check arrived. */
export const BASELINE_PATH = 'scripts/knowledge-record-hygiene.baseline.json';

// A pull or issue URL of any repository, `owner/astryx#1234`, `astryx#1234`,
// "PR 1234" or "PR#1234", or a bare `#1234` outside a code span. A heading
// anchor (`#inv3`) or a six-digit color is not a four- or five-digit number.
const PR_URL = /github\.com\/[\w.-]+\/[\w.-]+\/(?:pull|issues)\/\d+/i;
const PR_NAMED = /(?<![\w-])(?:[\w.-]+\/)?astryx#\d+\b|\bPR\s?#?\d{3,6}\b/i;
const PR_BARE = /(?<![\w/&#-])#\d{4,5}(?![\w-])/;

// A Decider label, bold or plain, at the start of a list item or after a
// Reference on the same line.
const DECIDER_LABEL =
  /(?:^\s*(?:[-*]\s+)?|\*\*Reference:\*\*[^*]*?)\*{0,2}(?:[A-Z][\w-]*\s)?[Dd]eciders?(?::\*\*|\*\*:|:)\s*(.*)$/;
const PROPOSED = /^proposed\b/i;
const PLACEHOLDER = /^(?:pending|tbd)\b|<[^>]*>/i;
const LOGIN = /^@?[A-Za-z0-9][A-Za-z0-9-]{0,38}$/;
const DATE = /^\d{4}(?:-\d{2}){0,2}$/;

function bodyLines(content) {
  const lines = String(content ?? '').split(/\r?\n/);
  let start = 0;
  if (lines[0] === '---') {
    const end = lines.indexOf('---', 1);
    if (end > 0) start = end + 1;
  }
  const out = [];
  let fence = null;
  for (let i = start; i < lines.length; i++) {
    const mark = lines[i].match(/^\s*(`{3,}|~{3,})/);
    if (mark) {
      if (!fence) fence = mark[1][0];
      else if (mark[1][0] === fence) fence = null;
      continue;
    }
    if (!fence) out.push({line: i + 1, text: lines[i]});
  }
  return out;
}

const withoutCodeSpans = text => text.replace(/(`+)[^`]*?\1/g, ' ');

/** Lines that name a pull request or an issue by number. */
export function findPullRequestReferences(content) {
  return bodyLines(content)
    .filter(
      ({text}) =>
        PR_URL.test(text) ||
        PR_NAMED.test(text) ||
        PR_BARE.test(withoutCodeSpans(text)),
    )
    .map(({line, text}) => ({line, text: text.trim()}));
}

/**
 * Whether the first field of a Decider line names accounts only: logins that
 * are backtick-quoted, `@`-prefixed, or listed in the repository's owner
 * files (CODEOWNERS, ENGOWNERS, DESIGNOWNERS), joined by "and" or "&", each with an optional parenthetical role.
 */
function namesAccounts(value, knownAccounts) {
  const first = value.split(/[;,]/)[0].trim();
  const names = first.split(/\s+(?:and|&)\s+/);
  return names.every(raw => {
    const name = raw.replace(/\s*\([^)]*\)\s*$/, '').trim();
    const marked = /^`[^`]+`$/.test(name) || name.startsWith('@');
    const login = name.replace(/`/g, '').replace(/^@/, '');
    if (!LOGIN.test(login) || DATE.test(login)) return false;
    return marked || knownAccounts.has(login.toLowerCase());
  });
}

function deciderValue(text) {
  const match = text.match(DECIDER_LABEL);
  return match ? match[1].trim() : null;
}

/** Decider lines that name no account, such as an agent's ruling. */
export function findUnnamedDeciders(content, knownAccounts = new Set()) {
  const hits = [];
  for (const {line, text} of bodyLines(content)) {
    const value = deciderValue(text);
    if (value == null || value === '') continue;
    if (PROPOSED.test(value) || PLACEHOLDER.test(value)) continue;
    if (!namesAccounts(value, knownAccounts)) {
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
    for (const match of fs.readFileSync(full, 'utf8').matchAll(/@([\w-]+)/g)) {
      accounts.add(match[1].toLowerCase());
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
