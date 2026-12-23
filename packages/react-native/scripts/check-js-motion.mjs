#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

// Motion stays off the JavaScript thread so it stays smooth (docs/architecture/rn-library.md "Motion runs on the UI
// thread"). Gesture-driven and animated motion
// never runs frame by frame in JS: it runs on the UI thread (native hosts and recognizers, the native spring driver,
// Animated with the native driver, worklets); JS sets targets and receives settled events. This check fails on the
// JS-driven motion patterns in library and platform components. Run by `npm run check:js-motion`, a step of `check:source`.
//
// Patterns (comments and strings blanked first; src/**, platform/src/**; not tests, examples, typecheck or contract files):
//   native-driver-off   `useNativeDriver:` whose value is `false`, contains `false` (`Platform.select({…, default: false})`),
//                       or is a local constant the same file declares as `false`.
//   animated-no-driver  `Animated.timing|spring|decay|event(…, {…})` whose config literal has no `useNativeDriver` (the
//                       default is the JS driver). A config that is not an object literal is not judged here.
//   move-handler-state  inside a gesture move handler's body — `onPanResponderMove`, `onResponderMove`, `onScroll`,
//                       `onGestureEvent`, `onTouchMove`, `onMouseMove`, a gesture-handler `.onUpdate(` / `.onChange(` —
//                       a React state setter (`setX(`), `setState(`, `setOptions(`, `dispatch(`, `forceUpdate(`,
//                       or an `Animated.Value` written from JS (`.setValue(`, `.setOffset(`): a JS-computed position
//                       per move. An `Animated.event` with the native driver is the UI-thread way and passes.
//   animated-event-listener  an `Animated.event` whose JS `listener` writes state: JS work on every frame beside the
//                       native driver.
//   raf-loop            a function that calls `requestAnimationFrame(` with itself (a frame loop): layout or style
//                       driven from JS each frame.
//   Handler shapes followed: `onX: fn`, `onX = fn`, `onX={fn}`, `onX() {}`, `useCallback(fn)` / `React.useCallback(fn)` /
//   `useMemo(() => fn)`, and a bare identifier defined in the same file (`const onScroll = …`, `function onMove`).
//
// A file with a hit passes only through scripts/js-motion-allowlist.json: an entry per file — or per declaration of a
// file (`within`: the name of a `const`/`let`/`var` or `function` declaration the file makes; a hit outside it is not
// covered; `block` may describe it for the reader) — with the pattern names it is allowed and a one-sentence reason a
// reviewer accepted (seeded from the motion audit; entries come off as offenders are fixed). An entry whose file (or
// declaration) no longer has that pattern fails: the list stays true. Entries never name line numbers, so a re-format
// moves nothing. Failures name file:line, the pattern and the fix.
//
// The scan reads code, not layout: a construct split over lines, wrapped arguments, trailing commas, unparenthesized
// arrow parameters and either quote style give the same hits as the one-line form.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

import {blankComments, PACKAGE_ROOT} from './check-gesture-a11y.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
export const ALLOWLIST_PATH = path.join(PACKAGE_ROOT, 'scripts', 'js-motion-allowlist.json');

export const PATTERNS = ['native-driver-off', 'animated-no-driver', 'move-handler-state', 'animated-event-listener', 'raf-loop'];

export const SCOPES = {
  library: {roots: ['src'], files: /\.(ts|tsx|js|jsx)$/, skip: /(\.test\.|\.typecheck\.|\.contract\.|\.fixtures?\.|__tests__|\/examples?\/|\.generated\.|\.d\.ts$)/},
  platform: {roots: ['platform/src'], files: /\.(ts|tsx|js|jsx)$/, skip: /(\.test\.|\.typecheck\.|\.contract\.|\.fixtures?\.|__tests__|\/examples?\/|\.generated\.|\.d\.ts$)/},
};

