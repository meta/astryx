#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

// Builds the package's published JavaScript and type declarations into lib/ (the packed `exports` point `default` and
// `types` there; scripts/release/publish-manifest.mjs `libExports`):
//   lib/<path>.js     every shippable source under src/ and platform/src/, compiled by Babel with React Native's preset
//                     (module:@react-native/babel-preset, production env, helpers inlined: no @babel/runtime
//                     dependency): plain CommonJS that node, Jest without a
//                     transformIgnorePatterns entry, and Metro load as they are. Platform files keep their suffix
//                     (Button.ios.tsx → lib/…/Button.ios.js).
//   lib/<path>.d.ts   their declarations, from `tsc --emitDeclarationOnly` with the package's own compiler options
//                     (packages/react-native/tsconfig.json for src/, platform/tsconfig.json for platform/src/).
// Comments: lib/ JavaScript is printed without comments (licence lines and minifier annotations kept, KEPT_COMMENT), and
// every file's program is checked equal to the commented one (astEqual); a difference fails the build. lib/ ships no
// source maps (Metro's own maps point at these files, which stay pretty-printed). `--keep-comments` keeps them all.
// Assets and JSON stay where they are: a compiled file's relative import of a non-code file (`./icon.png`, `./x.json`)
// points back at the shipped source copy (`../../src/…/icon.png`), so nothing is shipped twice.
//
//   node packages/react-native/scripts/build-lib.mjs [--package <dir>] [--app <the example app>] [--out <dir>] [--keep-comments]
//
// Needs the toolchain (the example app's node_modules, else the package's own development dependencies: @babel/core,
// @react-native/babel-preset, typescript).
// The packers call buildLib() on their staged copy; `npm run build:lib` builds the checkout's lib/ (ignored).
// Run it on a Linux runner, not the shared Mac (repository rule for tsc and Babel).

import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {RefusedDelete, ownedCheck, ownedRemove, writeMarker} from './owned-dir.mjs';
import {docAppFolder} from './docApp.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const PACKAGE_DIR = path.resolve(HERE, '..');
// The repository's example app (the folder the root `.doc-app` file names); a checkout without one builds with the package's
// own development dependencies.
const DOC_APP = docAppFolder();
export const DEFAULT_APP_DIR = DOC_APP ? path.resolve(PACKAGE_DIR, '../..', DOC_APP) : PACKAGE_DIR;
/**
 * The marker build-lib writes into lib/ first (./owned-dir.mjs): lib/ is replaced on every build, and only a lib/
 * carrying it, or an empty one, ever is. The packers leave it out of the tarball (`!lib/.astryx-build-lib` in `files`).
 */
export const LIB_MARKER = '.astryx-build-lib';
/** The source trees the build compiles (relative to the package). */
export const SOURCE_ROOTS = ['src', 'platform/src'];
const CODE = /\.(tsx?|jsx?|mjs|cjs)$/;
/** Non-code files a source imports (assets, JSON): these stay in src/, and a compiled import points back there. A name
 * with any other dot (`./Button.contract`, `./theme.styles`) is a module that has its own compiled file in lib/. */
export const ASSET = /\.(json|png|jpe?g|gif|webp|bmp|svg|mp4|m4a|mp3|wav|aac|ttf|otf|lottie|html|txt|md)$/i;
const COMPILED = /\.(tsx?|jsx?)$/;
/** Files that never ship (tests, type tests, fixtures), mirroring the package's `files` negations. */
export const NOT_SHIPPED = [/\.test\.[cm]?[jt]sx?$/, /(^|\/)__tests__\//, /(^|\/)__snapshots__\//, /(^|\/)__mocks__\//, /\.typecheck(\.[a-z]+)?\.ts$/, /\.d\.ts$/];

const posix = p => p.split(path.sep).join('/');

/** The shippable code files under the source roots, relative to the package (sorted). */
export function sourceFiles(pkgDir) {
  const out = [];
  const walk = dir => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else {
        const rel = posix(path.relative(pkgDir, full));
        if (COMPILED.test(rel) && !NOT_SHIPPED.some(pattern => pattern.test(rel))) out.push(rel);
      }
    }
  };
  for (const root of SOURCE_ROOTS) walk(path.join(pkgDir, root));
  return out.sort();
}

/** `lib/<path>` for a source path, with the given extension (`.js`, `.d.ts`). */
export const libPath = (rel, ext) => `lib/${rel.replace(COMPILED, '')}${ext}`;

/**
 * A relative import of a non-code file (an asset or JSON), rewritten from the compiled file's place in lib/ to the
 * shipped source copy; any other specifier unchanged.
 */
