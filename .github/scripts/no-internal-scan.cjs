// Copyright (c) Meta Platforms, Inc. and affiliates.

'use strict';
/* global Buffer, module */

/**
 * @file no-internal-scan.cjs
 * @input A pull request's title, body and changed files (their patches, or
 *   their text at the head when GitHub gives no patch), and the pattern list
 *   from the NO_INTERNAL_PATTERNS secret
 * @output Findings that name where an internal reference is, never what it is
 * @position Loaded by no-internal.yml from the base branch's own commit, with
 *   no checkout; nothing from the pull request runs
 *
 * The pattern list has one rule per line: `PATTERNS<TAB><regex>` matches
 * ignoring case, `CASE_PATTERNS<TAB><regex>` matches case. A list with no such
 * rule fails the check, so an unset secret never passes a pull request.
 * `BODY_PATTERNS<TAB><regex>` (case-sensitive) applies to the title and body
 * only, and `BODY_PROSE_PATTERNS<TAB><regex>` to their prose only: not fenced
 * or inline code, a URL or a src/href attribute. A CSS hex color (`#D4485150`)
 * is blanked before the scan, so it never reads as an id. The title and body
 * are scanned whole; a file only on the lines it adds.
 */

const HEX_COLOR = /#[0-9A-Fa-f]{3,8}(?![0-9A-Za-z_])/g;

/**
 * The rules of a pattern list, in order: an array of every-text rules, with
 * `body` (title and body only) and `prose` (their prose only) arrays on it.
 * Rule numbers count every line of the list. Throws when it has no
 * every-text rule.
 */
function parsePatterns(text) {
  const rules = [];
  rules.body = [];
  rules.prose = [];
  let number = 0;
  for (const line of String(text ?? '').split(/\r?\n/)) {
    const match = line.match(
      /^(PATTERNS|CASE_PATTERNS|BODY_PATTERNS|BODY_PROSE_PATTERNS)\t(.+)$/,
    );
    if (!match) continue;
    number += 1;
    let re;
    try {
      re = new RegExp(match[2], match[1] === 'PATTERNS' ? 'i' : '');
    } catch {
      throw new Error(
        `pattern ${number} of the pattern list is not a valid regular expression`,
      );
    }
    re.number = number;
    if (match[1] === 'BODY_PATTERNS') rules.body.push(re);
    else if (match[1] === 'BODY_PROSE_PATTERNS') rules.prose.push(re);
    else rules.push(re);
  }
  if (rules.length === 0) {
    throw new Error(
      'the pattern list is empty: set the NO_INTERNAL_PATTERNS secret',
    );
  }
  return rules;
}

/**
 * Text with its fenced and inline code, URLs and src/href attributes blanked,
 * line for line, so a prose rule never reads a fixture or a link.
 */