const MOVE_HANDLERS = ['onPanResponderMove', 'onResponderMove', 'onScroll', 'onGestureEvent', 'onTouchMove', 'onMouseMove'];
const GESTURE_METHODS = ['onUpdate', 'onChange'];
// React state setters (`setX(`), navigation's setOptions, a reducer dispatch, forceUpdate, and an Animated.Value written
// from JS. Not the timers (`setTimeout`, `setInterval`, `setImmediate`): scheduling is not a state write.
const STATE_WRITES = /\b(?!setTimeout\b|setInterval\b|setImmediate\b)(set[A-Z]\w*|setState|setOptions|dispatch|forceUpdate)\s*\(|\.(setValue|setOffset)\s*\(/g;

function lineOf(text, index) {
  let line = 1;
  for (let i = 0; i < index; i++) if (text.charCodeAt(i) === 10) line += 1;
  return line;
}

/** The index just past the bracket that closes the one opening at `open` (`(`, `{` or `[`), or -1. */
function closeOf(code, open) {
  const pairs = {'(': ')', '{': '}', '[': ']'};
  const want = pairs[code[open]];
  if (!want) return -1;
  let depth = 0;
  for (let i = open; i < code.length; i++) {
    const ch = code[i];
    if (ch === '(' || ch === '{' || ch === '[') depth += 1;
    else if (ch === ')' || ch === '}' || ch === ']') {
      depth -= 1;
      if (depth === 0) return ch === want ? i + 1 : -1;
    }
  }
  return -1;
}

/** The arguments of a call whose `(` is at `open`, split at depth-0 commas (trimmed), with the index where each trimmed text starts. */
function argumentsOf(code, open) {
  const end = closeOf(code, open);
  if (end < 0) return [];
  const inner = code.slice(open + 1, end - 1);
  const args = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (ch === '(' || ch === '{' || ch === '[') depth += 1;
    else if (ch === ')' || ch === '}' || ch === ']') depth -= 1;
    else if (ch === ',' && depth === 0) {
      args.push(trimmed(inner.slice(start, i), open + 1 + start));
      start = i + 1;
    }
  }
  // A trailing comma (`f(a, b,)`) leaves an empty tail: no argument.
  if (inner.slice(start).trim()) args.push(trimmed(inner.slice(start), open + 1 + start));
  return args;
}

/** `raw` (found at `index`) trimmed, with the index of its first non-space character. */
function trimmed(raw, index) {
  const lead = raw.length - raw.trimStart().length;
  return {text: raw.trim(), index: index + lead};
}

/** The value expression after `key:` at `index` (up to the depth-0 `,` or the closing `}` of the object). */
function valueAfter(code, index) {
  let depth = 0;
  for (let i = index; i < code.length; i++) {
    const ch = code[i];
    if (ch === '(' || ch === '{' || ch === '[') depth += 1;
    else if (ch === ')' || ch === '}' || ch === ']') {
      if (depth === 0) return code.slice(index, i);
      depth -= 1;
    } else if (ch === ',' && depth === 0) return code.slice(index, i);
  }
  return code.slice(index);
}

/**
 * An expression body starting at `index`: up to the depth-0 `,`, `;` or closing bracket. A line break does not end it:
 * a formatter wraps a long expression body (`e =>\n  a ? setX(1) : setY(2)`) over lines.
 */
function expressionAfter(code, index) {
  let depth = 0;
  for (let i = index; i < code.length; i++) {
    const ch = code[i];
    if (ch === '(' || ch === '{' || ch === '[') depth += 1;
    else if (ch === ')' || ch === '}' || ch === ']') {
      if (depth === 0) return code.slice(index, i);
      depth -= 1;
    } else if ((ch === ',' || ch === ';') && depth === 0) return code.slice(index, i);
  }
  return code.slice(index);
}

/**
 * The body of the function at `index`: an arrow or `function` expression; one wrapped in `useCallback(` /
 * `React.useCallback(` / `useMemo(() => fn)` (the library's idiomatic handler shape); or a bare identifier whose
 * `const|let|var|function` definition in the same file is one of those. As text with its index, or null.
 */
function functionBodyAt(code, index, depth = 0) {
  if (depth > 3) return null;
  const rest = code.slice(index);
  const wrapped = /^\s*(?:React\s*\.\s*)?(useCallback|useMemo|useEvent|useStableCallback)\s*\(/.exec(rest);
  if (wrapped) {
    const open = index + wrapped[0].length - 1;
    const args = argumentsOf(code, open);
    if (!args[0]) return null;
    if (wrapped[1] === 'useMemo') {
      // useMemo(() => handler, deps): the handler is the factory's returned expression.
      const factory = functionBodyAt(code, args[0].index, depth + 1);
      if (!factory) return null;
      const returned = /^\s*\{?\s*(?:return\s+)?/.exec(factory.text);
      return functionBodyAt(code, factory.index + (returned ? returned[0].length : 0), depth + 1) ?? factory;
    }
    return functionBodyAt(code, args[0].index, depth + 1);
  }
  const identifier = /^\s*([A-Za-z_$][\w$]*)\s*(?=[,;)}\n]|$)/.exec(rest);
  if (identifier && !/^(true|false|null|undefined)$/.test(identifier[1])) {
    const definition = definitionOf(code, identifier[1]);
    return definition === null ? null : functionBodyAt(code, definition, depth + 1);
  }
  const arrow = /^\s*(?:async\s*)?(?:\([^)]*\)|[\w$]+)\s*(?::\s*[^=]+?)?\s*=>\s*/.exec(rest);
  if (arrow) {
    const bodyStart = index + arrow[0].length;
    if (code[bodyStart] === '{') {
      const end = closeOf(code, bodyStart);
      return end < 0 ? null : {text: code.slice(bodyStart, end), index: bodyStart};
    }
    return {text: expressionAfter(code, bodyStart), index: bodyStart};
  }
  const fn = /^\s*(?:async\s*)?function\b[^(]*\([^)]*\)\s*(?::\s*[^{]+)?\s*\{/.exec(rest);
  if (fn) {
    const bodyStart = index + fn[0].length - 1;
    const end = closeOf(code, bodyStart);
    return end < 0 ? null : {text: code.slice(bodyStart, end), index: bodyStart};
  }
  return null;
}

/** Where `name` is defined in the file as a value (`const|let|var name =` → the value's index; `function name(` → its start), or null. */
function definitionOf(code, name) {
  const variable = new RegExp(`\\b(?:const|let|var)\\s+${name}\\s*(?::[^=]+?)?=\\s*(?!=)`).exec(code);
  if (variable) return variable.index + variable[0].length;
  const fn = new RegExp(`\\bfunction\\s+${name}\\s*\\(`).exec(code);
  return fn ? fn.index : null;
}

/** Local constants the file declares as `false` (`const NATIVE_DRIVER = false;`). */
function falseConstants(code) {
  const names = new Set();
  for (const match of code.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::\s*[\w\s|]+?)?\s*=\s*false\b/g)) names.add(match[1]);
  return names;
}