export function assetSpecifier(specifier, sourceRel, outRel) {
  if (!specifier.startsWith('.') || !ASSET.test(specifier)) return specifier;
  const target = path.posix.normalize(path.posix.join(path.posix.dirname(sourceRel), specifier));
  let rewritten = path.posix.relative(path.posix.dirname(outRel), target);
  if (!rewritten.startsWith('.')) rewritten = `./${rewritten}`;
  return rewritten;
}

/**
 * A Babel plugin for the second pass (over the compiled CommonJS, so every module reference is a require() call and each
 * is rewritten exactly once): assetSpecifier on every require() and import() string.
 */
function assetPathsPlugin({types: t}, {sourceRel, outRel}) {
  return {
    visitor: {
      CallExpression(p) {
        const callee = p.node.callee;
        const first = p.node.arguments[0];
        if ((t.isIdentifier(callee, {name: 'require'}) || t.isImport(callee)) && first && t.isStringLiteral(first)) first.value = assetSpecifier(first.value, sourceRel, outRel);
      },
    },
  };
}

/** The repository toolchain the build runs on, resolved from the app's node_modules. */
export function toolchain(appDir = DEFAULT_APP_DIR) {
  const req = createRequire(path.join(appDir, 'package.json'));
  try {
    return {babel: req('@babel/core'), preset: req.resolve('@react-native/babel-preset'), ts: req('typescript')};
  } catch (error) {
    throw new Error(`build-lib: the toolchain is not installed in ${appDir}/node_modules (install it first: pnpm install, or npm ci on a tree with package-lock.json): ${error.message}`);
  }
}

