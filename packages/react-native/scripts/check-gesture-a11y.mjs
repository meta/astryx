#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

// Gesture accessibility (docs/architecture/gesture-accessibility.md): every file that registers a gesture-only handler
// also declares the accessible alternative that runs the same thing. Run by `npm run check:gesture-a11y` (library and
// platform) and `npm run platform:check:gesture-a11y` (the platform scope alone), steps of `verify` / `platform:verify`.
//
// Triggers (comments blanked first, so a trigger named in prose is not a registration; a word in a string is not one):
//   JavaScript (src/**, platform/src/**; not tests, examples, typecheck or contract files):
//     `PanResponder.create(`, `Gesture.Pan|Pinch|LongPress|Rotation|Fling(`, `useDragOwner(`,
//     `onMoveShouldSetResponder`, `onResponderMove`, and `onLongPress` given a handler of the file's own (an inline
//     function or a local identifier) — forwarding another object's `onLongPress` (`onLongPress={tooltip.onLongPress}`)
//     registers nothing; the file that made the handler is where the alternative is declared.
//   iOS (platform/ios/**/*.mm, Tests excluded): a UIPan/UIPinch/UILongPress/UIRotation/UISwipe/UIScreenEdgePan gesture
//     recognizer or a UIDragInteraction allocated, a UIGestureRecognizer subclass declared, a `touchesBegan:` override.
//   Android (platform/android/src/**/*.kt, tests excluded): `GestureDetector(`, `ScaleGestureDetector(`,
//     `override fun onTouchEvent`, `override fun onInterceptTouchEvent`, `setOnLongClickListener`, `startDragAndDrop(`.
//
// A file with a trigger passes when it declares an alternative:
//   JavaScript: `accessibilityActions` or `onAccessibilityAction`;
//   iOS: `accessibilityCustomActions`, or `accessibilityActions` (React Native builds the custom actions on a component
//     view from that prop — the file says so);
//   Android: `addAction(`, `AccessibilityActionCompat`, `setAccessibilityDelegate`, or `accessibilityActions`;
// Known limit: the blanker reads `'`, `"` and backticks as string delimiters, so a regex literal holding an unpaired
// quote (`/'/`) blanks the rest of that file as a string (a trigger after it is missed; an alternative after it still
// counts because justifications are read from the raw source). None of the package's gesture files has one.
// or carries one `a11y-alternative: <what>` comment (any comment syntax) naming the visible control or the system path;
// or is listed in scripts/gesture-a11y-allowlist.json with a one-sentence reason (a true exception). An allowlist entry
// whose file no longer has a trigger fails: the list stays true. Failures name file:line, the trigger and the fix.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const PACKAGE_ROOT = path.resolve(here, '..');
export const ALLOWLIST_PATH = path.join(PACKAGE_ROOT, 'scripts', 'gesture-a11y-allowlist.json');

export const JUSTIFICATION = /a11y-alternative:[ \t]*\S/;