/**
 * Where each declaration named `name` sits in the file's blanked code: [{from, to}] (indexes). A `const|let|var name =`
 * runs to the end of its value (the depth-0 `;` or `,`, or the bracket that closes around it); a `function name(` runs
 * to the end of its body. Brackets, not lines, bound it.
 */
export function declarationsOf(code, name) {
  const out = [];
  const escaped = name.replace(/[$]/g, '\\$&');
  for (const match of code.matchAll(new RegExp(`\\b(?:const|let|var)\\s+${escaped}\\s*(?::[^=]+?)?=\\s*(?!=)`, 'g'))) {
    const start = match.index + match[0].length;
    out.push({from: match.index, to: start + valueEnd(code, start)});
  }
  for (const match of code.matchAll(new RegExp(`\\bfunction\\s*\\*?\\s*${escaped}\\s*[<(]`, 'g'))) {
    const body = functionBodyAt(code, match.index);
    if (body) out.push({from: match.index, to: body.index + body.text.length});
  }
  return out;
}

/** The length of the value starting at `index`: up to the depth-0 `,` or `;`, or the bracket that closes around it. */
function valueEnd(code, index) {
  let depth = 0;
  for (let i = index; i < code.length; i++) {
    const ch = code[i];
    if (ch === '(' || ch === '{' || ch === '[') depth += 1;
    else if (ch === ')' || ch === '}' || ch === ']') {
      if (depth === 0) return i - index;
      depth -= 1;
    } else if ((ch === ',' || ch === ';') && depth === 0) return i - index;
  }
  return code.length - index;
}

