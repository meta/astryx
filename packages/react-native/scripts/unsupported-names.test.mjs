// Copyright (c) Meta Platforms, Inc. and affiliates.

// The names this package does not take (scripts/unsupported-names.json), checked against its types and source:
// every one is a type error (an unknown member, a call form a method does not take, a value its member does not take, a
// missing export, a name that is no type) while the type or module it is checked on compiles; no listed package entry
// exists; platform/src/unsupportedNames.generated.ts carries exactly the names the list marks as reported; and each
// type those names belong to is read through platform/src/unsupportedNames.ts, so passing one at runtime reports in
// development. Run: node --test scripts/unsupported-names.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import test from 'node:test';

import {PACKAGE, label, readList, typeCheck} from './unsupported-names-probe.mjs';

const require = createRequire(path.join(PACKAGE, 'package.json'));
const LIST = readList();

test('every listed name is a type error on a type or module that compiles', () => {
  const typed = LIST.filter(entry => entry.kind !== 'entry');
  const diagnostics = typeCheck(typed);
  const wrong = typed.flatMap((entry, index) => {
    const {owner, use} = diagnostics[index];
    if (owner.length) return [`${entry.kind} ${label(entry)}: its owner does not compile: ${owner.join('; ')}`];
    return use.length ? [] : [`${entry.kind} ${label(entry)}: accepted`];
  });
  assert.deepEqual(wrong, []);
});

test('no listed package entry is an entry', () => {
  const exports = JSON.parse(fs.readFileSync(path.join(PACKAGE, 'package.json'), 'utf8')).exports;
  for (const entry of LIST.filter(item => item.kind === 'entry')) assert.equal(Object.hasOwn(exports, entry.name), false, entry.name);
});

/** The value of an object literal of strings, arrays and null (what the generated tables hold). */
function literal(ts, node) {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  if (node.kind === ts.SyntaxKind.NullKeyword) return null;
  if (ts.isArrayLiteralExpression(node)) return node.elements.map(element => literal(ts, element));
  if (ts.isObjectLiteralExpression(node)) {
    return Object.fromEntries(node.properties.map(property => [ts.isStringLiteral(property.name) ? property.name.text : property.name.getText(), literal(ts, property.initializer)]));
  }
  throw new Error(`unsupportedNames.generated.ts: ${ts.SyntaxKind[node.kind]} is no table value`);
}

/** The two tables of platform/src/unsupportedNames.generated.ts, as values. */
function generatedTables() {
  const ts = require('typescript');
  const file = path.join(PACKAGE, 'platform/src/unsupportedNames.generated.ts');
  const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  const tables = {};
  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      tables[declaration.name.getText(source)] = literal(ts, declaration.initializer);
    }
  }
  return tables;
}

test('the runtime table carries exactly the names the list marks as reported', () => {
  const members = {};
  const values = {};
  for (const entry of LIST.filter(item => item.runtime === 'reported')) {
    if (entry.kind === 'member') (members[entry.owner] ??= {})[entry.name] = entry.instead ?? null;
    if (entry.kind === 'value') ((values[entry.owner] ??= {})[entry.name] ??= []).push(entry.value);
  }
  const tables = generatedTables();
  assert.deepEqual(tables.UNSUPPORTED_MEMBERS, members);
  assert.deepEqual(tables.UNSUPPORTED_VALUES, values);
});

test('each type with reported names is read through the reporter in the package source', () => {
  const sources = [];
  const walk = dir => {
    for (const item of fs.readdirSync(dir, {withFileTypes: true})) {
      const full = path.join(dir, item.name);
      if (item.isDirectory()) {
        if (item.name !== 'node_modules') walk(full);
      } else if (/\.tsx?$/.test(item.name) && !/\.test\.tsx?$/.test(item.name)) sources.push(fs.readFileSync(full, 'utf8'));
    }
  };
  walk(path.join(PACKAGE, 'src'));
  walk(path.join(PACKAGE, 'platform/src'));
  const all = sources.join('\n');
  const reported = LIST.filter(entry => entry.runtime === 'reported');
  const call = kind => (kind === 'value' ? 'reportUnsupportedValues' : 'reportUnsupportedNames');
  // The type is named in the call's arguments (the call may choose between two types).
  const unread = [...new Set(reported.map(entry => `${call(entry.kind)} ${entry.owner}`))].filter(key => {
    const [name, owner] = key.split(' ');
    return !new RegExp(`\\b${name}\\([^;]*'${owner}'`).test(all);
  });
  assert.ok(reported.length > 0);
  assert.deepEqual(unread, []);
});

test('what to use instead reads as an instruction for this package', () => {
  for (const entry of LIST) {
    if (entry.instead === undefined) continue;
    assert.match(entry.instead, /[.!?]$/, label(entry));
    // No word of a removal: the package reads as it is (the words are joined so this file carries none of them).
    assert.doesNotMatch(entry.instead, new RegExp(`\\b(?:${['depre', 'cated?'].join('')}|[Rr]emoved in)\\b`), label(entry));
  }
});
