#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

// The capabilities each public component's native half lives in: platform/cli/component-capabilities.json, GENERATED
// from the package's own sources and declarations, read by `astryx-react-native doctor` to fail an app whose source
// imports a component whose native code its astryx.capabilities leaves unlinked (a sheet that then rests at its stop and
// takes no drag, a stack that throws at first render). `--check` fails when the committed file differs from what this
// writes.
//
// How the map is derived (no hand list):
// - The capabilities are the declarations' (platform/declarations/index.json, minus `core`, which is always linked, and
//   the internal `preview`); each one's JavaScript is platform/src/<capability>/ and its native views and modules are the
//   contracts (contracts.json) that name it.
// - A module NEEDS a capability when it reads it through core's guarded loader (`AstryxPlatform.capability('<name>')`)
//   or value-imports the codegen spec of one of its native views or modules (each contract's `spec` in contracts.json).
//   Plain JavaScript of a capability (its names, constants, types) ships in every app and needs nothing. Type-only
//   imports do not count, and the walk stops at the loader itself (it requires every capability's subpath on demand).
// - A public name (a value export of the root entry, of the router entry `./navigation` or of an `./unstable/*` entry)
//   needs what the modules its definition reaches need. The walk follows relative value imports, never crosses into
//   another component's public files (src/<Other>/ outside its internal/ folder: that component is checked when the app
//   imports it), and skips tests and examples. Only names that need something are written.
// - A module that reads a capability through `optionalCapability('<name>')` (src/platform/capabilities/optional.ts) uses
//   it only when the app links it and does without otherwise: the name is written under `enhancedBy`, which the doctor
//   never asks the app to link.
// - A capability-named entry (`@astryxdesign/react-native/controls`, `/camera`, …) needs its capability for any name.
// - Navigators: a stack always needs `navigation` (its host runs the transitions); tabs need it only under
//   render="system" (drawn tabs draw without it), as the router's render table states (src/navigation/README.md). The
//   generator reads which navigators need it from their reach and marks the ones whose module reads the render mode
//   before touching the host (`renderModes`).
//
// Usage: node scripts/generate-component-capabilities.mjs [--check]
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const PACKAGE_ROOT = path.resolve(here, '..');
export const OUTPUT = path.join(PACKAGE_ROOT, 'platform', 'cli', 'component-capabilities.json');
export const FORMAT = 'astryx-component-capabilities/1';
/** Capabilities a public app never lists (the doc app's own host). */
const INTERNAL_CAPABILITIES = new Set(['preview']);
/** The public entries whose value names are mapped (package.json exports key → its source). */
const NAME_ENTRIES = ['.', './navigation'];

/** NAME_ENTRIES, then the package's `./unstable/*` entries (the open package's `./unstable/navigation` carries the stack navigator). */
export function nameEntries(exportsMap) {
  return [...NAME_ENTRIES, ...Object.keys(exportsMap ?? {}).filter(key => key.startsWith('./unstable/') && !key.includes('*')).sort()];
}
const EXTENSIONS = ['', '.tsx', '.ts', '.js', '.ios.tsx', '.android.tsx', '.ios.ts', '.android.ts', '/index.ts', '/index.tsx', '/index.js'];

/** Comments out, string and template contents kept (import specifiers live in strings). */
export function stripComments(source) {
  let out = '';
  let i = 0;
  while (i < source.length) {
    const c = source[i];
    const next = source[i + 1];
    if (c === '/' && next === '/') {
      while (i < source.length && source[i] !== '\n') i += 1;
    } else if (c === '/' && next === '*') {
      const end = source.indexOf('*/', i + 2);
      i = end < 0 ? source.length : end + 2;
    } else if (c === '"' || c === "'" || c === '`') {
      let j = i + 1;
      while (j < source.length && source[j] !== c) j += source[j] === '\\' ? 2 : 1;
      out += source.slice(i, j + 1);
      i = j + 1;
    } else {
      out += c;
      i += 1;
    }
  }
  return out;
}

