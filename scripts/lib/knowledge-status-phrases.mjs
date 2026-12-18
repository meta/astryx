// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Find temporary project status in knowledge records.
 * @input A record's Markdown text, or a repository path
 * @output Build-status and sequencing phrases, each at the line where it
 *         starts, also when it wraps across lines; the record hygiene check
 *         fails on one its baseline does not hold
 * @position Record-writing check beside scripts/check-knowledge.mjs
 */

/**
 * Phrases that state build status or work order, including every example
 * INV32 lists. Case-insensitive, whole words.
 */
export const STATUS_PHRASES = [
  'has not started',
  'have not started',
  'no code yet',
  'no code exists',
  'no module exists',
  'not built',
  'not yet built',
  'not implemented yet',
  'not yet implemented',
  'follow-up work',
  'first consumer',
  'second consumer',
  'third consumer',
  'first adopter',
  'adoption order',
  'adopts first',
  'adopts it first',
  'lands before',
  'phase 1',
  'pending owner review',
  'pending engineering-owner review',
  'implementation pending',
  'follow-up pull request',
];

/**
 * The status phrases the record hygiene check fails on: records use them only
 * for project status. The rest of STATUS_PHRASES stay warnings, because the
 * same words also describe behavior ("lands before focus moves", "if the
 * animation has not started").
 */
export const FAILING_STATUS_PHRASES = [
  'implementation pending',
  'pending owner review',
  'pending engineering-owner review',
  'follow-up pull request',
  'follow-up work',
];
/**
 * A record may carry one status line: a `Status:` line, or a line that is only
 * an in-progress statement. An in-progress phrase inside a longer sentence,
 * such as "a drag in progress", is not a status line.
 */
const STANDALONE_IN_PROGRESS = [
  /^(?:[\w-]+\s+){0,4}(?:is|are|remains|stays)\s+(?:[\w-]+\s+)?in\s+progress$/i,
  /^(?:[\w-]+\s+){0,4}work\s+in\s+progress$/i,
  /^(?:still\s+)?in\s+progress$/i,
];

/**
 * Behavior that shares words with a status phrase. Text that matches one of
 * these is not read for status phrases.
 */
export const BEHAVIOR_CONTEXTS = [
  /\bnot\s+built\s+ahead\s+of\s+time\b/gi,
  /\btarget\s+not\s+built\b/gi,
  /\blands\s+before\s+the\s+next\s+frame\b/gi,
  /\bfix\s+lands\s+before\b/gi,
];

/** Paths the check never reads: a plan orders work by design. */
export const EXCLUDED_PATHS = [/^docs\/specs\/[^/]+\/plan\.md$/];

const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// An underscore is a boundary, so an italic written as `_…_` is read.
const wordPattern = phrase =>
  new RegExp(
    `(?<![A-Za-z0-9-])${escape(phrase).replace(/ /g, '\\s+')}(?![A-Za-z0-9-])`,
    'gi',
  );
const STATUS_PATTERNS = STATUS_PHRASES.map(p => [p, wordPattern(p)]);
const STATUS_LINE = /^\s*(?:[-*]\s+)?(?:\*\*|__)?Status(?:\*\*|__)?\s*:/i;
const IN_PROGRESS = wordPattern('in progress');

export function isStatusCheckedPath(filePath) {
  return (
    filePath.endsWith('.md') &&
    !EXCLUDED_PATHS.some(pattern => pattern.test(filePath))
  );
}

/** The same text with each match blanked out, line breaks kept. */
const blank = match => match.replace(/[^\n]/g, ' ');

/**
 * A paragraph's lines with code spans and quoted text removed. A span or a
 * quote may wrap across lines; it never crosses a blank line.
 */
