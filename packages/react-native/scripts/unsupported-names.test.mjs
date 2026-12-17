// Copyright (c) Meta Platforms, Inc. and affiliates.

// The names this package does not take (scripts/unsupported-names.json), checked against the package's own types and
// source. Where the source still takes the names (a tree with scripts/deprecation/), every one type-checks; elsewhere every
// one is a type error (an unknown member, a call form a method does not take, a value its member does not take, a
// missing export, a name that is no type) and every package entry is absent. Each type whose props or options an app passes is read through
// platform/src/unsupportedNames.ts somewhere in the source, so passing one of its names at runtime reports in
// development. Run: node --test scripts/unsupported-names.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';

const PACKAGE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(PACKAGE, 'package.json'));
const LIST = JSON.parse(fs.readFileSync(path.join(PACKAGE, 'scripts/unsupported-names.json'), 'utf8')).names;
/** Whether this tree still takes the names. */
const TAKES = fs.existsSync(path.join(PACKAGE, 'scripts/deprecation/index.mjs'));
const PROBE = path.join(PACKAGE, 'src/__unsupported-names-probe.ts');

/** The source file of a package entry (its `types` condition). */
function entrySource(entry) {
  const exports = JSON.parse(fs.readFileSync(path.join(PACKAGE, 'package.json'), 'utf8')).exports;
  const target = exports[entry];
  const file = typeof target === 'string' ? target : target?.types ?? target?.default;
  return file ? path.join(PACKAGE, file) : null;
}

function specifier(file) {
  const relative = path.relative(path.dirname(PROBE), path.join(PACKAGE, file)).split(path.sep).join('/');
  return (relative.startsWith('.') ? relative : `./${relative}`).replace(/\.tsx?$/, '');
}

/** One entry's probe: its own lines (imports included), so a diagnostic inside them belongs to it. */
function probeLines(entry, index) {
  const alias = `T${index}`;
  const owner = entry.typeArguments ? `${alias}<${Array(entry.typeArguments).fill('any').join(', ')}>` : alias;
  const own = entry.owner && entry.file ? `import type {${entry.owner} as ${alias}} from '${specifier(entry.file)}';` : '';
  const sample = type => (type.startsWith('file:') ? `null as unknown as import('${specifier(entry.file)}').${type.slice(5)}` : type === 'never' ? 'null as never' : `null as unknown as ${type}`);
  switch (entry.kind) {
    case 'member':
      return [own, `export const k${index}: 1 extends Has<${owner}, '${entry.name}'> ? true : false = true;`];
    case 'method':
      return [own, `declare const o${index}: ${owner};`, `export const c${index} = () => o${index}.${entry.name}(${entry.sample.map(sample).join(', ')});`];
    case 'call':
      return [`import {${entry.name} as f${index}} from '${specifier(entry.file)}';`, `export const c${index} = () => f${index}(${entry.sample.map(sample).join(', ')});`];
    case 'value':
      return [own, `export const v${index}: NonNullable<${owner}['${entry.name}']> = '${entry.value}';`];
    case 'type':
      return [`import type {${entry.name} as e${index}} from '${specifier(entry.file)}';`, `export type E${index} = e${index};`];
    case 'export': {
      const from = entry.entry ? entrySource(entry.entry) : path.join(PACKAGE, entry.file);
      assert.ok(from, `${entry.entry}: no source file`);
      return [`import type {${entry.name} as e${index}} from '${specifier(path.relative(PACKAGE, from))}';`];
    }
    default:
      throw new Error(`unknown kind ${entry.kind}`);
  }
}