function proseOf(text) {
  let fenced = false;
  return String(text ?? '')
    .split(/\r?\n/)
    .map(line => {
      if (/^\s*(```|~~~)/.test(line)) {
        fenced = !fenced;
        return '';
      }
      if (fenced) return '';
      return line
        .replace(/`[^`]*`/g, '')
        .replace(/https?:\/\/[^\s)>"']+/g, '')
        .replace(/(src|href)=("[^"]*"|'[^']*')/g, '');
    })
    .join('\n');
}

/** The title or body's hits: every-text, body and prose rules. */
function scanBodyText(text, rules) {
  const all = rules.body ?? [];
  const prose = rules.prose ?? [];
  return [
    ...scanText(text, rules),
    ...scanText(text, all),
    ...scanText(proseOf(text), prose),
  ];
}

/**
 * Each match in `text`, as {line, rule, length}: the 1-based line (offset by
 * `firstLine`), the 1-based rule number and the match's length. Never the
 * matched text.
 */
function scanText(text, rules, firstLine = 1) {
  const hits = [];
  const lines = String(text ?? '').split(/\r?\n/);
  lines.forEach((raw, index) => {
    const line = raw.replace(HEX_COLOR, '#hex');
    rules.forEach((re, rule) => {
      const match = line.match(re);
      if (match && match[0].length > 0) {
        hits.push({
          line: firstLine + index,
          rule: re.number ?? rule + 1,
          length: match[0].length,
        });
      }
    });
  });
  return hits;
}

/** The lines a unified diff patch adds, as {line, text} at the head. */
function addedLines(patch) {
  const added = [];
  let line = null;
  for (const raw of String(patch ?? '').split('\n')) {
    const hunk = raw.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
    if (hunk) {
      line = Number(hunk[1]);
      continue;
    }
    if (line === null || raw.startsWith('\\')) continue;
    if (raw.startsWith('+')) {
      added.push({line, text: raw.slice(1)});
      line += 1;
    } else if (!raw.startsWith('-')) {
      line += 1;
    }
  }
  return added;
}

/** A finding as one line: where, which rule, how long. Never the match. */
function formatFinding({where, line, rule, length}) {
  return `${where}${line ? `:${line}` : ''}: internal reference (rule ${rule}, ${length} characters)`;
}

/**
 * The findings for a pull request: its title and body whole, and the lines
 * each changed file adds. `files` are GitHub's changed files; `readHead(path)`
 * returns a file's text at the head, or null for a binary file, and is asked
 * only for a file GitHub gives no patch for. A file list shorter than the pull
 * request's changed-file count fails closed.
 */
async function scanPullRequest({
  title,
  body,
  files,
  changedFiles,
  rules,
  readHead,
}) {
  if (Number.isInteger(changedFiles) && files.length < changedFiles) {
    throw new Error(
      `GitHub listed ${files.length} of the pull request's ${changedFiles} changed files, so the diff cannot be scanned in full`,
    );
  }
  const findings = [];
  for (const hit of scanBodyText(title, rules)) {
    findings.push({where: 'title', rule: hit.rule, length: hit.length});
  }
  for (const hit of scanBodyText(body, rules)) {
    findings.push({where: 'body', ...hit});
  }
  for (const file of files) {
    for (const hit of scanText(file.filename, rules)) {
      findings.push({
        where: 'file name',
        line: 0,
        rule: hit.rule,
        length: hit.length,
        file: file.filename,
      });
    }
    if (file.status === 'removed') continue;
    if (typeof file.patch === 'string') {
      for (const {line, text} of addedLines(file.patch)) {
        for (const hit of scanText(text, rules, line)) {
          findings.push({where: file.filename, ...hit});
        }
      }
      continue;
    }
    const text = await readHead(file.filename);
    if (text === null) continue;
    for (const hit of scanText(text, rules)) {
      findings.push({where: file.filename, ...hit});
    }
  }
  return findings;
}

/** Text, or null when the bytes look binary (a NUL in the first 8 KiB). */
function textOrNull(bytes) {
  const buffer = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes);
  if (buffer.subarray(0, 8192).includes(0)) return null;
  return buffer.toString('utf8');
}

/**
 * The check, as no-internal.yml runs it: reads the pull request through the
 * API, scans it, and fails with masked findings. A read that fails, or an
 * empty pattern list, fails the check (fail closed).
 */
async function checkPullRequest({github, context, core, patternsText}) {
  const rules = parsePatterns(patternsText);
  const {owner, repo} = context.repo;
  const number = context.payload.pull_request.number;
  const {data: pr} = await github.rest.pulls.get({
    owner,
    repo,
    pull_number: number,
  });
  const files = await github.paginate(github.rest.pulls.listFiles, {
    owner,
    repo,
    pull_number: number,
    per_page: 100,
  });
  const [headOwner, headRepo] = pr.head.repo.full_name.split('/');
  const readHead = async filePath => {
    const response = await github.rest.repos.getContent({
      owner: headOwner,
      repo: headRepo,
      path: filePath,
      ref: pr.head.sha,
      mediaType: {format: 'raw'},
    });
    return textOrNull(
      typeof response.data === 'string'
        ? Buffer.from(response.data, 'utf8')
        : Buffer.from(response.data),
    );
  };
  const findings = await scanPullRequest({
    title: pr.title,
    body: pr.body ?? '',
    files,
    changedFiles: pr.changed_files,
    rules,
    readHead,
  });
  if (findings.length === 0) {
    core.info(
      `No internal references in #${number} at ${pr.head.sha.slice(0, 8)} (${files.length} files, title and body).`,
    );
    return findings;
  }
  for (const finding of findings) core.error(formatFinding(finding));
  core.setFailed(
    `${findings.length} internal reference(s) in #${number} at ${pr.head.sha.slice(0, 8)}: remove each one named above (the squash message is the title and body).`,
  );
  return findings;
}

module.exports = {
  addedLines,
  checkPullRequest,
  formatFinding,
  parsePatterns,
  proseOf,
  scanPullRequest,
  scanText,
  textOrNull,
};
