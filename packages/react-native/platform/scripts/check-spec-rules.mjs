#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

// The platform package's spec evolution and public-surface rules (README, "Spec evolution rules"; the consolidated API
// review), checked over its TurboModule specs (src/specs/Native*.ts), its component specs
// (src/specs/*NativeComponent.ts), its sources and its public entry (src/index.ts). Run by `npm run check:spec-rules`
// here and by the library's `npm run check:source` (which imports checkPlatformSpecRules below).
//
//   R1 the registry read is nullable: `TurboModuleRegistry.get`, never `getEnforcing`;
//   R2 the module declares `getConstants(): {version: number}`;
//   R3 a method that is not in the module's first release (FIRST_RELEASE below) is optional (`name?(…)`);
//   R4 such a method takes at most one argument, an object type (payloads are objects in);
//   R5 such a method that returns a Promise resolves an object type with `reason` and `message` (errors are data);
//   R6 a spec's module handle (a default import of specs/Native*) is read only by its one wrapper:
//      src/native.{ios,android}.ts or src/<area>/module.{ios,android}.ts;
//   R7 every spec's header names its Owner, Platforms, Since and Stability, and every component spec carries a
//      version-history line (the proposal's §3.8);
//   R8 a doc comment that says a member is iOS- or Android-only carries the `@platform ios|android` tag (specs and
//      wrappers), so editors and generated docs show the scope;
//   R9 the public entry exports no test seam, simulation constant or native name: nothing matching
//      /ForTesting$|^reset[A-Z]|^SIMULATED_|^simulated[A-Z]|_NAME$/ (those live in `/testing` and `/simulation`);
//   R10 nothing under src/ (tests included) imports `@astryxdesign/react-native` or a subpath of it: the
//      library depends on the platform, never the reverse (the Astryx composition lives in the library's hosts);
//   R11 a method that is not in SHIPPED_BEFORE_STATUS_RULE (every module method as of the first platform release, frozen)
//      resolves an object with `status`, `reason` and `message` (`status` is `ok`,
//      `cancelled` or `error`; a domain outcome such as "not found" is a field of an `ok` result, never a status).
//   R12 every `@deprecated` tag names the release that removes the member (`Removed in <major.minor.patch>.`), so the
//      deprecation horizon is one sentence everywhere ("Removed in 0.8.0." for the aliases deprecated on core's 0.7 line) — checked over the whole
//      package, with R17 (the release is ahead and breaking) and R18 (reaching it deletes the member), by
//      check-deprecations.mjs beside this file, not here.
//   R13 src/specs/first-release.json (each module's first release: its version and methods, the table `/testing`'s
//      `'old'` fakes are generated from) agrees with the spec both ways: an entry names only methods the spec has, and
//      every spec method outside the entry is declared optional (`name?(…)`: a binary of the first release lacks it), or
//      is an event emitter (codegen has no optional emitter; the wrapper checks it is there).
//      Contract revisions stay at 1, so the Version history no longer lists later methods;
//   R14 no type exported from the public entry is a `status`-discriminated result: an object, or a union of objects,
//      whose `status` member names an operation's outcome (`'cancelled'` or `'failed'`); results are
//      `AstryxResult` (`ok`, `reason`, `message`) only, and a hook's, player's or field's `status` (`'loading' | 'ready'`,
//      `'playing' | 'paused'`, `'error' | 'warning' | 'success'`) is state, not a result. The first build's seam shapes (`AuthSessionResult`,
//      `FilePickerResult`) live in the library while its deprecated hooks need them.
//   R15 a string union a spec ships (an enum prop: `WithDefault<'a' | 'b', 'a'>` or `'a' | 'b'`) is frozen: its values
//      equal src/specs/shipped-unions.json's record both ways. Codegen's enum parser aborts on a value it does not know,
//      so a grown union would crash every older binary that receives the new value; new behaviour is a new prop. A new union is recorded with `--record-unions` (it adds missing entries, never changes one).
//   R16 every capability entry has a typed interface, a test double and a contract suite: each declaration's `testing`
//      field (declarations/<capability>.json: `{interface: {entry, name}, double: {entry, name}, contract: {entry, name}}`,
//      an array for core's three entries; required unless the capability is internal or reserved) names an entry
//      interface the entry exports, a `mock<Entry>Capability` on `/testing` (testing/doubles.ts) returning it, and a
//      `describe<Entry>Contract` on `/testing` (src/contracts/<entry>.contract.ts, listed in src/contracts/index.ts; outside testing/, so the device runner ships without the mocks);
//      and every `Astryx<Noun>` object an entry exports (`AstryxPlatform`, the registry, aside) is declared as an exported
//      `Astryx<Noun>Api` interface and has a `mock<Noun>()` double on `/testing` typed as it, while every `is<View>Available`
//      probe an opt-in entry exports is scriptable by its view's name (`mockPlatform({views})`'s table).
// The first-release and shipped-before lists are frozen: adding a method means adding it optional, never adding it to
// a table.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const PACKAGE_ROOT = path.resolve(here, '..');
const ts = createRequire(path.join(PACKAGE_ROOT, '../package.json'))('typescript');

