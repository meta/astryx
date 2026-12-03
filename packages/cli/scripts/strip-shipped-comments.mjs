#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file At `prepack`, takes out the maintainer comments outside functions and
 *   classes from the CLI's shipped JavaScript (api, authoring, clients,
 *   foundation, host, the install script), keeping license notes and tool
 *   directives (KEPT_COMMENTS); docs, typedef modules, TypeScript files and
 *   assets ship whole. The syntax tree, line numbers and every function's and
 *   class's text stay the same, or the pack stops before a file is written.
 *   Each file is replaced whole, in one step. The originals wait in
 *   `.shipped-comments/` until `--clean` puts each back while its file still
 *   holds the stripped text; one whose file changed since moves to
 *   `.shipped-comments-kept/`, and `--clean` fails.
 */

import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parse} from '@babel/parser';
import {publishedFiles} from './published-files.mjs';

const PACKAGE_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
);

/** Where the originals wait between `prepack` and `postpack`. */
export const ORIGINALS = '.shipped-comments';

/** Where an original goes when its file changed after the strip. */
export const KEPT_ORIGINALS = '.shipped-comments-kept';

/** The folders whose code ships without its comments. */
const STRIPPED_FOLDERS = new Set([
  'api',
  'authoring',
  'clients',
  'foundation',
  'host',
  'scripts',
]);

/**
 * A doc file, or a translation of one (`name.doc.zh.mjs`), or a typedef module
 * by name; a module whose only statement is `export {}` ships whole too.
 */
const WHOLE_FILE = /\.doc(?:\.[\w-]+)?\.mjs$|\.type\.mjs$/;

/**
 * Comments that stay, each pattern pinned by rows of the test's `KEPT` list:
 * - a comment whose first word, after the opener and any punctuation, is
 *   "Copyright", in any case;
 * - a `/*!` or `//!` comment, or any comment with `@license`, `@preserve` or
 *   `@copyright`;
 * - a `//`, `/*` or `/**` comment that starts with `#__PURE__`, `@__PURE__`,
 *   `#__NO_SIDE_EFFECTS__` or `@__NO_SIDE_EFFECTS__`;
 * - a `//`, `/*` or `/**` comment that starts with a webpack magic comment
 *   name and a colon (`webpackIgnore:`, `webpackChunkName:` and the like), or
 *   with `@vite-ignore`;
 * - `//#`, `//@`, `/*#` or `/*@` followed by `sourceMappingURL=` or
 *   `sourceURL=`;
 * - a triple-slash reference (`/// <`);
 * - a block comment that starts with `eslint`, `eslint-disable`,
 *   `eslint-disable-line`, `eslint-disable-next-line`, `eslint-enable`,
 *   `eslint-env`, `global`, `globals` or `exported`, or a line comment that
 *   starts with `eslint-disable-line` or `eslint-disable-next-line`, as
 *   ESLint reads them;
 * - a `//`, `///`, `/*` or `/**` comment that starts with `@ts-check`,
 *   `@ts-nocheck`, `@ts-ignore`, `@ts-expect-error`, `prettier-ignore`,
 *   `istanbul ignore`, `c8 ignore`, `@jsx`, `@jsxRuntime`, `@jsxImportSource`,
 *   `@jsxFrag`, `@format` or `@prettier`;
 * - a block comment with a later line that starts, after an optional `*`,
 *   with one of those `@ts-`, `@jsx`, `@format` or `@prettier` pragmas.
 */
const PRAGMA =
  '@ts-(?:check|nocheck|ignore|expect-error)\\b|@jsx(?:Runtime|ImportSource|Frag)?\\b|@format\\b|@prettier\\b';