/** Every hit in one file's blanked code: [{pattern, index, line, detail}]. */
export function hitsIn(code) {
  const hits = [];
  const falses = falseConstants(code);

  // native-driver-off
  for (const match of code.matchAll(/\buseNativeDriver\s*:/g)) {
    const value = valueAfter(code, match.index + match[0].length).trim();
    if (/\bfalse\b/.test(value) || falses.has(value)) hits.push({pattern: 'native-driver-off', index: match.index, line: lineOf(code, match.index), detail: `useNativeDriver: ${value.replace(/\s+/g, ' ').trim()}`});
  }

  // animated-no-driver
  for (const match of code.matchAll(/\bAnimated\s*\.\s*(timing|spring|decay|event)\s*\(/g)) {
    const open = match.index + match[0].length - 1;
    const args = argumentsOf(code, open);
    const config = args[1];
    if (!config || !config.text.startsWith('{')) continue; // not an object literal: not judged here
    if (!/\buseNativeDriver\s*:/.test(config.text)) hits.push({pattern: 'animated-no-driver', index: match.index, line: lineOf(code, match.index), detail: `Animated.${match[1]} with no useNativeDriver (the JS driver by default)`});
  }

  // move-handler-state
  const handlerStarts = [];
  for (const name of MOVE_HANDLERS) {
    // `onX: fn`, `onX = fn`, `onX={fn}` (JSX), and the object-method shorthand `onX(args) { … }`.
    for (const match of code.matchAll(new RegExp(`\\b${name}\\s*[:=]\\s*(?:\\{\\s*)?`, 'g'))) {
      const at = match.index + match[0].length;
      const body = functionBodyAt(code, at);
      if (body) handlerStarts.push({name, ...body});
    }
    for (const match of code.matchAll(new RegExp(`\\b${name}\\s*\\([^)]*\\)\\s*(?::\\s*[^{]+?)?\\s*\\{`, 'g'))) {
      const bodyStart = match.index + match[0].length - 1;
      const end = closeOf(code, bodyStart);
      if (end > 0) handlerStarts.push({name, text: code.slice(bodyStart, end), index: bodyStart});
    }
  }
  for (const name of GESTURE_METHODS) {
    for (const match of code.matchAll(new RegExp(`\\.${name}\\s*\\(`, 'g'))) {
      const at = match.index + match[0].length;
      const body = functionBodyAt(code, at);
      if (body) handlerStarts.push({name, ...body});
    }
  }
  for (const handler of handlerStarts) {
    for (const write of handler.text.matchAll(STATE_WRITES)) {
      const what = handler.name === 'onScroll' ? 'JS work on every scroll frame' : /setValue|setOffset/.test(write[0]) ? 'a JS-computed position per move' : 'a render per gesture move';
      hits.push({pattern: 'move-handler-state', index: handler.index + write.index, line: lineOf(code, handler.index + write.index), detail: `${write[0].trim()} inside ${handler.name} (${what})`});
    }
  }

  // animated-event-listener: Animated.event's JS `listener` that writes state runs on every frame too.
  for (const match of code.matchAll(/\bAnimated\s*\.\s*event\s*\(/g)) {
    const open = match.index + match[0].length - 1;
    const config = argumentsOf(code, open)[1];
    if (!config || !config.text.startsWith('{')) continue;
    const listener = /\blistener\s*:\s*/.exec(config.text);
    if (!listener) continue;
    const body = functionBodyAt(code, config.index + listener.index + listener[0].length);
    if (!body) continue;
    for (const write of body.text.matchAll(STATE_WRITES)) {
      hits.push({pattern: 'animated-event-listener', index: body.index + write.index, line: lineOf(code, body.index + write.index), detail: `${write[0].trim()} inside an Animated.event listener (JS work on every frame beside the native driver)`});
    }
  }

  // raf-loop: a function named F whose body calls requestAnimationFrame(F)
  for (const match of code.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?=(?:async\s*)?(?:\(|[\w$]+\s*=>|function\b))/g)) {
    const name = match[1];
    const body = functionBodyAt(code, match.index + match[0].length);
    if (body && new RegExp(`\\brequestAnimationFrame\\s*\\(\\s*${name}\\s*,?\\s*\\)`).test(body.text)) hits.push({pattern: 'raf-loop', index: match.index, line: lineOf(code, match.index), detail: `${name} schedules itself with requestAnimationFrame (a JS frame loop)`});
  }
  for (const match of code.matchAll(/\bfunction\s+([A-Za-z_$][\w$]*)\s*\(/g)) {
    const name = match[1];
    const body = functionBodyAt(code, match.index);
    if (body && new RegExp(`\\brequestAnimationFrame\\s*\\(\\s*${name}\\s*,?\\s*\\)`).test(body.text)) hits.push({pattern: 'raf-loop', index: match.index, line: lineOf(code, match.index), detail: `${name} schedules itself with requestAnimationFrame (a JS frame loop)`});
  }

  // One handler body can be reached twice (its `const` definition and the place it is passed): one hit per place in the
  // code (its index, not its line: two writes a formatter splits over two lines were two writes before) and detail.
  const unique = new Map();
  for (const hit of hits) unique.set(`${hit.pattern}@${hit.index}@${hit.detail}`, hit);
  return [...unique.values()].sort((a, b) => a.index - b.index);
}

function walk(dir, files, skip, out) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules') walk(full, files, skip, out);
    } else if (files.test(entry.name) && !skip.test(full.split(path.sep).join('/'))) {
      out.push(full);
    }
  }
  return out;
}