/**
 * Each module's first release — `{version, methods}` — for every module spec in the platform layer (core's and the
 * capability packages'), read from src/specs/first-release.json: the one table this checker and `/testing` share, so
 * the `'old'` fakes carry exactly the methods the first release had. Never extended for an existing module.
 */
export const FIRST_RELEASE = JSON.parse(fs.readFileSync(path.join(PACKAGE_ROOT, 'src/specs/first-release.json'), 'utf8'));

/** The table for a root: its own src/specs/first-release.json when it has one (fixtures), else core's. */
function firstReleaseTable(root) {
  const own = path.join(root, 'src/specs/first-release.json');
  return root !== PACKAGE_ROOT && fs.existsSync(own) ? JSON.parse(fs.readFileSync(own, 'utf8')) : FIRST_RELEASE;
}

/**
 * The modules that predate the spec evolution rules: their first-release methods are required in the spec (R3 lets
 * them stay non-optional); every module after them (and every method added later) is optional. Frozen.
 */
export const PRE_RULES_MODULES = ['NativeAstryxActionSheet', 'NativeAstryxClipboard', 'NativeAstryxDatePicker', 'NativeAstryxFilePicker', 'NativeAstryxHaptics'];

/**
 * Each module's methods as of the first platform release (2026-11-09), before the status rule; never extended. Their
 * shipped result shapes stay (rule 3); every method added after this resolves `{status, reason, message}` (R11).
 */
export const SHIPPED_BEFORE_STATUS_RULE = {
  NativeAstryxActionSheet: ['isSupported', 'show', 'present'],
  NativeAstryxAudio: ['isBackgroundAvailable', 'open', 'play', 'pause', 'seek', 'setRate', 'close', 'onState'],
  NativeAstryxAuthSession: ['isSupported', 'start', 'cancel', 'getRedirectUri', 'createPkce'],
  NativeAstryxBarcode: ['isSupported', 'decodeImage'],
  NativeAstryxClientIdentity: ['createKey', 'createCsr', 'sign', 'storeCertificate', 'getInfo', 'list', 'bindToHosts', 'remove'],
  NativeAstryxClipboard: ['isSupported', 'setString', 'getString'],
  NativeAstryxDatePicker: ['isAvailable', 'openDate', 'openDateRange', 'openTime'],
  NativeAstryxFilePicker: ['getSources', 'pick'],
  NativeAstryxFiles: ['writeCache', 'readCache', 'removeCache', 'exportFile', 'downloadToCache', 'listCache', 'trimCache', 'clearCache'],
  NativeAstryxHaptics: ['isSupported', 'play', 'prepare'],
  NativeAstryxNetwork: ['getState', 'onNetworkChange', 'getCookies', 'clearCookies'],
  NativeAstryxPreviewChannel: ['send'],
  NativeAstryxSecureStorage: ['getItem', 'setItem', 'removeItem', 'getAllKeys', 'clear'],
  NativeAstryxStorage: ['getItem', 'setItem', 'removeItem', 'getAllKeys', 'clear', 'getInfo', 'clearProjectData'],
  NativeAstryxWebViewInfo: [],
};

const SPEC_WRAPPER = /^src\/(native\.(ios|android)\.ts|[^/]+\/module\.(ios|android)\.ts|(camera|media|microphone|web|pdf|photos|controls|preview)\/native\.(ios|android)\.ts)$/;
/** Names the public entry may not export (R9). */
export const PRIVATE_EXPORT_NAME = /ForTesting$|^reset[A-Z]|^SIMULATED_|^simulated[A-Z]|_NAME$/;
/** The header lines every spec carries (R7). */
export const HEADER_FIELDS = ['Owner:', 'Platforms:', 'Since:', 'Stability:'];

const posix = value => value.split(path.sep).join('/');
const isTestFile = relative => /\.test\.[jt]sx?$/.test(relative);

function walk(directory, visit) {
  if (!fs.existsSync(directory)) return;
  for (const entry of fs.readdirSync(directory, {withFileTypes: true}).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(full, visit);
    else if (/\.(ts|tsx|js|jsx|mjs|cjs)$/.test(entry.name)) visit(full);
  }
}

function objectAliases(source) {
  const aliases = new Map();
  source.forEachChild(node => {
    if (ts.isTypeAliasDeclaration(node) && ts.isTypeLiteralNode(node.type)) {
      aliases.set(node.name.text, new Set(node.type.members.map(member => member.name?.getText(source)).filter(Boolean)));
    }
  });
  return aliases;
}

function isObjectType(type, aliases) {
  if (!type) return false;
  if (ts.isTypeLiteralNode(type)) return true;
  if (ts.isTypeReferenceNode(type)) {
    const name = type.typeName.getText();
    if (aliases.has(name)) return true;
    if ((name === 'Readonly' || name === 'Partial') && type.typeArguments?.length === 1) return isObjectType(type.typeArguments[0], aliases);
  }
  return false;
}