const KEPT_COMMENTS = [
  /^\/[/*][^\w]*copyright\b/i,
  /^\/[/*]!/,
  /@license\b|@preserve\b|@copyright\b/,
  /^\/(?:\/|\*\*?)\s*[#@]__(?:PURE|NO_SIDE_EFFECTS)__/,
  /^\/(?:\/|\*\*?)\s*(?:webpack[A-Z]\w*\s*:|@vite-ignore\b)/,
  /^\/[/*][#@]\s*source(?:Mapping)?URL=/,
  /^\/\/\/\s*</,
  /^\/\*\s*(?:eslint(?:-disable(?:-next-line|-line)?|-enable|-env)?|globals?|exported)(?:\s|\*\/)/,
  /^\/\/\s*eslint-disable(?:-next-line|-line)\b/,
  new RegExp(
    `^\\/(?:\\/\\/?|\\*\\*?)\\s*(?:${PRAGMA}|prettier-ignore\\b|istanbul\\s+ignore\\b|c8\\s+ignore\\b)`,
  ),
  new RegExp(
    `^\\/\\*[^]*?[\\r\\n\\u2028\\u2029][\\t ]*\\*?[\\t ]*(?:${PRAGMA})`,
  ),
];

/** The nodes whose source text a program can read (`String(fn)`). */
const BODIES = new Set([
  'FunctionDeclaration',
  'FunctionExpression',
  'ArrowFunctionExpression',
  'ObjectMethod',
  'ClassMethod',
  'ClassPrivateMethod',
  'ClassDeclaration',
  'ClassExpression',
]);

/** Keys that hold where a node is, or its comments, rather than what it is. */
const PLACE_KEYS = new Set([
  'start',
  'end',
  'loc',
  'range',
  'comments',
  'leadingComments',
  'trailingComments',
  'innerComments',
  'parenStart',
  'trailingComma',
]);

/**
 * The shipped files whose comments go, by path in the package.
 * @param {string} packageDir
 * @returns {string[]}
 */
export function shippedCode(packageDir) {
  return publishedFiles(packageDir).filter(
    rel =>
      STRIPPED_FOLDERS.has(rel.split('/')[0]) &&
      /\.(?:mjs|cjs|js)$/.test(rel) &&
      !WHOLE_FILE.test(rel),
  );
}

/**
 * @param {string} rel
 * @returns {'module' | 'script' | 'unambiguous'}
 */
function sourceTypeOf(rel) {
  if (rel.endsWith('.mjs')) return 'module';
  return rel.endsWith('.cjs') ? 'script' : 'unambiguous';
}

/**
 * @param {string} text
 * @param {'module' | 'script' | 'unambiguous'} sourceType
 */
function parseCode(text, sourceType) {
  return parse(text, {sourceType, attachComment: false});
}

/**
 * Calls `visit` with every node under `node`, parents first.
 * @param {unknown} node
 * @param {(node: {type: string, start: number, end: number}) => void} visit
 */
function walk(node, visit) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const child of node) walk(child, visit);
    return;
  }
  const n = /** @type {Record<string, any>} */ (node);
  if (typeof n.type === 'string') {
    visit(/** @type {{type: string, start: number, end: number}} */ (n));
  }
  for (const [key, value] of Object.entries(n)) {
    if (!PLACE_KEYS.has(key) && value && typeof value === 'object') {
      walk(value, visit);
    }
  }
}

/**
 * Whether two syntax trees are the same program: the same nodes with the same
 * values, wherever each sits in its text.
 * @param {unknown} a
 * @param {unknown} b
 * @returns {boolean}
 */
export function sameTree(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const keysOf = (/** @type {object} */ o) =>
    Object.keys(o).filter(key => !PLACE_KEYS.has(key));
  const ka = keysOf(a);
  const kb = keysOf(b);
  if (ka.length !== kb.length) return false;
  const ra = /** @type {Record<string, unknown>} */ (a);
  const rb = /** @type {Record<string, unknown>} */ (b);
  return ka.every(key => key in rb && sameTree(ra[key], rb[key]));
}

/**
 * `export {};`: the one statement of a module that holds only typedefs.
 * @param {import('@babel/types').Statement} node
 */
function isEmptyExport(node) {
  return (
    node.type === 'ExportNamedDeclaration' &&
    !node.declaration &&
    !node.source &&
    node.specifiers.length === 0
  );
}

/**
 * The text without its comments outside functions and classes (see the file
 * header), and how many went.
 * @param {string} text
 * @param {string} [rel] the file's path in the package, for its source type
 *   and the message when the result is not the same program
 * @returns {{text: string, removed: number}}
 */
