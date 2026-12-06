// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Record hygiene: project status, pull request references, and Decider
 *   lines that name no account, in spec and architecture records.
 * @input A record's Markdown text, or a repository root and its baseline
 * @output Findings per record line; `pnpm check:knowledge` fails on a finding
 *   the baseline does not hold, and on a baseline entry that no longer occurs
 * @position Record-writing check beside scripts/check-knowledge.mjs
 */

import fs from 'node:fs';
import path from 'node:path';

import {
  findStatusPhrases,
  isStatusCheckedPath,
} from './knowledge-status-phrases.mjs';

/** The shrink-only list of findings that existed when the check arrived. */
export const BASELINE_PATH = 'scripts/knowledge-record-hygiene.baseline.json';

// `#1234`, a meta/astryx pull or issue URL, or "PR 1234". A heading anchor
// (`#inv3`) or a six-digit color is not a four- or five-digit number.
const PR_REFERENCE =
  /(?<![\w/&-])#\d{4,5}(?![\w-])|github\.com\/[\w.-]+\/astryx\/(?:pull|issues)\/\d+|\bPR\s#?\d{4,5}\b/i;
const DECIDER_LABEL =
  /^\s*(?:[-*]\s+)?\*\*((?:[A-Z][\w-]*\s)?[Dd]eciders?):?\*\*:?\s*(.*)$/;
const PLACEHOLDER = /^(?:pending|tbd)\b|<[^>]*>/i;
const PROPOSED = /^proposed\b/i;
// An account: a backtick-quoted or @-prefixed login that is not a date.
const ACCOUNT =
  /`@?([A-Za-z0-9][A-Za-z0-9-]{0,38})`|@([A-Za-z0-9][A-Za-z0-9-]{0,38})\b/g;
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

/** Lines that name a pull request or an issue by number. */
export function findPullRequestReferences(content) {
  return bodyLines(content)
    .filter(({text}) => PR_REFERENCE.test(text))
    .map(({line, text}) => ({line, text: text.trim()}));
}

// The first field of a Decider line names the deciding account: one login,
// bare, backtick-quoted or @-prefixed (`cixzhang, 2026-10-22`). Several
// deciders may share the field, joined by "and" or "&".
const LOGIN = /^@?[A-Za-z0-9][A-Za-z0-9-]{0,38}$/;

function namesAccount(value) {
  const first = value.split(/[;,]/)[0].replace(/`/g, '').trim();
  const names = first.split(/\s+(?:and|&)\s+/);
  return (
    names.length > 0 &&
    names.every(name => LOGIN.test(name) && !DATE.test(name.replace(/^@/, '')))
  );
}

/** Decider lines that name no account, such as an agent's ruling. */
export function findUnnamedDeciders(content) {
  const hits = [];
  for (const {line, text} of bodyLines(content)) {
    const decider = text.match(DECIDER_LABEL);
    if (!decider) continue;
    const value = decider[2].trim();
    if (
      PROPOSED.test(value) ||
      PROPOSED.test(decider[1].trim()) ||
      PLACEHOLDER.test(value)
    )
      continue;
    if (!namesAccount(value)) hits.push({line, text: text.trim()});
  }
  return hits;
}

/** Every finding in one record. */
export function findRecordHygiene(content) {
  return [
    ...findStatusPhrases(content).map(hit => ({
      kind: 'status',
      line: hit.line,
      text: hit.text,
      detail: hit.phrase,
    })),
    ...findPullRequestReferences(content).map(hit => ({
      kind: 'pr-reference',
      ...hit,
    })),
    ...findUnnamedDeciders(content).map(hit => ({
      kind: 'unnamed-decider',
      ...hit,
    })),
  ];
}

/**
 * Findings across the checked records, with the baseline applied. A finding
 * matches a baseline entry by path, kind and line text, so a moved line still
 * matches and an edited line counts as new.
 */
export function recordHygieneProblems(root, recordPaths) {
  const baselineFile = path.join(root, BASELINE_PATH);
  const baseline = fs.existsSync(baselineFile)
    ? JSON.parse(fs.readFileSync(baselineFile, 'utf8'))
    : [];
  const key = entry => `${entry.path}\u0000${entry.kind}\u0000${entry.text}`;
  const allowed = new Map();
  for (const entry of baseline)
    allowed.set(key(entry), (allowed.get(key(entry)) ?? 0) + 1);
  const problems = [];
  const findings = [];
  for (const filePath of recordPaths) {
    if (!isStatusCheckedPath(filePath)) continue;
    const content = fs.readFileSync(path.join(root, filePath), 'utf8');
    for (const hit of findRecordHygiene(content))
      findings.push({path: filePath, ...hit});
  }
  const remaining = new Map(allowed);
  for (const finding of findings) {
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
  return {problems, findings};
}