function checkSpecFile(relative, text, table = FIRST_RELEASE) {
  const findings = [];
  const source = ts.createSourceFile(relative, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const at = node => source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
  const name = path.basename(relative, '.ts');
  if (/TurboModuleRegistry\s*\.\s*getEnforcing\b/.test(text)) findings.push(`${relative}: R1 TurboModuleRegistry.getEnforcing (read the module with TurboModuleRegistry.get: a binary may not have it)`);
  if (!/TurboModuleRegistry\s*\.\s*get\s*</.test(text)) findings.push(`${relative}: R1 no nullable TurboModuleRegistry.get<Spec>(…) read`);
  const aliases = objectAliases(source);
  let spec = null;
  source.forEachChild(node => {
    if (ts.isInterfaceDeclaration(node) && node.name.text === 'Spec') spec = node;
  });
  if (!spec) return [...findings, `${relative}: no \`interface Spec\``];
  const firstRelease = table[name];
  const baseline = new Set(PRE_RULES_MODULES.includes(name) ? (firstRelease?.methods ?? []) : []);
  const shipped = new Set(SHIPPED_BEFORE_STATUS_RULE[name] ?? []);
  const members = new Set(spec.members.map(member => member.name?.getText(source)).filter(Boolean));
  for (const method of firstRelease?.methods ?? []) {
    if (!members.has(method)) findings.push(`${relative}: R13 src/specs/first-release.json names ${method}, which ${name}'s Spec does not have`);
  }
  if (firstRelease) {
    for (const member of spec.members) {
      const method = member.name?.getText(source);
      // An event emitter member cannot be optional in codegen; a binary without it leaves it undefined and the wrapper checks.
      if (!method || method === 'getConstants' || firstRelease.methods.includes(method) || member.questionToken || /EventEmitter\s*</.test(member.type?.getText(source) ?? '')) continue;
      findings.push(`${relative}: R13 ${method} is not in ${name}'s first release (src/specs/first-release.json) and is not optional (declare it \`${method}?(…)\`: a first-release binary lacks it)`);
    }
  }
  let hasVersion = false;
  for (const member of spec.members) {
    if (!ts.isMethodSignature(member) && !ts.isPropertySignature(member)) continue;
    const method = member.name.getText(source);
    const signature = ts.isMethodSignature(member) ? member : member.type && ts.isFunctionTypeNode(member.type) ? member.type : null;
    if (!signature) continue;
    if (method === 'getConstants') {
      const result = signature.type;
      hasVersion = Boolean(result && ts.isTypeLiteralNode(result) && result.members.some(entry => entry.name?.getText(source) === 'version' && entry.type?.getText(source) === 'number'));
      continue;
    }
    if (baseline.has(method)) continue;
    const line = at(member);
    if (!member.questionToken) findings.push(`${relative}:${line}: R3 ${method} is not in ${name}'s first release, so it must be optional (\`${method}?(…)\`)`);
    const params = signature.parameters;
    if (params.length > 1 || (params.length === 1 && !isObjectType(params[0].type, aliases))) findings.push(`${relative}:${line}: R4 ${method} must take one object argument (a request), not ${params.length} positional`);
    const returns = signature.type;
    if (returns && ts.isTypeReferenceNode(returns) && returns.typeName.getText(source) === 'Promise') {
      const inner = returns.typeArguments?.[0];
      const keys = inner && ts.isTypeReferenceNode(inner) ? aliases.get(inner.typeName.getText(source)) : inner && ts.isTypeLiteralNode(inner) ? new Set(inner.members.map(entry => entry.name?.getText(source))) : undefined;
      if (!keys || !keys.has('reason') || !keys.has('message')) findings.push(`${relative}:${line}: R5 ${method} must resolve an object with \`reason\` and \`message\` (errors are data, not rejections)`);
      else if (!shipped.has(method) && !keys.has('status')) findings.push(`${relative}:${line}: R11 ${method} is new since the status rule, so it resolves \`{status: 'ok' | 'cancelled' | 'error', reason, message}\` (domain outcomes are fields)`);
    }
  }
  if (!hasVersion) findings.push(`${relative}: R2 no \`getConstants(): {version: number}\``);
  return findings;
}

/** Every spec file under src/specs, core's and each capability's (src/specs/<capability>/), as paths from src/specs. */
function specFiles(specs, pattern) {
  const out = [];
  const visit = (dir, prefix) => {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true}).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      if (entry.isDirectory()) visit(path.join(dir, entry.name), `${prefix}${entry.name}/`);
      else if (pattern.test(entry.name)) out.push(`${prefix}${entry.name}`);
    }
  };
  visit(specs, '');
  return out;
}

