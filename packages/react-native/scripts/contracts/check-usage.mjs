#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file scripts/contracts/check-usage.mjs
 * @input `<Folder>/<Name>` (and optionally `--src <dir>`): the component's contract and implementation files
 * @output Exit 0 when every core and ios/android prop of `<NAME>_CONTRACT` is read by the implementation; else
 *   the unused names and exit 1
 * @position B01 contracts tooling (rn-library.md section 5 step 6, A §6 item 4): no prop is accepted and
 *   ignored. Run by check-batch.mjs for every implementation. A prop counts as read when an implementation
 *   file names it as a property access (`props.label`), a destructured binding (`{label}`) or an element access
 *   with a string literal; a JSX attribute of the same name alone does not count. Implementation files: `<Name>.tsx`, `.shared.tsx`, `.ios.tsx`,
 *   `.android.tsx`, and the folder's `internal/` helpers. Comments and strings never count.
 */
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const PACKAGE_ROOT = path.resolve(here, '../..');
const ts = createRequire(path.join(PACKAGE_ROOT, 'package.json'))('typescript');

export function constantCase(name) {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1_$2')
    .toUpperCase();
}

function propertyName(node) {
  if (!node) return undefined;
  if (ts.isIdentifier(node) || ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  return undefined;
}

function findProperty(object, name) {
  return object.properties.find(p => ts.isPropertyAssignment(p) && propertyName(p.name) === name);
}

/** The core and ios/android prop names of `<NAME>_CONTRACT` in a contract file's text. */
export function contractPropNames(text, name, file = `${name}.contract.ts`) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const constName = `${constantCase(name)}_CONTRACT`;
  let literal;
  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (ts.isIdentifier(declaration.name) && declaration.name.text === constName && declaration.initializer) {
        let init = declaration.initializer;
        while (ts.isAsExpression(init) || ts.isSatisfiesExpression?.(init) || ts.isParenthesizedExpression(init)) init = init.expression;
        if (ts.isObjectLiteralExpression(init)) literal = init;
      }
    }
  }
  if (!literal) throw new Error(`${file}: no object literal \`export const ${constName}\``);
  const core = findProperty(literal, 'core');
  const platforms = findProperty(literal, 'platforms');
  const names = {core: [], ios: [], android: []};
  if (core && ts.isObjectLiteralExpression(core.initializer)) {
    for (const p of core.initializer.properties) {
      const n = propertyName(p.name);
      if (n) names.core.push(n);
    }
  }
  if (platforms && ts.isObjectLiteralExpression(platforms.initializer)) {
    for (const platform of ['ios', 'android']) {
      const list = findProperty(platforms.initializer, platform);
      if (list && ts.isArrayLiteralExpression(list.initializer)) {
        for (const element of list.initializer.elements) if (ts.isStringLiteral(element)) names[platform].push(element.text);
      }
    }
  }
  return names;
}

/** Every prop-like name a source file reads (see the file header for what counts). */
export function readNames(text, file) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, /x$/.test(file) ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const found = new Set();
  const visit = node => {
    if (ts.isPropertyAccessExpression(node)) found.add(node.name.text);
    else if (ts.isElementAccessExpression(node) && ts.isStringLiteral(node.argumentExpression)) found.add(node.argumentExpression.text);
    else if (ts.isBindingElement(node) && ts.isObjectBindingPattern(node.parent)) {
      const n = propertyName(node.propertyName) ?? (ts.isIdentifier(node.name) ? node.name.text : undefined);
      if (n) found.add(n);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

export function implementationFiles(folderDir, name) {
  const files = ['.tsx', '.shared.tsx', '.ios.tsx', '.android.tsx'].map(suffix => path.join(folderDir, `${name}${suffix}`)).filter(f => fs.existsSync(f));
  const internal = path.join(folderDir, 'internal');
  const walk = dir => {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.tsx?$/.test(entry.name) && !/\.(test|typecheck)\./.test(entry.name)) files.push(full);
    }
  };
  if (fs.existsSync(internal)) walk(internal);
  return files;
}

/** `{ok, unused, files}` for `<Folder>/<Name>` under `src`. Throws when the contract or implementation is missing. */
export function checkUsage(target, src = path.join(PACKAGE_ROOT, 'src')) {
  const folder = path.dirname(target);
  const name = path.basename(target);
  const folderDir = path.join(src, folder);
  const contractFile = path.join(folderDir, `${name}.contract.ts`);
  if (!fs.existsSync(contractFile)) throw new Error(`check-usage ${target}: missing src/${folder}/${name}.contract.ts`);
  const names = contractPropNames(fs.readFileSync(contractFile, 'utf8'), name, contractFile);
  const files = implementationFiles(folderDir, name);
  if (files.length === 0) throw new Error(`check-usage ${target}: no implementation (src/${folder}/${name}.tsx)`);
  const read = new Set();
  for (const file of files) for (const n of readNames(fs.readFileSync(file, 'utf8'), file)) read.add(n);
  const unused = [];
  for (const n of names.core) if (!read.has(n)) unused.push(n);
  for (const platform of ['ios', 'android']) for (const n of names[platform]) if (!read.has(n)) unused.push(`${n} (${platform})`);
  return {ok: unused.length === 0, unused: [...new Set(unused)], files: files.map(f => path.relative(src, f).split(path.sep).join('/'))};
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const srcIndex = args.indexOf('--src');
  const src = srcIndex >= 0 ? path.resolve(args[srcIndex + 1]) : undefined;
  const target = args.find((arg, index) => !arg.startsWith('--') && (srcIndex < 0 || index !== srcIndex + 1));
  if (!target || !target.includes('/')) {
    console.error('Usage: node scripts/contracts/check-usage.mjs <Folder>/<Name> [--src <dir>]');
    process.exitCode = 2;
  } else {
    try {
      const result = checkUsage(target, src);
      if (result.ok) console.log(`check-usage ${target}: PASS (${result.files.join(', ')})`);
      else {
        console.error(`check-usage ${target}: FAIL — accepted but never read: ${result.unused.join(', ')}`);
        process.exitCode = 1;
      }
    } catch (error) {
      console.error(error.message);
      process.exitCode = 1;
    }
  }
}