export function readAllowlist(file = ALLOWLIST_PATH) {
  const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
  const entries = Array.isArray(parsed.entries) ? parsed.entries : [];
  const problems = [];
  for (const entry of entries) {
    if (typeof entry.path !== 'string' || entry.path.length === 0) problems.push('allowlist: an entry has no "path"');
    // An entry may cover one declaration of the file instead of the whole file: `within` names it (a hit outside it is
    // not covered), and `block` may describe it. Never line numbers: a re-format would move them off their hits.
    if (entry.lines !== undefined) problems.push(`allowlist: "${entry.path}" "lines" is not a key: name the declaration the hits sit in with "within"`);
    if (entry.within !== undefined && !(typeof entry.within === 'string' && /^[A-Za-z_$][\w$]*$/.test(entry.within))) problems.push(`allowlist: "${entry.path}" "within" must be the name of a declaration in the file`);
    if (entry.block !== undefined && entry.within === undefined) problems.push(`allowlist: "${entry.path}" "block" describes a declaration: name it with "within"`);
    if (entry.block !== undefined && (typeof entry.block !== 'string' || !entry.block)) problems.push(`allowlist: "${entry.path}" "block" must describe the declaration`);
    if (!Array.isArray(entry.patterns) || entry.patterns.length === 0 || entry.patterns.some(name => !PATTERNS.includes(name))) {
      problems.push(`allowlist: "${entry.path}" needs "patterns": a non-empty list from ${PATTERNS.join(', ')}`);
    }
    if (typeof entry.reason !== 'string' || entry.reason.trim().split(/\s+/).length < 6 || !/[.!]$/.test(entry.reason.trim())) {
      problems.push(`allowlist: "${entry.path}" needs a one-sentence reason (at least six words, ending in a full stop)`);
    }
  }
  return {entries, problems};
}

const FIX = {
  'native-driver-off': 'drive it on the UI thread (useNativeDriver: true, or a native host / the native spring driver); a layout property that the native driver cannot animate moves to a transform, or to native',
  'animated-no-driver': 'pass useNativeDriver: true (or move the motion to a native host)',
  'move-handler-state': 'let the gesture drive an Animated.event with the native driver, a native recognizer or a worklet; JS sets targets and reads the settled value',
  'animated-event-listener': 'let the native driver carry the value; read it once at rest (a settled event) instead of a state write per frame',
  'raf-loop': 'replace the frame loop with an Animated/native driver animation or a native host; JS never steps a frame',
};