/** Compiles every shippable source to lib/<path>.js; returns the files written (relative to the package). */
export function compileJs(pkgDir, {babel, preset}, files = sourceFiles(pkgDir), {stripComments = true} = {}) {
  const written = [];
  const astDiffs = [];
  const previous = {BABEL_ENV: process.env.BABEL_ENV, NODE_ENV: process.env.NODE_ENV};
  process.env.BABEL_ENV = 'production';
  process.env.NODE_ENV = 'production';
  try {
    for (const rel of files) {
      const outRel = libPath(rel, '.js');
      const common = {filename: path.join(pkgDir, rel), cwd: pkgDir, root: pkgDir, babelrc: false, configFile: false, envName: 'production', sourceMaps: false, comments: true};
      // enableBabelRuntime: false inlines Babel's helpers, so lib/ needs no @babel/runtime dependency in the app.
      const compiled = babel.transformFileSync(path.join(pkgDir, rel), {...common, presets: [[preset, {dev: false, enableBabelRuntime: false}]]});
      // Second pass: asset and JSON requires point back at the shipped source copy (once each).
      const result = babel.transformSync(compiled.code, {...common, filename: path.join(pkgDir, outRel), sourceType: 'script', plugins: [[assetPathsPlugin, {sourceRel: rel, outRel}]]});
      // Third pass (stripComments): the same program printed again without its comments, except licence lines and the
      // minifier annotations (KEPT_COMMENT); the AST is checked equal to the commented one, file by file, so the shipped
      // JavaScript runs exactly as the commented one (astEqual: locations, comments and formatting-only `extra` fields aside).
      let code = result.code;
      if (stripComments) {
        const stripped = babel.transformSync(code, {...common, filename: path.join(pkgDir, outRel), sourceType: 'script', plugins: [], shouldPrintComment: keptComment}).code;
        if (!astEqual(babel, code, stripped, outRel)) astDiffs.push(outRel);
        else code = stripped;
      }
      fs.mkdirSync(path.dirname(path.join(pkgDir, outRel)), {recursive: true});
      fs.writeFileSync(path.join(pkgDir, outRel), code.endsWith('\n') ? code : `${code}\n`);
      written.push(outRel);
    }
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
  if (astDiffs.length) throw new Error(`build-lib: stripping comments changed the program of ${astDiffs.length} file(s) (nothing is shipped from a build with an AST difference): ${astDiffs.slice(0, 10).join(', ')}${astDiffs.length > 10 ? ', …' : ''}`);
  return written;
}

/**
 * The comments lib/ JavaScript keeps when stripComments is on: licence and copyright lines, and the annotations a
 * minifier reads (`#__PURE__`, `#__NO_SIDE_EFFECTS__`), so a bundle is minified exactly as from the commented sources.
 */
export const KEPT_COMMENT = /copyright|@license|@preserve|spdx-license-identifier|^\s*!|[#@]__(?:PURE|NO_SIDE_EFFECTS)__/i;
export const keptComment = text => KEPT_COMMENT.test(text);

/** AST fields that are positions, comments or formatting only: two programs equal but for these run the same. */
const AST_IGNORED = new Set(['start', 'end', 'loc', 'range', 'leadingComments', 'trailingComments', 'innerComments', 'comments', 'extra', 'tokens', 'errors']);
function normalAst(node) {
  if (Array.isArray(node)) return node.map(normalAst);
  if (node && typeof node === 'object') {
    const out = {};
    for (const key of Object.keys(node).sort()) if (!AST_IGNORED.has(key)) out[key] = normalAst(node[key]);
    return out;
  }
  return node;
}

/** Whether two JavaScript texts parse to the same program (positions, comments and formatting-only fields aside). */
export function astEqual(babel, a, b, filename = 'file.js') {
  const parse = text => babel.parseSync(text, {filename, babelrc: false, configFile: false, sourceType: 'script', parserOpts: {allowReturnOutsideFunction: true}}).program;
  return JSON.stringify(normalAst(parse(a))) === JSON.stringify(normalAst(parse(b)));
}

/** Relative imports of non-code files in an emitted declaration, pointed back at the shipped source copy. */
function fixDeclaration(text, sourceRel, outRel) {
  return text.replace(/(\bfrom\s+|\bimport\s*\(\s*|\brequire\s*\(\s*)(['"])(\.[^'"]+)\2/g, (match, lead, quote, specifier) => `${lead}${quote}${assetSpecifier(specifier, sourceRel, outRel)}${quote}`);
}

/**
 * Emits lib/<path>.d.ts for every shippable source, one TypeScript program per source tree with that tree's compiler
 * options (its tsconfig, `extends` and relative paths resolved from `pkgDir`; the example app's node_modules are reached
 * through its folder beside the package, linked to `appDir` when `pkgDir` is a staged copy). Returns
 * {written, diagnostics}: diagnostics are TypeScript's pre-emit errors, as text.
 */
export function emitDeclarations(pkgDir, {ts}, files = sourceFiles(pkgDir)) {
  // src/ is type-checked per platform (tsconfig.json for the shared files, tsconfig.ios.json / tsconfig.android.json with
  // their module suffixes for the platform files); platform/src/ by its own tsconfig. Each program writes only its own
  // roots' declarations.
  const suffixed = suffix => rel => new RegExp(`\\.${suffix}\\.tsx?$`).test(rel);
  const inSrc = files.filter(rel => rel.startsWith('src/'));
  const configFor = name => (fs.existsSync(path.join(pkgDir, name)) ? path.join(pkgDir, name) : path.join(pkgDir, 'tsconfig.json'));
  const programs = [
    {config: path.join(pkgDir, 'tsconfig.json'), files: inSrc.filter(rel => !suffixed('ios')(rel) && !suffixed('android')(rel))},
    {config: configFor('tsconfig.ios.json'), files: inSrc.filter(suffixed('ios'))},
    {config: configFor('tsconfig.android.json'), files: inSrc.filter(suffixed('android'))},
    {config: path.join(pkgDir, 'platform', 'tsconfig.json'), files: files.filter(rel => rel.startsWith('platform/src/'))},
  ];
  const written = new Set();
  const diagnostics = [];
  for (const {config, files: roots} of programs) {
    if (roots.length === 0) continue;
    const parsed = ts.getParsedCommandLineOfConfigFile(config, {}, {...ts.sys, onUnRecoverableConfigFileDiagnostic: d => diagnostics.push(ts.flattenDiagnosticMessageText(d.messageText, '\n'))});
    if (!parsed) continue;
    const options = {
      ...parsed.options,
      noEmit: false,
      declaration: true,
      emitDeclarationOnly: true,
      declarationMap: false,
      sourceMap: false,
      composite: false,
      incremental: false,
      tsBuildInfoFile: undefined,
      rootDir: pkgDir,
      outDir: path.join(pkgDir, 'lib'),
      noEmitOnError: false,
    };
    const program = ts.createProgram(roots.map(rel => path.join(pkgDir, rel)), options);
    const pre = ts.getPreEmitDiagnostics(program).filter(d => d.category === ts.DiagnosticCategory.Error);
    for (const d of pre) {
      const where = d.file ? `${posix(path.relative(pkgDir, d.file.fileName))}:${d.file.getLineAndCharacterOfPosition(d.start ?? 0).line + 1}: ` : '';
      diagnostics.push(`${where}${ts.flattenDiagnosticMessageText(d.messageText, '\n')}`);
    }
    const own = new Set(roots);
    program.emit(undefined, (fileName, text) => {
      const outRel = posix(path.relative(pkgDir, fileName));
      if (!outRel.startsWith('lib/') || !outRel.endsWith('.d.ts')) return;
      const sourceRel = outRel.slice('lib/'.length).replace(/\.d\.ts$/, '');
      const source = roots.find(rel => rel.replace(COMPILED, '') === sourceRel);
      if (!source || !own.has(source)) return; // another program's file (it writes its own) or not shippable
      fs.mkdirSync(path.dirname(fileName), {recursive: true});
      fs.writeFileSync(fileName, fixDeclaration(text, source, outRel));
      written.add(outRel);
    }, undefined, true);
  }
  return {written: [...written].sort(), diagnostics: [...new Set(diagnostics)]};
}

/** True when `file` exists as an entry, even a link whose target is missing. */
function lexists(file) {
  try {
    fs.lstatSync(file);
    return true;
  } catch {
    return false;
  }
}

/**
 * Builds lib/ for the package at `pkgDir` (a checkout or a staged copy): JS for every shippable source, declarations,
 * and a report. Throws when a source has no compiled JS or no declaration, or (with `strict`) on any TypeScript error.
 */
export function buildLib({pkgDir = PACKAGE_DIR, appDir = DEFAULT_APP_DIR, strict = true, stripComments = true, log = () => {}} = {}) {
  // `--package` names the folder whose lib/ is replaced: checked first, before anything is linked, written or removed.
  const lib = path.join(path.resolve(pkgDir), 'lib');
  try {
    ownedCheck(lib, LIB_MARKER);
  } catch (error) {
    if (error instanceof RefusedDelete && error.reason === 'foreign') error.message = `build-lib: ${error.message} (a lib/ an earlier build-lib wrote before its ${LIB_MARKER} marker existed: delete it yourself once)`;
    else if (error instanceof RefusedDelete) error.message = `build-lib: ${error.message}`;
    throw error;
  }
  // A staged copy has no example app beside it: link the app (its tsconfig and node_modules) where the package's relative
  // paths expect it.
  const appLink = DOC_APP ? path.resolve(pkgDir, '../..', DOC_APP) : null;
  if (appLink && !fs.existsSync(appLink)) {
    fs.mkdirSync(path.dirname(appLink), {recursive: true});
    fs.symlinkSync(path.resolve(appDir), appLink, 'dir');
  }
  // The package resolves its tsconfig base and type packages from its own node_modules (a link to the app's install in
  // this repository, made by the app's postinstall); a staged copy has none, so it gets the same link.
  const ownModules = path.join(path.resolve(pkgDir), 'node_modules');
  const appModules = path.join(path.resolve(appDir), 'node_modules');
  if (path.resolve(appDir) !== path.resolve(pkgDir) && fs.existsSync(appModules) && !lexists(ownModules)) fs.symlinkSync(appModules, ownModules, 'dir');
  const tools = toolchain(appDir);
  ownedRemove(lib, LIB_MARKER);
  fs.mkdirSync(lib, {recursive: true});
  writeMarker(lib, LIB_MARKER, 'packages/react-native/scripts/build-lib.mjs (the built lib/; replaced on every build)');
  const files = sourceFiles(pkgDir);
  const js = compileJs(pkgDir, tools, files, {stripComments});
  const {written: dts, diagnostics} = emitDeclarations(pkgDir, tools, files);
  const missingDts = files.filter(rel => !dts.includes(libPath(rel, '.d.ts')));
  log(`build-lib: ${js.length} JS files and ${dts.length} declarations in lib/ (${files.length} sources)${stripComments ? '; JS comments stripped, every file AST-identical' : ''}${diagnostics.length ? `; ${diagnostics.length} TypeScript error(s)` : ''}`);
  const problems = [];
  if (strict && diagnostics.length) problems.push(`TypeScript errors while emitting declarations:\n    ${diagnostics.slice(0, 40).join('\n    ')}${diagnostics.length > 40 ? `\n    … ${diagnostics.length - 40} more` : ''}`);
  if (missingDts.length) problems.push(`no declaration emitted for ${missingDts.length} source(s): ${missingDts.slice(0, 10).join(', ')}${missingDts.length > 10 ? ', …' : ''}`);
  if (problems.length) throw new Error(`build-lib: ${problems.join('\n  ')}`);
  return {files, js, dts, diagnostics};
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  const value = flag => (argv.includes(flag) ? path.resolve(argv[argv.indexOf(flag) + 1]) : undefined);
  try {
    buildLib({pkgDir: value('--package') ?? PACKAGE_DIR, appDir: value('--app') ?? DEFAULT_APP_DIR, strict: !argv.includes('--allow-type-errors'), stripComments: !argv.includes('--keep-comments'), log: console.log});
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