/** R1–R6: the spec evolution findings for the platform package at `platformRoot` (empty when it keeps every rule). */
export function checkPlatformSpecRules(platformRoot) {
  const findings = [];
  const specs = path.join(platformRoot, 'src/specs');
  if (!fs.existsSync(specs)) return findings;
  const table = firstReleaseTable(platformRoot);
  for (const file of specFiles(specs, /^Native.*\.ts$/)) {
    findings.push(...checkSpecFile(`src/specs/${file}`, fs.readFileSync(path.join(specs, file), 'utf8'), table));
  }
  walk(path.join(platformRoot, 'src'), file => {
    const relative = posix(path.relative(platformRoot, file));
    if (relative.startsWith('src/specs/') || isTestFile(relative)) return;
    const text = fs.readFileSync(file, 'utf8');
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, /x$/.test(file) ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    source.forEachChild(node => {
      if (!ts.isImportDeclaration(node) || !node.importClause || node.importClause.isTypeOnly || !node.importClause.name) return;
      const specifier = node.moduleSpecifier.text;
      if (/specs\/(?:[a-z]+\/)?Native[^/]*$/.test(specifier) && !SPEC_WRAPPER.test(relative)) {
        findings.push(`${relative}:${source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1}: R6 reads a module handle (${specifier}) outside its wrapper (src/native.{ios,android}.ts or src/<area>/module.{ios,android}.ts)`);
      }
    });
  });
  return findings;
}

/** The leading block comment of a source file ('' without one). */
function headerComment(text) {
  // After any leading line comments (the licence header).
  const match = /^\s*(?:\/\/[^\n]*\n\s*)*\/\*\*([\s\S]*?)\*\//.exec(text);
  return match ? match[1] : '';
}

/** R7: every spec's header fields; every component spec's version history. */
export function checkSpecHeaders(platformRoot) {
  const findings = [];
  const specs = path.join(platformRoot, 'src/specs');
  if (!fs.existsSync(specs)) return findings;
  for (const file of specFiles(specs, /\.ts$/)) {
    const text = fs.readFileSync(path.join(specs, file), 'utf8');
    const header = headerComment(text);
    const missing = HEADER_FIELDS.filter(field => !header.includes(field));
    if (missing.length) findings.push(`src/specs/${file}: R7 header lacks ${missing.join(', ')} (Owner / Platforms / Since / Stability)`);
    if (/NativeComponent\.ts$/.test(file) && !/Version history/i.test(header)) findings.push(`src/specs/${file}: R7 component spec has no "Version history" line`);
  }
  return findings;
}

/** A doc comment's iOS- or Android-only wording. */
const SCOPED = /\b(?:iOS|Android)[- ]only\b|\bonly on (?:iOS|Android)\b/;

/** R8: every doc comment that scopes a member to one platform carries `@platform`. */
export function checkPlatformTags(platformRoot) {
  const findings = [];
  walk(path.join(platformRoot, 'src'), file => {
    const relative = posix(path.relative(platformRoot, file));
    if (isTestFile(relative) || relative.startsWith('src/testing/')) return;
    const text = fs.readFileSync(file, 'utf8');
    const comments = /\/\*\*[\s\S]*?\*\//g;
    let match;
    while ((match = comments.exec(text)) !== null) {
      const comment = match[0];
      // The file header describes the module (after any leading line comments: the licence header).
      if (match.index === 0 || /^\s*(?:\/\/[^\n]*\n\s*)*$/.test(text.slice(0, match.index))) continue;
      if (SCOPED.test(comment) && !/@platform\s+(ios|android)\b/.test(comment)) {
        const line = text.slice(0, match.index).split('\n').length;
        findings.push(`${relative}:${line}: R8 a platform-only member needs its \`@platform ios|android\` tag`);
      }
    }
  });
  return findings;
}

/** The names `src/index.ts` exports (export lists and `export const/function/type` declarations). */
export function rootExportNames(platformRoot) {
  const file = path.join(platformRoot, 'src/index.ts');
  const names = [];
  if (!fs.existsSync(file)) return names;
  const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  source.forEachChild(node => {
    if (ts.isExportDeclaration(node) && node.exportClause && ts.isNamedExports(node.exportClause)) {
      for (const element of node.exportClause.elements) names.push({name: element.name.text, line: source.getLineAndCharacterOfPosition(element.getStart(source)).line + 1});
    }
  });
  return names;
}

/** R9: the public entry exports nothing private. */
export function checkRootExports(platformRoot) {
  return rootExportNames(platformRoot)
    .filter(({name}) => PRIVATE_EXPORT_NAME.test(name))
    .map(({name, line}) => `src/index.ts:${line}: R9 \`${name}\` is a test seam, simulation constant or native name; export it from /testing or /simulation, not the public entry`);
}

/** Whether a type node is an object (a type literal or interface body) whose `status` member names an operation's outcome. */
function isStatusResultShape(node) {
  const members = ts.isTypeLiteralNode(node) ? node.members : ts.isInterfaceDeclaration(node) ? node.members : null;
  if (members === null) return false;
  const status = members.find(member => ts.isPropertySignature(member) && member.name.getText() === 'status');
  return status !== undefined && status.type !== undefined && /'(cancelled|failed)'/.test(status.type.getText());
}

