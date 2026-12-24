// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file readUnifiedDiff.ts
 * @input Unified-diff text (`git diff`, `diff -u`, or a bare hunk)
 * @output Exports readUnifiedDiff(text) → UnifiedDiffEntry[]: each file's
 *   internal model and the input lines it spans
 * @position Internal to CodeDiff; reads a `patch` prop and serves
 *   splitUnifiedDiff
 *
 * Tolerant by design. Unknown header lines are skipped, and a hunk whose
 * counts run short ends where its lines end. Input with no recognizable file
 * or hunk returns an empty array. It never throws.
 *
 * SYNC: When modified, update:
 * - /packages/core/src/CodeDiff/readUnifiedDiff.test.ts
 * - /packages/core/src/CodeDiff/splitUnifiedDiff.ts
 */

import type {DiffFile, DiffFileStatus, DiffHunk} from './diffTypes';

/** One file of a unified diff, with the input lines it spans. */
export interface UnifiedDiffEntry {
  file: DiffFile;
  /** Index of the file's first input line. */
  lineStart: number;
  /** Index just past the file's last input line. */
  lineEnd: number;
}

const MAIL_START = /^From [0-9a-f]{40} /;
const HUNK_HEADER = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/;
const GIT_HEADER_PREFIX = 'diff --git ';
const BINARY_PREFIX = 'Binary files ';
const BINARY_SUFFIX = ' differ';
const BINARY_SEPARATOR = ' and ';

/**
 * The two paths of a `Binary files X and Y differ` line, or null when the
 * line is not one. Plain string matching, not a regex, so any line (however
 * long, whatever characters it holds) is read in one pass. Like the greedy
 * pattern it replaces, the separator is the last ` and `.
 */
function parseBinaryLine(
  line: string,
): {oldPath: string; newPath: string} | null {
  if (!line.startsWith(BINARY_PREFIX) || !line.endsWith(BINARY_SUFFIX)) {
    return null;
  }
  const middle = line.slice(
    BINARY_PREFIX.length,
    line.length - BINARY_SUFFIX.length,
  );
  const split = middle.lastIndexOf(BINARY_SEPARATOR);
  if (split <= 0 || split + BINARY_SEPARATOR.length >= middle.length) {
    return null;
  }
  return {
    oldPath: middle.slice(0, split),
    newPath: middle.slice(split + BINARY_SEPARATOR.length),
  };
}

const C_ESCAPES: Record<string, number> = {
  a: 0x07,
  b: 0x08,
  t: 0x09,
  n: 0x0a,
  v: 0x0b,
  f: 0x0c,
  r: 0x0d,
  '"': 0x22,
  '\\': 0x5c,
};

const utf8 = new TextDecoder();
const utf8Encoder = new TextEncoder();

/**
 * Read a git C-style quoted path starting at `start` (the opening quote).
 * Git quotes a path that holds non-ASCII bytes or special characters. It
 * writes those bytes as octal escapes (`"caf\303\251.md"`), so the escapes
 * are collected as bytes and decoded as UTF-8. Returns the path and the index
 * just past the closing quote, or null when the quote never closes.
 */
function readQuoted(
  text: string,
  start: number,
): {value: string; end: number} | null {
  const bytes: number[] = [];
  let i = start + 1;
  while (i < text.length) {
    const ch = text[i];
    if (ch === '"') {
      return {value: utf8.decode(new Uint8Array(bytes)), end: i + 1};
    }
    if (ch === '\\' && i + 1 < text.length) {
      const next = text[i + 1];
      const octal = /^[0-7]{3}/.exec(text.slice(i + 1, i + 4));
      if (octal != null) {
        bytes.push(parseInt(octal[0], 8));
        i += 4;
        continue;
      }
      if (next in C_ESCAPES) {
        bytes.push(C_ESCAPES[next]);
        i += 2;
        continue;
      }
    }
    // Any other character stands for itself (as UTF-8 bytes).
    const codePoint = text.codePointAt(i) ?? 0;
    const char = String.fromCodePoint(codePoint);
    bytes.push(...utf8Encoder.encode(char));
    i += char.length;
  }
  return null;
}