export function stripComments(text, rel = 'file.mjs') {
  const sourceType = sourceTypeOf(rel);
  const before = parseCode(text, sourceType);
  // A typedef module (its only statement `export {}`) is its comments.
  if (
    before.program.body.length > 0 &&
    before.program.body.every(isEmptyExport)
  ) {
    return {text, removed: 0};
  }
  /** @type {{start: number, end: number}[]} */
  const bodies = [];
  walk(before.program, node => {
    if (BODIES.has(node.type)) bodies.push(node);
  });
  // Every comment Babel lists has its place in the text.
  const comments = (before.comments ?? []).flatMap(({start, end}) =>
    start == null || end == null ? [] : [{start, end}],
  );
  const removable = comments.filter(
    comment =>
      !KEPT_COMMENTS.some(kept =>
        kept.test(text.slice(comment.start, comment.end)),
      ) &&
      !bodies.some(
        body => comment.start >= body.start && comment.end <= body.end,
      ),
  );
  if (removable.length === 0) return {text, removed: 0};
  let out = text;
  for (const comment of removable.reverse()) {
    const {start, end} = comment;
    // Its own line breaks stay, so every line after it keeps its number and
    // a comment that ended a statement's line still does.
    const breaks = (
      text.slice(start, end).match(/\r\n|[\n\r\u2028\u2029]/g) ?? []
    ).join('');
    let from = start;
    while (from > 0 && (out[from - 1] === ' ' || out[from - 1] === '\t')) {
      from--;
    }
    let to = end;
    while (to < out.length && (out[to] === ' ' || out[to] === '\t')) to++;
    const endsLine = to === out.length || /[\n\r\u2028\u2029]/.test(out[to]);
    out = endsLine
      ? out.slice(0, from) + breaks + out.slice(to)
      : out.slice(0, start) + (breaks || ' ') + out.slice(end);
  }
  const after = parseCode(out, sourceType);
  /** @type {{start: number, end: number}[]} */
  const bodiesAfter = [];
  walk(after.program, node => {
    if (BODIES.has(node.type)) bodiesAfter.push(node);
  });
  if (
    !sameTree(before.program, after.program) ||
    bodiesAfter.length !== bodies.length ||
    bodies.some(
      (body, i) =>
        text.slice(body.start, body.end) !==
        out.slice(bodiesAfter[i].start, bodiesAfter[i].end),
    )
  ) {
    throw new Error(
      `${rel}: taking its comments out would change the program; nothing was written.`,
    );
  }
  return {text: out, removed: removable.length};
}

/** The record of each stripped file's hash, beside the originals. */
const RECORD = 'stripped.json';

/**
 * @param {string | Buffer} text
 * @returns {string}
 */
function hashOf(text) {
  return createHash('sha256').update(text).digest('hex');
}

/**
 * Put back each original that waits in `packageDir`, with its times, while
 * its file still holds the text the strip wrote; a file changed since stays
 * as it is.
 * @param {string} packageDir
 * @returns {{restored: number, kept: string[]}} the files put back, and the
 *   files that changed after the strip, left as they are
 */
export function restoreOriginals(packageDir) {
  const originals = path.join(packageDir, ORIGINALS);
  if (!fs.existsSync(originals)) return {restored: 0, kept: []};
  // A pack writes the record whole (a rename) before it changes any file, so
  // with no record it changed none; a record that cannot be read puts nothing
  // back: every original moves aside.
  const recordFile = path.join(originals, RECORD);
  /** @type {Record<string, string> | null} */
  let stripped = {};
  if (fs.existsSync(recordFile)) {
    try {
      stripped = JSON.parse(fs.readFileSync(recordFile, 'utf8'));
    } catch {
      stripped = null;
    }
  }
  const aside = path.join(
    packageDir,
    KEPT_ORIGINALS,
    new Date().toISOString().replace(/[:.]/g, '-'),
  );
  /** @param {string} rel */
  const moveAside = rel => {
    const to = path.join(aside, rel);
    fs.mkdirSync(path.dirname(to), {recursive: true});
    fs.cpSync(path.join(originals, 'files', rel), to, {
      preserveTimestamps: true,
    });
  };
  let restored = 0;
  /** @type {string[]} */
  const kept = [];
  if (stripped === null) {
    const files = path.join(originals, 'files');
    for (const entry of fs.existsSync(files)
      ? fs.readdirSync(files, {withFileTypes: true, recursive: true})
      : []) {
      if (!entry.isFile()) continue;
      const rel = path.relative(files, path.join(entry.parentPath, entry.name));
      moveAside(rel);
      kept.push(rel);
    }
  } else {
    for (const [rel, hash] of Object.entries(stripped)) {
      const file = path.join(packageDir, rel);
      const original = path.join(originals, 'files', rel);
      if (!fs.existsSync(original)) continue;
      const now = fs.existsSync(file) ? fs.readFileSync(file) : null;
      if (now !== null && hashOf(now) === hash) {
        // The kept copy has the file's times and mode; it takes the file's
        // place in one step.
        fs.renameSync(original, file);
        restored++;
      } else if (now === null || !now.equals(fs.readFileSync(original))) {
        moveAside(rel);
        kept.push(rel);
      }
    }
  }
  fs.rmSync(originals, {recursive: true, force: true});
  return {restored, kept};
}

/**
 * Say which files changed after the strip and stayed as they are.
 * @param {string[]} kept
 */
function reportKept(kept) {
  if (kept.length === 0) return;
  console.error(
    `Left ${kept.length} file(s) as they are, each changed after the pack took its comments out: ${kept.join(', ')}. Their originals are in ${KEPT_ORIGINALS}/.`,
  );
}