/** R14: no `status`-discriminated result type on the public entry (results are `AstryxResult`). */
export function checkRootResultShapes(platformRoot) {
  const index = path.join(platformRoot, 'src/index.ts');
  const findings = [];
  if (!fs.existsSync(index)) return findings;
  const source = ts.createSourceFile(index, fs.readFileSync(index, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const declarations = new Map();
  const declarationsOf = modulePath => {
    if (declarations.has(modulePath)) return declarations.get(modulePath);
    const file = ['.ts', '.tsx', '/index.ts'].map(extension => path.join(platformRoot, 'src', `${modulePath}${extension}`)).find(candidate => fs.existsSync(candidate));
    const found = new Map();
    if (file !== undefined) {
      const moduleSource = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
      moduleSource.forEachChild(node => {
        if ((ts.isTypeAliasDeclaration(node) || ts.isInterfaceDeclaration(node)) && node.name) found.set(node.name.text, node);
      });
    }
    declarations.set(modulePath, found);
    return found;
  };
  source.forEachChild(node => {
    if (!ts.isExportDeclaration(node) || !node.exportClause || !ts.isNamedExports(node.exportClause) || !node.moduleSpecifier || !ts.isStringLiteral(node.moduleSpecifier)) return;
    const modulePath = node.moduleSpecifier.text.replace(/^\.\//, '');
    for (const element of node.exportClause.elements) {
      const declaration = declarationsOf(modulePath).get((element.propertyName ?? element.name).text);
      if (declaration === undefined) continue;
      const shapes = ts.isInterfaceDeclaration(declaration) ? [declaration] : ts.isUnionTypeNode(declaration.type) ? declaration.type.types : [declaration.type];
      if (shapes.some(isStatusResultShape)) {
        findings.push(`src/index.ts:${source.getLineAndCharacterOfPosition(element.getStart(source)).line + 1}: R14 \`${element.name.text}\` is a status-discriminated result; the public entry's results are \`AstryxResult\` (ok, reason, message)`);
      }
    }
  });
  return findings;
}

/** The library's package name and its subpaths. */
const LIBRARY_IMPORT = /^@astryxdesign\/react-native(?:\/|$)/;

/** R10: no import from the library anywhere in `src/`. */
export function checkLayering(platformRoot) {
  const findings = [];
  walk(path.join(platformRoot, 'src'), file => {
    const relative = posix(path.relative(platformRoot, file));
    const text = fs.readFileSync(file, 'utf8');
    if (!text.includes('@astryxdesign/react-native')) return;
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, /x$/.test(file) ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const report = node => {
      const specifier = node.moduleSpecifier;
      if (specifier && ts.isStringLiteral(specifier) && LIBRARY_IMPORT.test(specifier.text)) {
        findings.push(`${relative}:${source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1}: R10 imports ${specifier.text}; the platform imports nothing from the library (move the Astryx composition to the library's hosts)`);
      }
    };
    source.forEachChild(node => {
      if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) report(node);
    });
    // jest.mock('@astryxdesign/react-native…') and require() calls count too.
    (function visit(node) {
      if (ts.isCallExpression(node) && node.arguments[0] && ts.isStringLiteral(node.arguments[0]) && LIBRARY_IMPORT.test(node.arguments[0].text)) {
        const callee = node.expression.getText(source);
        if (callee === 'require' || callee === 'jest.mock' || callee === 'jest.requireActual' || callee === 'import') findings.push(`${relative}:${source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1}: R10 ${callee}('${node.arguments[0].text}'); the platform imports nothing from the library`);
      }
      ts.forEachChild(node, visit);
    })(source);
  });
  return findings;
}

/**
 * Every string union in the package's specs, keyed `<file>#<type>.<member>` (`AstryxMaterialViewNativeComponent.ts#
 * NativeProps.appearance`): a member whose type is a union of string literals, or `WithDefault<union, …>`.
 */
export function specUnions(platformRoot) {
  const unions = {};
  const specs = path.join(platformRoot, 'src/specs');
  if (!fs.existsSync(specs)) return unions;
  const literals = type => {
    if (type && ts.isTypeReferenceNode(type) && /(^|\.)WithDefault$/.test(type.typeName.getText()) && type.typeArguments?.length) return literals(type.typeArguments[0]);
    // A lone literal is read too, so a union shrunk to one value is caught (only real unions are recorded).
    if (type && ts.isLiteralTypeNode(type) && ts.isStringLiteral(type.literal)) return [type.literal.text];
    if (!type || !ts.isUnionTypeNode(type)) return null;
    const values = type.types.map(member => (ts.isLiteralTypeNode(member) && ts.isStringLiteral(member.literal) ? member.literal.text : null));
    return values.every(value => value !== null) ? values : null;
  };
  // Recursive: a package that groups its specs in folders (src/specs/controls/…) keys them by their relative path.
  const files = [];
  walk(specs, file => {
    if (/\.ts$/.test(file) && !isTestFile(file)) files.push(posix(path.relative(specs, file)));
  });
  for (const file of files.sort()) {
    const source = ts.createSourceFile(file, fs.readFileSync(path.join(specs, file), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
    const visit = (node, owner) => {
      const name = ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node) ? node.name.text : owner;
      if (ts.isPropertySignature(node) && node.name && owner) {
        const values = literals(node.type);
        if (values) unions[`${file}#${owner}.${node.name.getText(source)}`] = values;
      }
      ts.forEachChild(node, child => visit(child, name));
    };
    visit(source, null);
  }
  return unions;
}

/** R15: shipped string unions neither grow nor shrink (src/specs/shipped-unions.json). */
export function checkFrozenUnions(platformRoot) {
  const findings = [];
  const unions = specUnions(platformRoot);
  if (Object.keys(unions).length === 0) return findings;
  const tablePath = path.join(platformRoot, 'src/specs/shipped-unions.json');
  const table = fs.existsSync(tablePath) ? JSON.parse(fs.readFileSync(tablePath, 'utf8')) : {};
  for (const [key, values] of Object.entries(unions)) {
    const shipped = table[key];
    if (!shipped && values.length < 2) continue;
    if (!shipped) {
      findings.push(`src/specs/shipped-unions.json: R15 ${key} is not recorded (run check-spec-rules --record-unions; once recorded its values are frozen)`);
      continue;
    }
    const added = values.filter(value => !shipped.includes(value));
    const removed = shipped.filter(value => !values.includes(value));
    if (added.length || removed.length) {
      findings.push(`src/specs/${key.split('#')[0]}: R15 ${key} changed a shipped union (${[...added.map(value => `+'${value}'`), ...removed.map(value => `-'${value}'`)].join(', ')}): its values are frozen; new behaviour is a new prop (an older binary's enum parser aborts on a value it does not know)`);
    }
  }
  return findings;
}

/** Adds the unions src/specs/shipped-unions.json does not record yet (never changes a recorded one). */
export function recordUnions(platformRoot) {
  const tablePath = path.join(platformRoot, 'src/specs/shipped-unions.json');
  const table = fs.existsSync(tablePath) ? JSON.parse(fs.readFileSync(tablePath, 'utf8')) : {};
  for (const [key, values] of Object.entries(specUnions(platformRoot))) if (!table[key] && values.length > 1) table[key] = values;
  const sorted = Object.fromEntries(Object.entries(table).sort(([a], [b]) => a.localeCompare(b)));
  if (Object.keys(sorted).length) fs.writeFileSync(tablePath, `${JSON.stringify(sorted, null, 2)}\n`);
}

// ---- R16: typed interfaces, test doubles and contract suites ---------------------------------------------------------------
/** The platform file an entry resolves to: `.` is core.ts (what the package root re-exports), `./host` the navigation hosts' entry, `./<x>` the subpath's index. */
function entryFile(platformRoot, entry) {
  if (entry === '.') return path.join(platformRoot, 'src/core.ts');
  if (entry === './host') return path.join(platformRoot, 'src/navigation/index.ts');
  const match = /^\.\/([a-z]+)$/.exec(entry);
  return match ? path.join(platformRoot, 'src', match[1], 'index.ts') : null;
}

/** The names a file exports — value and type exports from export lists, re-exports and `export const/function/interface/type` declarations. */
function exportNames(file) {
  const values = new Map(); // name → {module: './x' | null, line}
  const types = new Set();
  if (!fs.existsSync(file)) return {values, types};
  const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const at = node => source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
  source.forEachChild(node => {
    if (ts.isExportDeclaration(node) && node.exportClause && ts.isNamedExports(node.exportClause)) {
      const module = node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier) ? node.moduleSpecifier.text : null;
      for (const element of node.exportClause.elements) {
        if (node.isTypeOnly || element.isTypeOnly) types.add(element.name.text);
        else values.set(element.name.text, {module, local: (element.propertyName ?? element.name).text, line: at(element)});
      }
      return;
    }
    const exported = ts.canHaveModifiers(node) && ts.getModifiers(node)?.some(modifier => modifier.kind === ts.SyntaxKind.ExportKeyword);
    if (!exported) return;
    if (ts.isVariableStatement(node)) for (const declaration of node.declarationList.declarations) if (ts.isIdentifier(declaration.name)) values.set(declaration.name.text, {module: null, local: declaration.name.text, line: at(declaration)});
    if (ts.isFunctionDeclaration(node) && node.name) values.set(node.name.text, {module: null, local: node.name.text, line: at(node)});
    if (ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)) types.add(node.name.text);
  });
  return {values, types};
}

/** Resolves a relative module specifier to a source file (`.ts`, `.tsx`, `/index.ts`). */
function resolveModule(from, specifier) {
  const base = path.resolve(path.dirname(from), specifier);
  return ['.ts', '.tsx', '/index.ts', ''].map(ext => base + ext).find(candidate => fs.existsSync(candidate) && fs.statSync(candidate).isFile()) ?? null;
}

/** The declaration of an exported const: `{file, typeName}` — the annotation's type reference name, or null when inferred. */
function constDeclaration(file, name, depth = 0) {
  if (!fs.existsSync(file) || depth > 6) return null;
  const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  let found = null;
  source.forEachChild(node => {
    if (found) return;
    if (ts.isVariableStatement(node)) {
      for (const declaration of node.declarationList.declarations) {
        if (!ts.isIdentifier(declaration.name) || declaration.name.text !== name) continue;
        const type = declaration.type;
        found = {file, typeName: type && ts.isTypeReferenceNode(type) ? type.typeName.getText(source) : type ? type.getText(source) : null, line: source.getLineAndCharacterOfPosition(declaration.getStart(source)).line + 1};
      }
    }
    if (ts.isExportDeclaration(node) && node.exportClause && ts.isNamedExports(node.exportClause) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
      const element = node.exportClause.elements.find(entry => entry.name.text === name && !node.isTypeOnly && !entry.isTypeOnly);
      if (!element) return;
      const target = resolveModule(file, node.moduleSpecifier.text);
      if (target) found = constDeclaration(target, (element.propertyName ?? element.name).text, depth + 1);
    }
  });
  return found;
}

/** The return type a `/testing` double declares: `export const mockX = (…): Type => …` or `export function mockX(…): Type`. */
function doubleReturnType(file, name) {
  if (!fs.existsSync(file)) return null;
  const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  let type = null;
  source.forEachChild(node => {
    if (ts.isFunctionDeclaration(node) && node.name?.text === name && node.type) type = node.type.getText(source);
    if (ts.isVariableStatement(node)) {
      for (const declaration of node.declarationList.declarations) {
        if (!ts.isIdentifier(declaration.name) || declaration.name.text !== name || !declaration.initializer) continue;
        if ((ts.isArrowFunction(declaration.initializer) || ts.isFunctionExpression(declaration.initializer)) && declaration.initializer.type) type = declaration.initializer.type.getText(source);
      }
    }
  });
  return type;
}

/** The view names `mockPlatform({views})` accepts: the keys of testing/index.ts's VIEW_NAMES table. */
function scriptableViews(platformRoot) {
  const text = fs.existsSync(path.join(platformRoot, 'src/testing/index.ts')) ? fs.readFileSync(path.join(platformRoot, 'src/testing/index.ts'), 'utf8') : '';
  // Read from the AST: the table's layout (one key per line or several, quoted keys) is not its content.
  const source = ts.createSourceFile('index.ts', text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const names = new Set();
  const visit = node => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === 'VIEW_NAMES' && node.initializer) {
      let value = node.initializer;
      while (ts.isAsExpression(value) || ts.isSatisfiesExpression?.(value) || ts.isParenthesizedExpression(value)) value = value.expression;
      if (ts.isObjectLiteralExpression(value)) {
        for (const property of value.properties) if (property.name && (ts.isIdentifier(property.name) || ts.isStringLiteral(property.name))) names.add(property.name.text);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return names;
}

/** Probes an opt-in entry exports that are not a view's (`is<View>Available`): a module's probe, a deprecated alias of an object's. */
const NON_VIEW_PROBES = new Set(['isImageDecodingAvailable', 'isAndroidDatePickerAvailable', 'isStackHostAvailable', 'isTabsHostAvailable']);
/** The one `Astryx*` object outside the object rule: the registry, whose interface is its own. */
const UNTYPED_OBJECTS = new Set(['AstryxPlatform']);

/** Each declaration's `testing` field (object | array), validated: `{interface, double, contract}`, each `{entry, name}`. */
function testingFields(platformRoot, exportsKeys) {
  const findings = [];
  const fields = [];
  const dir = path.join(platformRoot, 'declarations');
  if (!fs.existsSync(dir)) return {findings, fields};
  for (const file of fs.readdirSync(dir).filter(name => name.endsWith('.json') && name !== 'schema.json' && name !== 'index.json').sort()) {
    const where = `declarations/${file}`;
    const decl = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
    if (decl.testing === undefined) {
      if (!decl.internal && decl.status !== 'reserved') findings.push(`${where}: R16 no \`testing\` field (the entry's typed interface, double and contract suite; an internal or reserved capability is exempt)`);
      continue;
    }
    const list = Array.isArray(decl.testing) ? decl.testing : [decl.testing];
    list.forEach((field, index) => {
      const label = `${where}${Array.isArray(decl.testing) ? `[${index}]` : ''}`;
      for (const key of ['interface', 'double', 'contract']) {
        const ref = field?.[key];
        if (!ref || typeof ref.entry !== 'string' || typeof ref.name !== 'string') {
          findings.push(`${label}: R16 testing.${key} is {entry, name}`);
          return;
        }
        if (!/^[A-Za-z_$][\w$]*$/.test(ref.name)) findings.push(`${label}: R16 testing.${key}.name \`${ref.name}\` is not an identifier`);
        if (!exportsKeys.has(ref.entry)) findings.push(`${label}: R16 testing.${key}.entry \`${ref.entry}\` is not an exports key of the package`);
      }
      fields.push({label, capability: decl.capability, ...field});
    });
  }
  return {findings, fields};
}

/**
 * R16: every capability entry has a typed interface, a `/testing` double and a contract suite (the declarations' `testing`
 * fields), every `Astryx<Noun>` object an entry exports has its `Astryx<Noun>Api` interface and `mock<Noun>()` double, and
 * every view probe an opt-in entry exports is scriptable by its view's name.
 */
export function checkCapabilityDoubles(platformRoot) {
  const manifest = path.join(platformRoot, '../package.json');
  const exportsKeys = new Set(fs.existsSync(manifest) ? Object.keys(JSON.parse(fs.readFileSync(manifest, 'utf8')).exports ?? {}) : ['.', './testing', './host']);
  const {findings, fields} = testingFields(platformRoot, exportsKeys);
  if (fields.length === 0) return findings;
  const testingIndex = path.join(platformRoot, 'src/testing/index.ts');
  const testing = exportNames(testingIndex);
  const doubles = path.join(platformRoot, 'src/testing/doubles.ts');
  const contractsIndex = fs.existsSync(path.join(platformRoot, 'src/contracts/index.ts')) ? fs.readFileSync(path.join(platformRoot, 'src/contracts/index.ts'), 'utf8') : '';
  const views = scriptableViews(platformRoot);
  const covered = new Set();
  for (const field of fields) {
    const file = entryFile(platformRoot, field.interface.entry);
    const relative = file ? path.relative(platformRoot, file) : field.interface.entry;
    if (!file || !fs.existsSync(file)) {
      findings.push(`${field.label}: R16 the entry \`${field.interface.entry}\` has no platform file (${relative})`);
      continue;
    }
    covered.add(file);
    const entry = exportNames(file);
    if (!entry.types.has(field.interface.name) && !entry.values.has(field.interface.name)) findings.push(`${relative}: R16 does not export the entry interface \`${field.interface.name}\` (${field.label})`);
    if (field.double.entry !== './testing' || !testing.values.has(field.double.name)) findings.push(`src/testing/index.ts: R16 does not export the double \`${field.double.name}\` (${field.label})`);
    const returns = doubleReturnType(doubles, field.double.name);
    if (returns !== field.interface.name) findings.push(`src/testing/doubles.ts: R16 \`${field.double.name}\` returns ${returns ? `\`${returns}\`` : 'no declared type'}; the double returns the entry interface \`${field.interface.name}\``);
    if (field.contract.entry !== './testing' || !testing.values.has(field.contract.name)) findings.push(`src/testing/index.ts: R16 does not export the contract suite \`${field.contract.name}\` (${field.label})`);
    if (!new RegExp(`\\b${field.contract.name}\\b`).test(contractsIndex)) findings.push(`src/contracts/index.ts: R16 does not list \`${field.contract.name}\` (every suite is in CONTRACTS, for the runners)`);
    // Every object the entry exports: its interface, exported beside it; its double, typed as that interface.
    for (const [name, info] of entry.values) {
      if (!/^Astryx[A-Z]/.test(name) || UNTYPED_OBJECTS.has(name)) continue;
      const declaration = info.module ? constDeclaration(resolveModule(file, info.module) ?? '', info.local) : constDeclaration(file, name);
      if (!declaration) continue; // a function or class named Astryx*, or an unresolved re-export: not an object
      const api = `${name}Api`;
      if (declaration.typeName !== api) findings.push(`${path.relative(platformRoot, declaration.file)}:${declaration.line}: R16 \`${name}\` is declared as ${declaration.typeName ? `\`${declaration.typeName}\`` : 'an inferred type'}; a public object is declared as its exported interface \`${api}\``);
      if (!entry.types.has(api)) findings.push(`${relative}: R16 does not export the interface \`${api}\` beside \`${name}\``);
      const double = `mock${name.slice('Astryx'.length)}`;
      if (!testing.values.has(double)) findings.push(`src/testing/index.ts: R16 no double \`${double}()\` for \`${name}\` (${relative})`);
      else if (doubleReturnType(doubles, double) !== api) findings.push(`src/testing/doubles.ts: R16 \`${double}\` is not typed as \`${api}\``);
    }
    // Every view probe an opt-in entry exports is scriptable by its view's name.
    if (field.interface.entry === '.' || field.interface.entry === './host') continue;
    for (const [name] of entry.values) {
      const match = /^is([A-Z]\w*)Available$/.exec(name);
      if (!match || NON_VIEW_PROBES.has(name)) continue;
      if (!views.has(match[1]) && !views.has(`${match[1]}View`)) findings.push(`${relative}: R16 the probe \`${name}\` has no view in /testing's \`views\` table (mockPlatform({views: {${match[1]}: true}}) cannot script it)`);
    }
  }
  // Core's three entries are each declared (the root, storage and network).
  for (const entry of ['.', './storage', './network']) {
    const file = entryFile(platformRoot, entry);
    if (file && fs.existsSync(file) && !covered.has(file)) findings.push(`declarations/core.json: R16 testing does not cover the \`${entry}\` entry`);
  }
  return findings;
}

/** Every rule, for the platform package at `platformRoot`. */
export function checkAll(platformRoot = PACKAGE_ROOT) {
  return [...checkFrozenUnions(platformRoot), ...checkPlatformSpecRules(platformRoot), ...checkSpecHeaders(platformRoot), ...checkPlatformTags(platformRoot), ...checkRootExports(platformRoot), ...checkRootResultShapes(platformRoot), ...checkLayering(platformRoot), ...checkCapabilityDoubles(platformRoot)];
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const rootIndex = process.argv.indexOf('--root');
  const root = rootIndex > 0 ? path.resolve(process.argv[rootIndex + 1]) : PACKAGE_ROOT;
  if (process.argv.includes('--record-unions')) recordUnions(root);
  const findings = checkAll(root);
  if (findings.length) {
    console.error(`check:spec-rules: FAIL (${findings.length})\n  ${findings.join('\n  ')}`);
    process.exitCode = 1;
  } else {
    console.log('check:spec-rules: PASS');
  }
}