/** The JavaScript triggers (library and platform scopes). */
function JS_TRIGGERS() {
  return [
    // Member access may wrap (`Gesture\n  .Pan()`), and a chain runs over lines (`Gesture.Tap()\n  .numberOfTaps(2)`): the
    // patterns read code, not layout.
    ['PanResponder.create(', /\bPanResponder\s*\.\s*create\s*\(/],
    ['Gesture.<kind>(', /\bGesture\s*\.\s*(Pan|Pinch|LongPress|Rotation|Fling|Hover|ForceTouch)\s*\(/],
    // A multi-tap (a double tap to zoom): `Gesture.Tap().numberOfTaps(2)`, in the same statement.
    ['Gesture.Tap() with several taps', /\bGesture\s*\.\s*Tap\s*\(\s*\)[^;]*?\.\s*numberOfTaps\s*\(\s*(?:[2-9]|\d{2,})/],
    // react-native-gesture-handler's component and worklet forms.
    ['<…GestureHandler>', /<\s*(Pan|Pinch|LongPress|Rotation|Fling|ForceTouch)GestureHandler\b/],
    ['useAnimatedGestureHandler(', /\buseAnimatedGestureHandler\s*\(/],
    ['useDragOwner(', /\buseDragOwner\s*\(/],
    ['onMoveShouldSetResponder', /\bonMoveShouldSetResponder\b/],
    ['onResponderMove', /\bonResponderMove\b/],
    // `onLongPress` given a handler of this file's own: `onLongPress={() => …}`, `onLongPress={async () => …}`,
    // `onLongPress={hold}`, `onLongPress: hold`, `onLongPress={useCallback(…)}` (any call). Not a forward of another
    // object's member (`onLongPress={tooltip.onLongPress}`) and not a destructuring or a type.
    ['onLongPress handler', /\bonLongPress\s*(?:=\s*\{|:)\s*(?:(?:async\s+)?\(\s*[^()]*\)\s*=>|(?:async\s+)?[A-Za-z_$][\w$]*\s*=>|(?:async\s+)?function\b|[A-Za-z_$][\w$]*\s*\(|[A-Za-z_$][\w$]*\s*(?:\}|,|\)|$))/m],
  ];
}

/** The scan: where the files are, which are skipped, what registers a gesture, what declares an alternative. */
export const SCOPES = {
  library: {
    roots: ['src'],
    files: /\.(ts|tsx)$/,
    skip: /(\.test\.|\.examples\.|\.typecheck\.|\.contract\.|\.additions\.|\.bench\.|\/__tests__\/|\/test\/|\.d\.ts$)/,
    triggers: JS_TRIGGERS(),
    declares: /\baccessibilityActions\b|\bonAccessibilityAction\b/,
  },
  platform: {
    roots: ['platform/src'],
    files: /\.(ts|tsx)$/,
    skip: /(\.test\.|\.examples\.|\.typecheck\.|\.contract\.|\.bench\.|\/__tests__\/|\/testing\/|\/specs\/|\.d\.ts$)/,
    triggers: JS_TRIGGERS(),
    declares: /\baccessibilityActions\b|\bonAccessibilityAction\b/,
  },
  ios: {
    roots: ['platform/ios'],
    files: /\.(mm|m)$/,
    skip: /\/Tests\/|\/tests\//,
    triggers: [
      // `[UIXGestureRecognizer alloc]` or `[UIXGestureRecognizer new]`.
      ['UIPanGestureRecognizer', /\[\s*UIPanGestureRecognizer\s+(?:alloc|new)\s*\]/],
      ['UIPinchGestureRecognizer', /\[\s*UIPinchGestureRecognizer\s+(?:alloc|new)\s*\]/],
      ['UILongPressGestureRecognizer', /\[\s*UILongPressGestureRecognizer\s+(?:alloc|new)\s*\]/],
      ['UIRotationGestureRecognizer', /\[\s*UIRotationGestureRecognizer\s+(?:alloc|new)\s*\]/],
      ['UISwipeGestureRecognizer', /\[\s*UISwipeGestureRecognizer\s+(?:alloc|new)\s*\]/],
      ['UIScreenEdgePanGestureRecognizer', /\[\s*UIScreenEdgePanGestureRecognizer\s+(?:alloc|new)\s*\]/],
      ['UIHoverGestureRecognizer', /\[\s*UIHoverGestureRecognizer\s+(?:alloc|new)\s*\]/],
      ['UIDragInteraction', /\[\s*UIDragInteraction\s+(?:alloc|new)\s*\]/],
      ['a UIGestureRecognizer subclass', /@interface\s+\w+\s*:\s*UI\w*GestureRecognizer\b/],
      ['touchesBegan:', /-\s*\(\s*void\s*\)\s*touchesBegan:/],
      ['touchesMoved:', /-\s*\(\s*void\s*\)\s*touchesMoved:/],
    ],
    declares: /\baccessibilityCustomActions\b|\baccessibilityActions\b/,
  },
  android: {
    roots: ['platform/android/src'],
    files: /\.kt$/,
    skip: /\/test\/|\/androidTest\/|Test\.kt$/,
    triggers: [
      ['GestureDetector(', /(?<![A-Za-z])GestureDetector\s*\(/],
      ['ScaleGestureDetector(', /\bScaleGestureDetector\s*\(/],
      ['onTouchEvent override', /override\s+fun\s+onTouchEvent\b/],
      ['onInterceptTouchEvent override', /override\s+fun\s+onInterceptTouchEvent\b/],
      ['dispatchTouchEvent override', /override\s+fun\s+dispatchTouchEvent\b/],
      ['setOnLongClickListener', /\bsetOnLongClickListener\b/],
      ['startDragAndDrop(', /\bstartDragAndDrop\s*\(/],
      // Compose: a pointerInput block and its gesture detectors.
      ['pointerInput {', /\bpointerInput\s*\(/],
      ['detect…Gestures', /\bdetect(?:Drag|Transform|Tap|Horizontal|Vertical)\w*Gestures\s*[({]/],
    ],
    declares: /\baddAction\s*\(|\bAccessibilityActionCompat\b|\bsetAccessibilityDelegate\b|\baccessibilityActions\b/,
  },
};


/** Blanks comments and the insides of string literals (keeping line breaks, so line numbers hold): a trigger is code, never a word. */
export function blankComments(source) {
  let out = '';
  let i = 0;
  const n = source.length;
  let quote = null;
  while (i < n) {
    const ch = source[i];
    const next = source[i + 1];
    if (quote !== null) {
      if (ch === '\\') {
        out += '  ';
        i += 2;
        continue;
      }
      if (ch === quote) {
        quote = null;
        out += ch;
      } else {
        out += ch === '\n' ? '\n' : ' ';
      }
      i += 1;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch;
      out += ch;
      i += 1;
      continue;
    }
    if (ch === '/' && next === '/') {
      while (i < n && source[i] !== '\n') {
        out += ' ';
        i += 1;
      }
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      out += '  ';
      while (i < n && !(source[i] === '*' && source[i + 1] === '/')) {
        out += source[i] === '\n' ? '\n' : ' ';
        i += 1;
      }
      out += '  ';
      i += 2;
      continue;
    }
    out += ch;
    i += 1;
  }
  return out;
}

function lineOf(text, index) {
  let line = 1;
  for (let i = 0; i < index; i += 1) if (text[i] === '\n') line += 1;
  return line;
}

/** The triggers a file's code registers: [{name, line}], first occurrence of each. */
export function triggersIn(code, triggers) {
  const found = [];
  for (const [name, pattern] of triggers) {
    const match = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`).exec(code);
    if (match) found.push({name, line: lineOf(code, match.index)});
  }
  return found;
}

function walk(dir, files, skip, out) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'build') continue;
      walk(full, files, skip, out);
    } else if (files.test(entry.name) && !skip.test(`/${full.split(path.sep).join('/')}`)) {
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
    if (typeof entry.path !== 'string' || entry.path.length === 0) problems.push(`allowlist: an entry has no "path"`);
    if (typeof entry.reason !== 'string' || entry.reason.trim().split(/\s+/).length < 6 || !/[.!]$/.test(entry.reason.trim())) {
      problems.push(`allowlist: "${entry.path}" needs a one-sentence reason (at least six words, ending in a full stop)`);
    }
  }
  return {entries, problems};
}

/**
 * Checks the named scopes under `root`. Returns {failures: string[], scanned: number, triggered: string[]}.
 * `allowlist` is {entries: [{path, reason}]} with paths relative to `root`.
 */
export function check({root = PACKAGE_ROOT, scopes = Object.keys(SCOPES), allowlist} = {}) {
  const list = allowlist ?? readAllowlist();
  const failures = [...(list.problems ?? [])];
  const allowed = new Map(list.entries.map(entry => [entry.path, entry.reason]));
  const seenAllowed = new Set();
  const triggered = [];
  let scanned = 0;
  for (const scopeName of scopes) {
    const scope = SCOPES[scopeName];
    if (scope === undefined) throw new Error(`check-gesture-a11y: unknown scope "${scopeName}"`);
    const files = [];
    for (const dir of scope.roots) walk(path.join(root, dir), scope.files, scope.skip, files);
    for (const file of files.sort()) {
      scanned += 1;
      const relative = path.relative(root, file).split(path.sep).join('/');
      const source = fs.readFileSync(file, 'utf8');
      const code = blankComments(source);
      const hits = triggersIn(code, scope.triggers);
      if (hits.length === 0) continue;
      triggered.push(relative);
      if (allowed.has(relative)) {
        seenAllowed.add(relative);
        continue;
      }
      if (scope.declares.test(code) || JUSTIFICATION.test(source)) continue;
      for (const hit of hits) {
        failures.push(`${relative}:${hit.line}: ${hit.name} registers a gesture, and the file declares no accessible alternative — add accessibilityActions/onAccessibilityAction (iOS: accessibilityCustomActions; Android: an AccessibilityActionCompat) running the same handler, or one "a11y-alternative: <visible control or system path>" comment, or list it in scripts/gesture-a11y-allowlist.json with a reason.`);
      }
    }
  }
  for (const [relative] of allowed) {
    const inScope = scopes.some(name => SCOPES[name].roots.some(dir => relative.startsWith(`${dir}/`)));
    if (inScope && !seenAllowed.has(relative)) {
      failures.push(`scripts/gesture-a11y-allowlist.json: "${relative}" registers no gesture (or is gone) — remove the entry.`);
    }
  }
  return {failures, scanned, triggered};
}

function main(argv) {
  const scopeArg = argv.find(arg => arg.startsWith('--scope='));
  const scopes = scopeArg ? scopeArg.slice('--scope='.length).split(',') : Object.keys(SCOPES);
  const quiet = argv.includes('--quiet');
  const result = check({scopes});
  if (result.failures.length > 0) {
    console.error(`check-gesture-a11y: ${result.failures.length} problem(s)`);
    for (const failure of result.failures) console.error(`  ${failure}`);
    process.exit(1);
  }
  if (!quiet) console.log(`check-gesture-a11y: ok (${result.scanned} files, ${result.triggered.length} register a gesture, each with an alternative; scopes ${scopes.join(', ')})`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