/** The path written in `raw`, unquoted and decoded when git quoted it. */
function unquotePath(raw: string): string {
  if (raw.startsWith('"')) {
    const quoted = readQuoted(raw, 0);
    if (quoted != null) {
      return quoted.value;
    }
  }
  return raw;
}

function stripPrefix(path: string, prefix: 'a/' | 'b/'): string {
  return path.startsWith(prefix) ? path.slice(prefix.length) : path;
}

/**
 * The two paths of a `diff --git` line. Git quotes a path that holds special
 * or non-ASCII characters; quoted paths are read whole and decoded. An
 * unquoted path may hold spaces, so a space can look like the separator.
 * When both sides name the same path (every change except a rename), the
 * separator is the middle space. A rename writes `rename from` /
 * `rename to` lines, which replace these paths, so the first-space split is
 * only a fallback.
 */
function parseGitHeader(
  line: string,
): {oldPath: string; newPath: string} | null {
  if (!line.startsWith(GIT_HEADER_PREFIX)) {
    return null;
  }
  const rest = line.slice(GIT_HEADER_PREFIX.length);
  const paths = (left: string, right: string) => ({
    oldPath: stripPrefix(left, 'a/'),
    newPath: stripPrefix(right, 'b/'),
  });

  if (rest.startsWith('"')) {
    const left = readQuoted(rest, 0);
    if (left != null && rest[left.end] === ' ') {
      return paths(left.value, unquotePath(rest.slice(left.end + 1)));
    }
  }
  if (rest.endsWith('"')) {
    // Only the new side is quoted: it starts at the last ` "` that reads to
    // the end of the line as one quoted path.
    for (
      let split = rest.lastIndexOf(' "');
      split > 0;
      split = rest.lastIndexOf(' "', split - 1)
    ) {
      const right = readQuoted(rest, split + 1);
      if (right != null && right.end === rest.length) {
        return paths(rest.slice(0, split), right.value);
      }
    }
  }
  if (rest.length % 2 === 1) {
    const middle = (rest.length - 1) / 2;
    const left = rest.slice(0, middle);
    const right = rest.slice(middle + 1);
    if (
      rest[middle] === ' ' &&
      stripPrefix(left, 'a/') === stripPrefix(right, 'b/')
    ) {
      return paths(left, right);
    }
  }
  const space = rest.indexOf(' ');
  return space <= 0 ? null : paths(rest.slice(0, space), rest.slice(space + 1));
}

interface MutableFile {
  lineStart: number;
  /** Index just past the last input line read as part of this file. */
  contentEnd: number;
  /** Opened by a `diff --git` header, whose extended header runs to the first hunk or the next file. */
  gitHeader: boolean;
  /** Set at a mail trailer or the next mail; nothing after it is this file's. */
  ended: boolean;
  oldPath: string | null;
  newPath: string | null;
  status: DiffFileStatus | null;
  isBinary: boolean;
  hunks: DiffHunk[];
}

function emptyFile(lineStart: number, contentEnd: number): MutableFile {
  return {
    lineStart,
    contentEnd,
    gitHeader: false,
    ended: false,
    oldPath: null,
    newPath: null,
    status: null,
    isBinary: false,
    hunks: [],
  };
}

/**
 * `a/src/x.ts` → `src/x.ts`; `/dev/null` → null; drops a trailing
 * tab+timestamp and decodes a quoted path.
 */
function cleanPath(raw: string, prefix: 'a/' | 'b/'): string | null {
  let path = unquotePath(raw.split('\t')[0].trim());
  if (path === '/dev/null') {
    return null;
  }
  if (path.startsWith(prefix)) {
    path = path.slice(prefix.length);
  }
  return path;
}