const STATEMENT = /\b(import|export)\s+(type\s+)?([^;]*?)\s+from\s+['"]([^'"]+)['"]/g;
const SIDE_EFFECT = /\bimport\s+['"]([^'"]+)['"]/g;
const DYNAMIC = /\b(?:require|import)\(\s*['"]([^'"]+)['"]\s*\)/g;
const CAPABILITY_READ = /\.capability\(\s*['"]([a-z]+)['"]\s*\)/g;
/** A component that uses a capability when linked and does without it (src/platform/capabilities/optional.ts). */
const OPTIONAL_READ = /\boptionalCapability\(\s*['"]([a-z]+)['"]\s*\)/g;

/** The value names a `{…}` clause binds (type-only members dropped), as [imported, local] pairs. */
function namedClause(clause) {
  const inner = /\{([\s\S]*)\}/.exec(clause)?.[1];
  if (inner === undefined) return [];
  return inner
    .split(',')
    .map(part => part.trim())
    .filter(part => part && !part.startsWith('type '))
    .map(part => {
      const [imported, local] = part.split(/\s+as\s+/);
      return [imported.trim(), (local ?? imported).trim()];
    });
}

/** One module's relative value dependencies, its re-exports and the capabilities it reads. */
export function parseModule(source) {
  const code = stripComments(source);
  const deps = new Set();
  const reexports = [];
  const stars = [];
  for (const match of code.matchAll(STATEMENT)) {
    const [, kind, typeOnly, clause, specifier] = match;
    if (typeOnly) continue;
    const names = namedClause(clause);
    const isValue = names.length > 0 || /\*/.test(clause) || !/^\s*\{/.test(clause);
    if (kind === 'export') {
      if (/^\s*\*/.test(clause)) stars.push(specifier);
      else for (const [imported, exported] of names) reexports.push({exported, imported, specifier});
    }
    if (isValue) deps.add(specifier);
  }
  for (const match of code.matchAll(SIDE_EFFECT)) deps.add(match[1]);
  for (const match of code.matchAll(DYNAMIC)) deps.add(match[1]);
  const capabilities = new Set([...code.matchAll(CAPABILITY_READ)].map(match => match[1]));
  const enhances = new Set([...code.matchAll(OPTIONAL_READ)].map(match => match[1]));
  // Core's guarded loader declares `capability(name)` and requires every capability's subpath behind it: what a caller
  // needs is the name it passes, so the walk does not follow the loader's own imports.
  const isLoader = /^\s*capability\s*(?:<[^>]*>)?\s*\(/m.test(code);
  return {deps: [...deps], reexports, stars, capabilities, enhances, isLoader, readsRender: /\brender\b[^\n]*['"]system['"]|['"]system['"][^\n]*\brender\b/.test(code)};
}

function resolve(from, specifier) {
  if (!specifier.startsWith('.')) return [];
  const base = path.resolve(path.dirname(from), specifier);
  return EXTENSIONS.map(ext => base + ext).filter(file => fs.existsSync(file) && fs.statSync(file).isFile());
}

export function createGraph(root = PACKAGE_ROOT) {
  const cache = new Map();
  const read = file => {
    if (!cache.has(file)) cache.set(file, parseModule(fs.readFileSync(file, 'utf8')));
    return cache.get(file);
  };
  // A contract's codegen spec → its capability (core's specs need nothing: core is always linked).
  const contracts = JSON.parse(fs.readFileSync(path.join(root, 'contracts.json'), 'utf8')).contracts;
  const specCapability = new Map(Object.values(contracts).filter(contract => contract.spec).map(contract => [path.join(root, contract.spec), contract.capability]));
  const capabilityOfPath = (file, capabilities) => {
    const capability = specCapability.get(file);
    return capability && capabilities.includes(capability) ? capability : null;
  };
  /** src/<Folder>/ for a component folder (an upper-case name), and whether the file is in its internal/ folder. */
  const componentOf = file => {
    const relative = path.relative(path.join(root, 'src'), file).split(path.sep);
    if (relative.length < 2 || relative[0].startsWith('..') || !/^[A-Z]/.test(relative[0])) return null;
    return {folder: relative[0], internal: relative[1] === 'internal'};
  };
  return {read, resolve, capabilityOfPath, componentOf, root};
}

/** The file that defines `name` as reached from an entry file (following named and star re-exports). */
export function definitionOf(graph, file, name, seen = new Set()) {
  if (seen.has(file)) return null;
  seen.add(file);
  const module = graph.read(file);
  const reexport = module.reexports.find(entry => entry.exported === name);
  if (reexport) {
    for (const target of graph.resolve(file, reexport.specifier)) {
      const found = definitionOf(graph, target, reexport.imported, seen);
      if (found) return found;
    }
    return null;
  }
  const own = new RegExp(`\\bexport\\s+(?:default\\s+)?(?:async\\s+)?(?:function\\*?|const|let|var|class|enum)\\s+${name}\\b|\\bexport\\s*\\{[^}]*\\b${name}\\b[^}]*\\}(?!\\s*from)`);
  if (own.test(stripComments(fs.readFileSync(file, 'utf8')))) return file;
  for (const specifier of module.stars) {
    for (const target of graph.resolve(file, specifier)) {
      const found = definitionOf(graph, target, name, seen);
      if (found) return found;
    }
  }
  return null;
}

/**
 * The capabilities the modules reachable from `start` need (`field` 'capabilities') or use only when linked
 * (`enhances`): capability → the first module chain that reads it.
 */
export function reach(graph, start, capabilities, field = 'capabilities') {
  const home = graph.componentOf(start);
  const found = new Map();
  const seen = new Set();
  const stack = [[start, [start]]];
  while (stack.length) {
    const [file, chain] = stack.pop();
    if (seen.has(file) || /\.test\.|\.examples\.|\/__tests__\/|\.typecheck\./.test(file)) continue;
    const component = graph.componentOf(file);
    if (component && !component.internal && component.folder !== home?.folder) continue;
    seen.add(file);
    const module = graph.read(file);
    const needed = new Set([...module[field]].filter(name => capabilities.includes(name)));
    const byPath = field === 'capabilities' ? graph.capabilityOfPath(file, capabilities) : null;
    if (byPath) needed.add(byPath);
    for (const name of needed) if (!found.has(name)) found.set(name, chain);
    if (module.isLoader) continue;
    for (const specifier of module.deps) for (const target of graph.resolve(file, specifier)) stack.push([target, [...chain, target]]);
  }
  return found;
}

/** The value names an entry file exports (named and star re-exports, own declarations), sorted. */
export function exportedNames(graph, file, seen = new Set()) {
  if (seen.has(file)) return [];
  seen.add(file);
  const module = graph.read(file);
  const names = new Set(module.reexports.map(entry => entry.exported));
  const code = stripComments(fs.readFileSync(file, 'utf8'));
  for (const match of code.matchAll(/\bexport\s+(?:async\s+)?(?:function\*?|const|let|var|class|enum)\s+([A-Za-z_$][\w$]*)/g)) names.add(match[1]);
  for (const specifier of module.stars) for (const target of graph.resolve(file, specifier)) for (const name of exportedNames(graph, target, seen)) names.add(name);
  return [...names].sort();
}

export function generate(root = PACKAGE_ROOT) {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const declarations = JSON.parse(fs.readFileSync(path.join(root, 'platform', 'declarations', 'index.json'), 'utf8'));
  const contracts = JSON.parse(fs.readFileSync(path.join(root, 'contracts.json'), 'utf8')).contracts;
  const capabilities = declarations.capabilities.filter(name => !INTERNAL_CAPABILITIES.has(name)).sort();
  const graph = createGraph(root);
  const entrySource = key => {
    const target = pkg.exports[key];
    const file = typeof target === 'string' ? target : (target?.['react-native'] ?? target?.default);
    if (!file) throw new Error(`package.json exports has no source for ${key}`);
    return path.join(root, file);
  };
  const nativeOf = capability =>
    Object.values(contracts)
      .filter(contract => contract.capability === capability && !contract.devOnly)
      .map(contract => contract.name)
      .sort();

  const entries = {};
  for (const capability of capabilities) {
    const key = `./${capability}`;
    if (pkg.exports[key] && path.relative(path.join(root, 'platform', 'src', capability), entrySource(key)).split(path.sep)[0] !== '..') entries[key] = capability;
  }
  const names = {};
  for (const key of nameEntries(pkg.exports)) {
    const file = entrySource(key);
    for (const name of exportedNames(graph, file)) {
      if (!/^[A-Z][a-z]/.test(name) && !/^create[A-Z]/.test(name)) continue;
      const definition = definitionOf(graph, file, name);
      if (!definition) continue;
      const needs = reach(graph, definition, capabilities);
      const enhances = reach(graph, definition, capabilities, 'enhances');
      for (const capability of needs.keys()) enhances.delete(capability);
      if (!needs.size && !enhances.size) continue;
      const record = {entry: key, capabilities: [...needs.keys()].sort(), via: {}};
      if (enhances.size) record.enhancedBy = [...enhances.keys()].sort();
      for (const [capability, chain] of [...needs, ...enhances].sort(([a], [b]) => a.localeCompare(b))) record.via[capability] = chain.map(step => path.relative(root, step).split(path.sep).join('/'));
      if (key === './navigation' && graph.read(definition).readsRender && /^createTabs$/.test(name)) record.renderModes = ['system'];
      names[name] = record;
    }
  }
  const native = {};
  for (const capability of capabilities) native[capability] = nativeOf(capability);
  return {
    format: FORMAT,
    generator: 'scripts/generate-component-capabilities.mjs',
    capabilities,
    native,
    entries,
    names: Object.fromEntries(Object.entries(names).sort(([a], [b]) => a.localeCompare(b))),
  };
}

export function render(map) {
  return `${JSON.stringify(map, null, 2)}\n`;
}

function main(argv) {
  const check = argv.includes('--check');
  const text = render(generate());
  if (check) {
    const current = fs.existsSync(OUTPUT) ? fs.readFileSync(OUTPUT, 'utf8') : '';
    if (current !== text) {
      process.stderr.write(`${path.relative(PACKAGE_ROOT, OUTPUT)} is stale: run node scripts/generate-component-capabilities.mjs\n`);
      return 1;
    }
    return 0;
  }
  fs.writeFileSync(OUTPUT, text);
  process.stdout.write(`wrote ${path.relative(PACKAGE_ROOT, OUTPUT)}\n`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));