function proseLines(paragraph) {
  let text = paragraph
    .join('\n')
    .replace(/(`+)[\s\S]*?\1/g, blank)
    .replace(/"[^"]*"/g, blank)
    .replace(/“[^”]*”/g, blank);
  for (const context of BEHAVIOR_CONTEXTS) text = text.replace(context, blank);
  return text.split('\n');
}

const LIST_ITEM = /^\s*(?:[-*+]|\d+[.)])\s/;
const TABLE_ROW = /^\s*\|/;
// A table's delimiter row, with or without the outer pipes: `--- | :---:`.
const TABLE_DELIMITER = /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/;

/**
 * A paragraph's prose lines in runs that a phrase may wrap across. A list item
 * starts a new run, and a table row is a run of its own, so a phrase never
 * joins two items or two rows. In a paragraph with a delimiter row, every line
 * with a pipe is a row, as a table may leave out its outer pipes.
 */
function wrapRuns(lines) {
  const isTable = lines.some(
    ({text}) =>
      text.includes('-') && text.includes('|') && TABLE_DELIMITER.test(text),
  );
  const runs = [];
  let run = null;
  lines.forEach(({line, text}) => {
    const row = TABLE_ROW.test(text) || (isTable && text.includes('|'));
    if (!run || row || run.row || LIST_ITEM.test(text)) {
      run = {row, lines: []};
      runs.push(run);
    }
    run.lines.push({line, text});
  });
  return runs;
}

/**
 * Status phrases in one run of lines, each at the line where it starts.
 * @returns {Map<number, Set<string>>}
 */
function runMatches(run, patterns) {
  const starts = [];
  let offset = 0;
  for (const {line, text} of run.lines) {
    starts.push([offset, line]);
    offset += text.length + 1;
  }
  const text = run.lines.map(entry => entry.text).join('\n');
  const hits = new Map();
  for (const [phrase, pattern] of patterns) {
    pattern.lastIndex = 0;
    for (const match of text.matchAll(pattern)) {
      let line = starts[0][1];
      for (const [start, startLine] of starts) {
        if (start <= match.index) line = startLine;
      }
      if (!hits.has(line)) hits.set(line, new Set());
      hits.get(line).add(phrase);
    }
  }
  return hits;
}

function isStandaloneInProgress(text) {
  const core = text
    .replace(/^\s*(?:[-*]\s+)?/, '')
    .replace(/(?:\*\*|__|\*|_)/g, '')
    .replace(/[.!]\s*$/, '')
    .trim();
  return STANDALONE_IN_PROGRESS.some(pattern => pattern.test(core));
}

/**
 * A record's body lines after its front matter, each with whether it is a
 * fence mark or inside fenced code. `line` is 1-based.
 * @param {string} content
 * @returns {Array<{line: number, text: string, fenceMark: boolean, fenced: boolean}>}
 */
export function recordBodyLines(content) {
  const lines = String(content ?? '').split(/\r?\n/);
  let start = 0;
  if (lines[0] === '---') {
    const end = lines.indexOf('---', 1);
    if (end > 0) start = end + 1;
  }
  const out = [];
  let fence = null;
  for (let i = start; i < lines.length; i++) {
    const text = lines[i];
    const mark = text.match(/^\s*(`{3,}|~{3,})/);
    if (mark) {
      if (!fence) fence = mark[1][0];
      else if (mark[1][0] === fence) fence = null;
      out.push({line: i + 1, text, fenceMark: true, fenced: false});
      continue;
    }
    out.push({line: i + 1, text, fenceMark: false, fenced: fence !== null});
  }
  return out;
}

/**
 * Status phrases in a record body, one entry per phrase and line.
 * @param {string} content
 * @returns {Array<{line: number, phrase: string, text: string}>}
 */
export function findStatusPhrases(content) {
  const lines = String(content ?? '').split(/\r?\n/);

  // Prose paragraphs: runs of lines outside fences, block quotes, and headings.
  const prose = new Map();
  const phraseHits = new Map();
  let paragraph = [];
  let paragraphStart = 0;
  const flush = () => {
    if (!paragraph.length) return;
    const texts = proseLines(paragraph).map((text, offset) => ({
      line: paragraphStart + offset,
      text,
    }));
    for (const {line, text} of texts) prose.set(line, text);
    for (const run of wrapRuns(texts)) {
      for (const [line, found] of runMatches(run, STATUS_PATTERNS)) {
        phraseHits.set(line, found);
      }
    }
    paragraph = [];
  };
  for (const {
    line: lineNumber,
    text: line,
    fenceMark,
    fenced,
  } of recordBodyLines(content)) {
    const i = lineNumber - 1;
    if (
      fenceMark ||
      fenced ||
      /^\s*>/.test(line) ||
      /^#{1,6}\s/.test(line) ||
      line.trim() === ''
    ) {
      flush();
      continue;
    }
    if (!paragraph.length) paragraphStart = i;
    paragraph.push(line);
  }
  flush();

  const hits = [];
  let statusLineSeen = false;
  for (const [i, text] of [...prose].sort(([a], [b]) => a - b)) {
    // In phrase-list order, as the patterns ran.
    const found = STATUS_PHRASES.filter(phrase =>
      phraseHits.get(i)?.has(phrase),
    );
    if (STATUS_LINE.test(text) || isStandaloneInProgress(text)) {
      if (statusLineSeen && IN_PROGRESS.test(text)) found.push('in progress');
      IN_PROGRESS.lastIndex = 0;
      statusLineSeen = true;
    }
    for (const phrase of found)
      hits.push({line: i + 1, phrase, text: lines[i].trim()});
  }
  return hits;
}