function finalize(file: MutableFile): DiffFile {
  let status = file.status;
  if (status == null) {
    if (file.oldPath == null && file.newPath != null) {
      status = 'added';
    } else if (file.newPath == null && file.oldPath != null) {
      status = 'deleted';
    } else {
      // Only git's rename lines say a file moved. Two different paths
      // without them (`diff -u a.orig a`, `diff -ruN old new`, a copy) are an
      // edit between two files. So both paths are kept.
      status = 'modified';
    }
  }
  return {
    oldPath: status === 'added' ? null : file.oldPath,
    newPath: status === 'deleted' ? null : file.newPath,
    status,
    isBinary: file.isBinary,
    hunks: file.hunks,
  };
}

function hasContent(file: MutableFile): boolean {
  return (
    file.hunks.length > 0 ||
    file.isBinary ||
    file.oldPath != null ||
    file.newPath != null ||
    file.status != null
  );
}

/**
 * Read unified-diff text into one entry per file, in order.
 *
 * Accepts `git diff` output, with `diff --git`, mode, rename, copy, and
 * binary lines. Accepts classic `diff -u` output: `---`/`+++` pairs, with the
 * `diff -ru` command line before a pair as part of that file. Also accepts
 * several files in one text, and a bare `@@` hunk with no file header (one
 * file with null paths). A line between files that belongs to none, such as
 * `diff -r`'s
 * `Only in` report, is in no entry's span. Text it cannot read yields `[]`;
 * it never throws.
 */
