#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

// Codemod: makes every public library component call `useInspectable('<Name>', <base props>[, variant, size])` as the
// first statement of its body (docs/showcase/inspector.md). Idempotent: a component that already does is left alone.
//
//   node scripts/inspect/codemod.mjs           rewrite
//   node scripts/inspect/codemod.mjs --check   write nothing; exit 1 if any component would change or cannot be handled
//
// The base props are the first parameter's rest binding (`{…, ...base}` → `base`) or the parameter itself (`props`).
// A component that rebuilds its base props inline (`baseTargetProps({...(id !== undefined ? {id} : null), …})`) gets
// that object hoisted into `const inspectBase = …` (the object it already built each render), which the hook and
// every former use share. Anything else is listed for a hand edit; the source test (src/platform/inspect/coverage.test.ts)
// fails until it is done.
import fs from 'node:fs';
import path from 'node:path';
import {audit, bodyStatements, forget, parse, propsDestructuring, relative, ts} from './components.mjs';

// The inline base props, in any layout a formatter gives them (spacing in braces, line breaks, a trailing comma).
const BASE_LITERAL = /\{\s*\.\.\.\(\s*id\s*!==\s*undefined\s*\?\s*\{\s*id\s*\}\s*:\s*null\s*\)\s*,\s*\.\.\.\(\s*isHidden\s*!==\s*undefined\s*\?\s*\{\s*isHidden\s*\}\s*:\s*null\s*\)\s*,?\s*\}/g;

function importLine(bodyFile) {
  let specifier = path.relative(path.dirname(bodyFile), path.join(path.dirname(new URL(import.meta.url).pathname), '../../src/platform/inspect/InspectProvider')).split(path.sep).join('/');
  if (!specifier.startsWith('.')) specifier = `./${specifier}`;
  return `import {useInspectable} from '${specifier}';`;
}

function hookCall(name, target, args) {
  const extra = args.size ? [args.variant ?? 'undefined', args.size] : args.variant ? [args.variant] : [];
  return `useInspectable('${name}', ${[target, ...extra].join(', ')});`;
}

function addImport(text, line) {
  if (text.includes(line)) return text;
  const source = ts.createSourceFile('x.tsx', text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const imports = source.statements.filter(statement => ts.isImportDeclaration(statement));
  const last = imports[imports.length - 1];
  if (!last) return `${line}\n${text}`;
  return `${text.slice(0, last.end)}\n${line}${text.slice(last.end)}`;
}

export function run(argv) {
  const check = argv.includes('--check');
  const results = audit();
  const pending = new Map();
  const manual = [];
  for (const entry of results) {
    if (entry.problem) {
      manual.push(`${entry.name}: ${entry.problem}`);
      continue;
    }
    // A hook on the frozen `props` parameter, before the body destructures it with a rest: move it after the
    // destructuring and give it the rest binding (what `baseTargetProps` receives).
    if (entry.ok && entry.args?.target && entry.hook.target !== entry.args.target && propsDestructuring(bodyStatements(entry.fn)?.[1], entry.fn)) {
      const list = pending.get(entry.bodyFile) ?? [];
      list.push({...entry, move: true});
      pending.set(entry.bodyFile, list);
      continue;
    }
    if (entry.ok) continue;
    if (entry.hook) {
      manual.push(`${entry.name}: first statement calls useInspectable for "${entry.hook.name}"`);
      continue;
    }
    const statements = bodyStatements(entry.fn);
    if (!statements) {
      manual.push(`${entry.name}: expression-bodied (give it a block body)`);
      continue;
    }
    const list = pending.get(entry.bodyFile) ?? [];
    list.push(entry);
    pending.set(entry.bodyFile, list);
  }
  const changed = [];
  for (const [file, entries] of pending) {
    let text = fs.readFileSync(file, 'utf8');
    const source = parse(file);
    // Bottom-up, so earlier offsets stay valid.
    const edits = [];
    for (const entry of entries) {
      const block = entry.fn.body;
      const indent = (() => {
        const first = block.statements[0];
        if (!first) return '  ';
        const lineStart = text.lastIndexOf('\n', first.getStart(source)) + 1;
        return text.slice(lineStart, first.getStart(source));
      })();
      const insertAt = block.getStart(source) + 1;
      if (entry.move) {
        const [hookStatement, destructuring] = block.statements;
        edits.push({start: hookStatement.getFullStart(), end: destructuring.end, text: `${text.slice(hookStatement.end, destructuring.end)}\n${indent}${hookCall(entry.name, entry.args.target, entry.args)}`});
        continue;
      }
      if (entry.args?.target) {
        edits.push({start: insertAt, end: insertAt, text: `\n${indent}${hookCall(entry.name, entry.args.target, entry.args)}`});
        continue;
      }
      const bodyText = text.slice(block.getStart(source), block.end);
      const matches = bodyText.match(BASE_LITERAL);
      if (!matches) {
        manual.push(`${entry.name}: no base-props binding (${relative(file)})`);
        continue;
      }
      const literal = matches[0];
      const replaced = bodyText.replace(BASE_LITERAL, 'inspectBase');
      const head = `{\n${indent}const inspectBase = ${literal};\n${indent}${hookCall(entry.name, 'inspectBase', entry.args ?? {})}`;
      edits.push({start: block.getStart(source), end: block.end, text: head + replaced.slice(1)});
    }
    if (!edits.length) continue;
    edits.sort((a, b) => b.start - a.start);
    for (const edit of edits) text = text.slice(0, edit.start) + edit.text + text.slice(edit.end);
    text = addImport(text, importLine(file));
    changed.push(relative(file));
    if (!check) {
      fs.writeFileSync(file, text);
      forget(file);
    }
  }
  if (check) {
    if (changed.length || manual.length) {
      console.error(`inspect codemod --check: FAIL\n  would change: ${changed.join(', ') || 'none'}\n  needs a hand edit: ${manual.join('; ') || 'none'}`);
      return 1;
    }
    const names = new Set(results.map(entry => entry.name));
    console.log(`inspect codemod --check: PASS (${names.size} public components call useInspectable first, in ${results.length} component files)`);
    return 0;
  }
  console.log(`inspect codemod: changed ${changed.length} file(s)`);
  if (manual.length) console.log(`needs a hand edit:\n  ${manual.join('\n  ')}`);
  return manual.length ? 1 : 0;
}

process.exitCode = run(process.argv.slice(2));