/** The diagnostics of the probe file, per entry index. */
function typeCheck(entries) {
  const ts = require('typescript');
  // A member of any branch of a union counts (a conditional type distributes over its type parameter).
  const lines = ['type Has<T, K extends PropertyKey> = T extends unknown ? (K extends keyof T ? 1 : 0) : 0;'];
  const owners = [-1];
  entries.forEach((entry, index) => {
    for (const line of probeLines(entry, index)) {
      lines.push(line);
      owners.push(index);
    }
  });
  const text = `${lines.join('\n')}\n`;
  const configPath = path.join(PACKAGE, 'tsconfig.json');
  const config = ts.parseJsonConfigFileContent(ts.readConfigFile(configPath, ts.sys.readFile).config, ts.sys, PACKAGE);
  const options = {...config.options, noEmit: true, noUnusedLocals: false, noUnusedParameters: false, skipLibCheck: true};
  const host = ts.createCompilerHost(options);
  const readFile = host.readFile.bind(host);
  const getSourceFile = host.getSourceFile.bind(host);
  host.readFile = file => (path.resolve(file) === PROBE ? text : readFile(file));
  host.fileExists = file => path.resolve(file) === PROBE || ts.sys.fileExists(file);
  host.getSourceFile = (file, language, onError, create) => (path.resolve(file) === PROBE ? ts.createSourceFile(file, text, language, true) : getSourceFile(file, language, onError, create));
  const program = ts.createProgram([PROBE], options, host);
  const probe = program.getSourceFile(PROBE);
  const perEntry = entries.map(() => []);
  for (const diagnostic of [...program.getSyntacticDiagnostics(probe), ...program.getSemanticDiagnostics(probe)]) {
    const line = probe.getLineAndCharacterOfPosition(diagnostic.start ?? 0).line;
    assert.notEqual(owners[line], -1, ts.flattenDiagnosticMessageText(diagnostic.messageText, ' '));
    perEntry[owners[line]].push(ts.flattenDiagnosticMessageText(diagnostic.messageText, ' '));
  }
  return perEntry;
}

const label = entry => (entry.kind === 'export' ? `${entry.entry ?? entry.file}: ${entry.name}` : entry.kind === 'value' ? `${entry.owner}.${entry.name} = '${entry.value}'` : `${entry.owner}.${entry.name}`);

test(TAKES ? 'every listed name type-checks where the source still takes it' : 'every listed name is a type error', () => {
  const typed = LIST.filter(entry => entry.kind !== 'entry');
  const diagnostics = typeCheck(typed);
  const wrong = typed.flatMap((entry, index) => {
    const errors = diagnostics[index];
    if (TAKES) return errors.length ? [`${entry.kind} ${label(entry)}: ${errors.join('; ')}`] : [];
    return errors.length ? [] : [`${entry.kind} ${label(entry)}: accepted`];
  });
  assert.deepEqual(wrong, []);
});

test(TAKES ? 'every listed package entry is an entry here' : 'no listed package entry is an entry', () => {
  const exports = JSON.parse(fs.readFileSync(path.join(PACKAGE, 'package.json'), 'utf8')).exports;
  for (const entry of LIST.filter(item => item.kind === 'entry')) {
    assert.equal(Object.hasOwn(exports, entry.name), TAKES, entry.name);
  }
});

test('each type an app passes props or options in is read where the package takes it', () => {
  const generated = fs.readFileSync(path.join(PACKAGE, 'platform/src/unsupportedNames.generated.ts'), 'utf8');
  const types = (section => [...section.matchAll(/^ {2}(\w+): \{/gm)].map(match => match[1]))(generated.split('UNSUPPORTED_VALUES')[0]);
  const values = [...generated.split('UNSUPPORTED_VALUES')[1].matchAll(/^ {2}(\w+): \{/gm)].map(match => match[1]);
  assert.ok(types.length > 0);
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
  assert.deepEqual(types.filter(type => !all.includes(`reportUnsupportedNames('${type}'`)), []);
  assert.deepEqual(values.filter(type => !all.includes(`reportUnsupportedValues('${type}'`)), []);
});

test('what to use instead reads as an instruction for this package', () => {
  for (const entry of LIST) {
    if (entry.instead === undefined) continue;
    assert.match(entry.instead, /[.!?]$/, label(entry));
    // No word of a removal: the package reads as it is (the words are joined so this file carries none of them).
    assert.doesNotMatch(entry.instead, new RegExp(`\\b(?:${['depre', 'cated?'].join('')}|[Rr]emoved in)\\b`), label(entry));
  }
});
