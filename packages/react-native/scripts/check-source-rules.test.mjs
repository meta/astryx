// Copyright (c) Meta Platforms, Inc. and affiliates.

// check-source-rules.mjs: the text rules read code, not layout — a construct a formatter wraps over lines is found as in
// its one-line form, and the import filters take either quote style.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {createRequire} from 'node:module';
import {checkSeamImports, patternFindings, pressEventReadFindings, SHIM_RULES, stripComments} from './check-source-rules.mjs';

const ts = createRequire(import.meta.url)('typescript');

const RULES = [
  ['AccessibilityInfo.', /\bAccessibilityInfo\s*\./],
  ['crypto global', SHIM_RULES[0][1]],
  ['redirect mode', SHIM_RULES[1][1]],
];

test('patternFindings: one finding per line and rule, at the line where the match starts, wrapped or not', () => {
  const oneLine = "AccessibilityInfo.announce(a); AccessibilityInfo.announce(b);\nfetch(u, {redirect: 'manual'});\nconst id = crypto.randomUUID();\n";
  const wrapped = 'AccessibilityInfo\n  .announce(a);\nfetch(u, {\n  redirect:\n    "manual",\n});\nconst id = crypto\n  .randomUUID();\n';
  assert.deepEqual(patternFindings(oneLine, RULES), [[1, 'AccessibilityInfo.'], [2, 'redirect mode'], [3, 'crypto global']]);
  assert.deepEqual(patternFindings(wrapped, RULES), [[1, 'AccessibilityInfo.'], [4, 'redirect mode'], [7, 'crypto global']]);
  // Comments are not code.
  assert.deepEqual(patternFindings(stripComments('// AccessibilityInfo.announce\n/* crypto.subtle */\n', false), RULES), []);
});

test('checkSeamImports reads a root import in either quote style, wrapped over lines', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-source-rules-'));
  fs.writeFileSync(path.join(root, 'single.ts'), "import {\n  useHost,\n  Button,\n} from '@astryxdesign/react-native';\n");
  fs.writeFileSync(path.join(root, 'double.ts'), 'import {useHost} from "@astryxdesign/react-native";\n');
  const findings = checkSeamImports(root, ['.'], new Set(['useHost']));
  assert.deepEqual(findings.map(finding => finding.split(' R7 ')[0]).sort(), ['double.ts:1:', 'single.ts:1:']);
});

test('pressEventReadFindings: a Pressable whose inline onPress takes its event needs its own onAccessibilityTap', () => {
  const parse = text => ts.createSourceFile('x.tsx', text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const reads = '<Pressable\n  onPress={event => step(event.nativeEvent.locationX)}\n/>;\n<AnimatedPressable onPress={function (e) { go(e.nativeEvent.pageX); }} />;\n';
  assert.deepEqual(pressEventReadFindings(parse(reads)), [1, 4]);
  const answers = '<Pressable onPress={event => step(event.nativeEvent.locationX)} onAccessibilityTap={() => go(1)} />;\n<Pressable onPress={event => step(event)} {...(off ? null : {onAccessibilityTap: forward})} />;\n';
  assert.deepEqual(pressEventReadFindings(parse(answers)), []);
  const none = '<Pressable onPress={() => go(1)} />;\n<Pressable onPress={onPress} />;\n<View onPress={e => e} />;\n';
  assert.deepEqual(pressEventReadFindings(parse(none)), []);
});
