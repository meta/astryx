// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-checks the names of scripts/unsupported-names.json against the package's own types: one probe per name (its
// owner type imported, then the name used on it), compiled as one program. A probe's diagnostics are split into the
// owner's import (which must compile: a probe whose owner is missing proves nothing about the name) and the use of the
// name. Used by scripts/unsupported-names.test.mjs.
import fs from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export const PACKAGE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(PACKAGE, 'package.json'));
const PROBE = path.join(PACKAGE, 'src/__unsupported-names-probe.ts');

/** The listed names. */
export function readList() {
  return JSON.parse(fs.readFileSync(path.join(PACKAGE, 'scripts/unsupported-names.json'), 'utf8')).names;
}

/** The source file of a package entry (its `types` condition), package-relative, or null. */
export function entrySource(entry) {
  const exports = JSON.parse(fs.readFileSync(path.join(PACKAGE, 'package.json'), 'utf8')).exports;
  const target = exports[entry];
  const file = typeof target === 'string' ? target : (target?.types ?? target?.default);
  return file ? path.normalize(file) : null;
}

function specifier(file) {
  const relative = path.relative(path.dirname(PROBE), path.join(PACKAGE, file)).split(path.sep).join('/');
  return (relative.startsWith('.') ? relative : `./${relative}`).replace(/\.tsx?$/, '');
}

/** A short label for an entry. */
export function label(entry) {
  if (entry.kind === 'export' || entry.kind === 'type') return `${entry.entry ?? entry.file}: ${entry.name}`;
  if (entry.kind === 'value') return `${entry.owner}.${entry.name} = '${entry.value}'`;
  return `${entry.owner}.${entry.name}`;
}

/** One entry's probe: `owner` lines import what the name is used on, `use` lines use the name. */
function probeLines(entry, index) {
  const alias = `T${index}`;
  const owner = entry.typeArguments ? `${alias}<${Array(entry.typeArguments).fill('any').join(', ')}>` : alias;
  const own = () => ({role: 'owner', text: `import type {${entry.owner} as ${alias}} from '${specifier(entry.file)}';`});
  const sample = type =>
    type.startsWith('file:') ? `null as unknown as import('${specifier(entry.file)}').${type.slice(5)}` : type === 'never' ? 'null as never' : `null as unknown as ${type}`;
  switch (entry.kind) {
    case 'member':
      return [own(), {role: 'use', text: `export const k${index}: 1 extends Has<${owner}, '${entry.name}'> ? true : false = true;`}];
    case 'method':
      return [own(), {role: 'owner', text: `declare const o${index}: ${owner};`}, {role: 'use', text: `export const c${index} = () => o${index}.${entry.name}(${entry.sample.map(sample).join(', ')});`}];
    case 'call':
      return [
        {role: 'owner', text: `import {${entry.name} as f${index}} from '${specifier(entry.file)}';`},
        {role: 'use', text: `export const c${index} = () => f${index}(${entry.sample.map(sample).join(', ')});`},
      ];
    case 'value':
      return [own(), {role: 'use', text: `export const v${index}: NonNullable<${owner}['${entry.name}']> = '${entry.value}';`}];
    case 'type':
      return [
        // The module itself must resolve: a missing one would fail the name's import too, and prove nothing.
        {role: 'owner', text: `import type * as m${index} from '${specifier(entry.file)}';`},
        {role: 'use', text: `import type {${entry.name} as e${index}} from '${specifier(entry.file)}';`},
        {role: 'use', text: `export type E${index} = e${index};`},
      ];
    case 'export': {
      const from = entry.entry ? entrySource(entry.entry) : entry.file;
      if (!from) throw new Error(`${entry.entry}: no source file`);
      return [
        {role: 'owner', text: `import type * as m${index} from '${specifier(from)}';`},
        {role: 'use', text: `import type {${entry.name} as e${index}} from '${specifier(from)}';`},
      ];
    }
    default:
      throw new Error(`unknown kind ${entry.kind}`);
  }
}

/** The diagnostics of every entry's probe: `[{owner: string[], use: string[]}]`, in the order of `entries`. */
export function typeCheck(entries) {
  const ts = require('typescript');
  // A member of any branch of a union counts (a conditional type distributes over its type parameter).
  const lines = [{index: -1, role: 'shared', text: 'type Has<T, K extends PropertyKey> = T extends unknown ? (K extends keyof T ? 1 : 0) : 0;'}];
  entries.forEach((entry, index) => {
    for (const line of probeLines(entry, index)) lines.push({...line, index});
  });
  const text = `${lines.map(line => line.text).join('\n')}\n`;
  const configPath = path.join(PACKAGE, 'tsconfig.json');
  const config = ts.parseJsonConfigFileContent(ts.readConfigFile(configPath, ts.sys.readFile).config, ts.sys, PACKAGE);
  const options = {...config.options, noEmit: true, noUnusedLocals: false, noUnusedParameters: false, skipLibCheck: true};
  const host = ts.createCompilerHost(options);
  const readFile = host.readFile.bind(host);
  const getSourceFile = host.getSourceFile.bind(host);
  host.readFile = file => (path.resolve(file) === PROBE ? text : readFile(file));
  host.fileExists = file => path.resolve(file) === PROBE || ts.sys.fileExists(file);
  host.getSourceFile = (file, language, onError, create) =>
    path.resolve(file) === PROBE ? ts.createSourceFile(file, text, language, true) : getSourceFile(file, language, onError, create);
  const program = ts.createProgram([PROBE], options, host);
  const probe = program.getSourceFile(PROBE);
  const perEntry = entries.map(() => ({owner: [], use: []}));
  for (const diagnostic of [...program.getSyntacticDiagnostics(probe), ...program.getSemanticDiagnostics(probe)]) {
    const line = lines[probe.getLineAndCharacterOfPosition(diagnostic.start ?? 0).line];
    const message = ts.flattenDiagnosticMessageText(diagnostic.messageText, ' ');
    if (line.index === -1) throw new Error(`the probe's shared line: ${message}`);
    perEntry[line.index][line.role].push(message);
  }
  return perEntry;
}