/**
 * Checks the named scopes under `root`. Returns {failures: string[], scanned: number, hits: [{path, pattern, line, detail}]}.
 * `allowlist` is {entries: [{path, within?, block?, patterns, reason}]} with paths relative to `root`.
 */
export function check({root = PACKAGE_ROOT, scopes = Object.keys(SCOPES), allowlist} = {}) {
  const list = allowlist ?? readAllowlist();
  const failures = [...(list.problems ?? [])];
  // Several entries may name one file (whole-file, or declarations): a hit is covered by the first entry whose patterns
  // name it and whose declaration (when scoped) contains it; every entry's every pattern must be used by some hit (the
  // list stays true). An entry with a shape problem (readAllowlist reported it) covers nothing and is not checked for
  // use: the report is the named problem, never a crash on its missing fields.
  const wellFormed = entry => entry.lines === undefined && (entry.within === undefined || (typeof entry.within === 'string' && /^[A-Za-z_$][\w$]*$/.test(entry.within))) && (entry.block === undefined || entry.within !== undefined);
  const entries = list.entries.filter(wellFormed).map(entry => ({...entry, patterns: new Set(entry.patterns ?? []), used: new Set()}));
  const covering = (relative, code, hit) => entries.find(entry => entry.path === relative && entry.patterns.has(hit.pattern) && (entry.within === undefined || declarationsOf(code, entry.within).some(({from, to}) => hit.index >= from && hit.index < to)));
  const all = [];
  let scanned = 0;
  for (const scopeName of scopes) {
    const scope = SCOPES[scopeName];
    if (scope === undefined) throw new Error(`check-js-motion: unknown scope "${scopeName}"`);
    const files = [];
    for (const dir of scope.roots) walk(path.join(root, dir), scope.files, scope.skip, files);
    for (const file of files.sort()) {
      scanned += 1;
      const relative = path.relative(root, file).split(path.sep).join('/');
      const code = blankComments(fs.readFileSync(file, 'utf8'));
      for (const hit of hitsIn(code)) {
        all.push({path: relative, ...hit});
        const entry = covering(relative, code, hit);
        if (entry) {
          entry.used.add(hit.pattern);
          continue;
        }
        failures.push(`${relative}:${hit.line}: ${hit.pattern} — ${hit.detail}. Motion runs on the UI thread, never frame by frame in JS: ${FIX[hit.pattern]}; a true exception goes in scripts/js-motion-allowlist.json with its reason.`);
      }
    }
  }
  for (const entry of entries) {
    const inScope = scopes.some(name => SCOPES[name].roots.some(dir => entry.path.startsWith(`${dir}/`)));
    if (!inScope) continue;
    const where = entry.within ? `"${entry.path}" (within ${entry.within}${entry.block ? `: ${entry.block}` : ''})` : `"${entry.path}"`;
    for (const pattern of entry.patterns) {
      if (!entry.used.has(pattern)) failures.push(`scripts/js-motion-allowlist.json: ${where} no longer has a ${pattern} hit${entry.within ? ' there' : ''} (or is gone) — remove that pattern from the entry, or the entry.`);
    }
  }
  return {failures, scanned, hits: all};
}

function main(argv) {
  const scopeArg = argv.find(arg => arg.startsWith('--scope='));
  const scopes = scopeArg ? scopeArg.slice('--scope='.length).split(',') : Object.keys(SCOPES);
  const list = argv.includes('--list');
  const result = check({scopes});
  if (list) for (const hit of result.hits) process.stdout.write(`${hit.path}:${hit.line}: ${hit.pattern} — ${hit.detail}\n`);
  if (result.failures.length) {
    for (const failure of result.failures) process.stderr.write(`${failure}\n`);
    process.stderr.write(`check-js-motion: ${result.failures.length} problem(s) in ${result.scanned} files\n`);
    process.exit(1);
  }
  process.stdout.write(`check-js-motion: ${result.scanned} files, ${result.hits.length} allowed hit(s), no JS-driven motion outside the allow-list\n`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