/**
 * Take the comments out of the shipped code in `packageDir`, keeping each
 * original to put back. Originals left by a pack that stopped go back first,
 * so a file is never kept in its stripped form.
 * @param {string} packageDir
 * @returns {{files: number, bytes: number}} the files changed and the bytes
 *   they lost
 */
export function stripPackage(packageDir) {
  reportKept(restoreOriginals(packageDir).kept);
  // Every file is stripped and checked before any is written.
  const changes = shippedCode(packageDir).flatMap(rel => {
    const text = fs.readFileSync(path.join(packageDir, rel), 'utf8');
    const stripped = stripComments(text, rel).text;
    return stripped === text ? [] : [{rel, text, stripped}];
  });
  if (changes.length === 0) return {files: 0, bytes: 0};
  // The originals and the record are written before any file changes, so a
  // pack that stops part way leaves nothing it cannot put back.
  const originals = path.join(packageDir, ORIGINALS);
  for (const {rel} of changes) {
    const original = path.join(originals, 'files', rel);
    fs.mkdirSync(path.dirname(original), {recursive: true});
    fs.cpSync(path.join(packageDir, rel), original, {preserveTimestamps: true});
  }
  const partial = path.join(originals, `${RECORD}.partial`);
  fs.writeFileSync(
    partial,
    JSON.stringify(
      Object.fromEntries(
        changes.map(({rel, stripped}) => [rel, hashOf(stripped)]),
      ),
    ),
  );
  fs.renameSync(partial, path.join(originals, RECORD));
  // Each stripped file is written whole beside the originals, then takes the
  // file's place in one step (with its mode), so a stop never leaves half a
  // file.
  const temp = path.join(originals, 'temp');
  fs.mkdirSync(temp, {recursive: true});
  let bytes = 0;
  for (const [index, {rel, text, stripped}] of changes.entries()) {
    const file = path.join(packageDir, rel);
    const next = path.join(temp, String(index));
    fs.writeFileSync(next, stripped);
    fs.chmodSync(next, fs.statSync(file).mode);
    fs.renameSync(next, file);
    bytes += Buffer.byteLength(text) - Buffer.byteLength(stripped);
  }
  return {files: changes.length, bytes};
}

/**
 * Strip, then run the next step (`runNext` returns its exit status, or null
 * when a signal stopped it). If the step fails, or is stopped (Ctrl-C) while
 * it runs, every original goes back before the failure is passed on; a pack
 * stopped at any other point, or killed outright, gets them back at its next
 * `prepack`, or with `--clean`.
 * @param {string} packageDir
 * @param {(stripped: {files: number, bytes: number}) => number | null} runNext
 * @returns {{files: number, bytes: number, status: number, restored: number, kept: string[]}}
 */
export function stripThen(packageDir, runNext) {
  const result = stripPackage(packageDir);
  const status = runNext(result);
  if (status === 0) return {...result, status, restored: 0, kept: []};
  return {...result, status: status || 1, ...restoreOriginals(packageDir)};
}

const isMain =
  Boolean(process.argv[1]) &&
  fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);

if (isMain && process.argv.includes('--clean')) {
  const {restored, kept} = restoreOriginals(PACKAGE_DIR);
  if (restored > 0) {
    console.log(`Put the comments back in ${restored} file(s).`);
  }
  reportKept(kept);
  // A file set aside needs a person before anything reads the code.
  if (kept.length > 0) process.exitCode = 1;
} else if (isMain) {
  const then = process.argv.includes('--then')
    ? process.argv[process.argv.indexOf('--then') + 1]
    : undefined;
  // The package manager running this lifecycle script runs the next one: its
  // script through this Node, or its own executable.
  const manager = process.env.npm_execpath;
  const [command, args] = !manager
    ? ['pnpm', ['run', then ?? '']]
    : /\.[cm]?js$/.test(manager)
      ? [process.execPath, [manager, 'run', then ?? '']]
      : [manager, ['run', then ?? '']];
  const runNext = (/** @type {{files: number, bytes: number}} */ done) => {
    console.log(
      `Took the comments out of ${done.files} shipped file(s): ${done.bytes} bytes.`,
    );
    if (!then) return 0;
    // Ctrl-C, a stop or a closed terminal reaches the step too; this process
    // waits for it, then puts the originals back.
    const wait = () => {};
    process.on('SIGINT', wait);
    process.on('SIGTERM', wait);
    process.on('SIGHUP', wait);
    return spawnSync(command, args, {
      stdio: 'inherit',
      shell: !manager && process.platform === 'win32',
    }).status;
  };
  const {status, restored, kept} = stripThen(PACKAGE_DIR, runNext);
  if (status !== 0) {
    console.error(
      `${then} failed, so the pack stopped; put the comments back in ${restored} file(s).`,
    );
    reportKept(kept);
    process.exitCode = status;
  }
}