export function readUnifiedDiff(text: string): UnifiedDiffEntry[] {
  const lines = text.split('\n').map(line => line.replace(/\r$/, ''));
  const files: UnifiedDiffEntry[] = [];
  let file: MutableFile | null = null;
  let hunk: DiffHunk | null = null;
  let oldRemaining = 0;
  let newRemaining = 0;
  let oldLine = 0;
  let newLine = 0;
  // A classic `diff -ru` command line waiting for the `---`/`+++` pair it
  // introduces.
  let commandLine: number | null = null;

  const flush = () => {
    if (file != null && hasContent(file)) {
      files.push({
        file: finalize(file),
        lineStart: file.lineStart,
        lineEnd: file.contentEnd,
      });
    }
    file = null;
    hunk = null;
  };
  const keep = (index: number) => {
    if (file != null) {
      file.contentEnd = index + 1;
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Inside a hunk: consume body lines until both counts are spent.
    if (hunk != null && (oldRemaining > 0 || newRemaining > 0)) {
      const glyph = line[0];
      if (glyph === '\\') {
        // "\ No newline at end of file" — annotates the previous line.
        keep(i);
        continue;
      }
      if (glyph === '+') {
        hunk.lines.push({
          kind: 'added',
          content: line.slice(1),
          oldLineNumber: null,
          newLineNumber: newLine++,
        });
        newRemaining--;
        keep(i);
        continue;
      }
      if (glyph === '-') {
        hunk.lines.push({
          kind: 'removed',
          content: line.slice(1),
          oldLineNumber: oldLine++,
          newLineNumber: null,
        });
        oldRemaining--;
        keep(i);
        continue;
      }
      if (glyph === ' ' || line === '') {
        // Some tools strip the trailing space of an empty context line.
        if (line === '' && i === lines.length - 1) {
          continue;
        }
        hunk.lines.push({
          kind: 'context',
          content: line.slice(1),
          oldLineNumber: oldLine++,
          newLineNumber: newLine++,
        });
        oldRemaining--;
        newRemaining--;
        keep(i);
        continue;
      }
      // Anything else ends a short hunk; fall through and read it as a header.
      hunk = null;
    }
    if (hunk != null && line.startsWith('\\')) {
      keep(i);
      continue;
    }

    const gitPaths = parseGitHeader(line);
    if (gitPaths != null) {
      flush();
      file = emptyFile(i, i + 1);
      file.gitHeader = true;
      file.oldPath = gitPaths.oldPath;
      file.newPath = gitPaths.newPath;
      continue;
    }

    if (
      line.startsWith('--- ') &&
      (lines[i + 1]?.startsWith('+++ ') ?? false)
    ) {
      // A `---`/`+++` pair opens a new file unless it belongs to a
      // `diff --git` header whose hunks have not started yet. A binary entry
      // never takes a pair: in `diff -r` output it was a file of its own.
      if (file == null || file.hunks.length > 0 || file.isBinary) {
        flush();
        file = emptyFile(commandLine ?? i, i);
      }
      commandLine = null;
      const current: MutableFile = file;
      current.contentEnd = i + 2;
      current.oldPath = cleanPath(line.slice(4), 'a/');
      current.newPath = cleanPath(lines[i + 1].slice(4), 'b/');
      if (current.oldPath == null && current.status == null) {
        current.status = 'added';
      } else if (current.newPath == null && current.status == null) {
        current.status = 'deleted';
      }
      i++;
      continue;
    }

    const header = HUNK_HEADER.exec(line);
    if (header) {
      file ??= emptyFile(i, i);
      file.contentEnd = i + 1;
      const oldStart = Number(header[1]);
      const oldLines = header[2] == null ? 1 : Number(header[2]);
      const newStart = Number(header[3]);
      const newLines = header[4] == null ? 1 : Number(header[4]);
      const next: DiffHunk = {
        header: line,
        oldStart,
        oldLines,
        newStart,
        newLines,
        lines: [],
      };
      file.hunks.push(next);
      hunk = next;
      oldRemaining = oldLines;
      newRemaining = newLines;
      // A zero-length side's start names the line *before* the hunk.
      oldLine = oldLines === 0 ? oldStart + 1 : oldStart;
      newLine = newLines === 0 ? newStart + 1 : newStart;
      continue;
    }

    // GNU `diff -r` reports a binary file with this one line and no header.
    // So it is a file of its own, unless it belongs to a `diff --git` header
    // still being read (no hunks yet, not already binary).
    const binary = parseBinaryLine(line);
    if (
      binary != null &&
      (file == null || file.hunks.length > 0 || file.isBinary)
    ) {
      flush();
      const own = emptyFile(i, i + 1);
      own.oldPath = cleanPath(binary.oldPath, 'a/');
      own.newPath = cleanPath(binary.newPath, 'b/');
      own.isBinary = true;
      file = own;
      continue;
    }

    if (line.startsWith('diff ')) {
      commandLine = i;
      continue;
    }
    commandLine = null;
    if (file == null) {
      continue;
    }
    const current: MutableFile = file;
    // In `git format-patch` output, a `-- ` signature or the next mail ends
    // the last file. A file with no hunk has no line counts to end it.
    if (line === '-- ' || MAIL_START.test(line)) {
      current.ended = true;
      continue;
    }
    if (current.ended) {
      continue;
    }
    // Before its first hunk, every non-empty line of a text file is part of
    // its header (`index`, mode and similarity lines included). So is every
    // line of a git binary patch (its `literal` and `delta` data). A GNU
    // `diff -r` binary report is one line, and what follows is not its own.
    if (
      line !== '' &&
      current.hunks.length === 0 &&
      (current.gitHeader || !current.isBinary)
    ) {
      keep(i);
    }
    if (line.startsWith('new file mode')) {
      current.status = 'added';
    } else if (line.startsWith('deleted file mode')) {
      current.status = 'deleted';
    } else if (line.startsWith('rename from ')) {
      current.oldPath = unquotePath(line.slice('rename from '.length));
      current.status = 'renamed';
    } else if (line.startsWith('rename to ')) {
      current.newPath = unquotePath(line.slice('rename to '.length));
      current.status = 'renamed';
    } else if (line.startsWith('copy from ')) {
      // A copy keeps its source, so it reads as an edit from the source path
      // to the new one. These lines also fix paths the header split wrongly.
      current.oldPath = unquotePath(line.slice('copy from '.length));
    } else if (line.startsWith('copy to ')) {
      current.newPath = unquotePath(line.slice('copy to '.length));
    } else if (
      line.startsWith('Binary files ') ||
      line === 'GIT binary patch'
    ) {
      current.isBinary = true;
      keep(i);
    }
  }

  flush();
  return files;
}
