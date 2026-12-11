#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

// Deprecation hygiene for @astryxdesign/react-native (platform/README.md, "Spec evolution rules" 12, 17 and 18), over the
// whole package: the library's src/, the platform's src/ and plugin/, and package.json's `exports` map.
// Run by `npm run platform:check:deprecations` (part of `platform:verify`).
//
//   R12 every `@deprecated` tag names the release that removes the member, in one sentence everywhere:
//       `Removed in <major.minor.patch>.` (`Removed in 0.8.0.` for the aliases deprecated on core's 0.7 line). A `@deprecated` in a `//` or `/* */`
//       comment is not a doc tag (TypeScript and editors never see it) and fails too: it belongs in the member's — or,
//       for a whole entry, the file's leading — `/** … */` comment. One exception, for a path a platform cannot yet do
//       without (API lead ruling P2-10: never deprecate away the only Android path): the sentence may instead be
//       `Removed no earlier than the minor after <condition>.` (the React Navigation binding: "the minor after the Android
//       native stack host ships"). It names no release, so R17 and R18 do not apply until a release replaces it.
//   R17 the named release is ahead of package.json's version and a breaking release: while the package is 0.x, a later
//       `0.<minor>.0` (or `1.0.0`); from 1.0 on, a later `<major>.0.0` (semver: a removal is breaking). Pre-release tags
//       are ignored on both sides (`0.1.0-rc.1` is 0.1.0 here).
//   R18 the teeth: once package.json's version reaches a named release (`0.8.0-rc.1` has reached `0.8.0`: a release
//       candidate carries the release's surface), every member still tagged with it fails — so the release commit fails
//       until the deprecated exports, members and entries are deleted — and every `exports` key still points at a file
//       (an entry deleted without its key fails here rather than in a consumer's resolver).
//   The same three rules hold outside TypeScript, over the shipped native and build files (platform/android/build.gradle,
//   the Podfile helper, the podspec, Package.swift, platform/ios, platform/android/src, platform/common; tests aside):
//   every `Removed in <version>.` phrase is held to R17 and R18, and the package's own deprecation notices — a
//   `[astryx] … is deprecated` warning, a Kotlin `@Deprecated(…)` on the package's own declaration (an `override` of a
//   deprecated framework method is not the package's), an Objective-C `__attribute__((deprecated(…)))` /
//   `DEPRECATED_MSG_ATTRIBUTE(…)` or a Swift `@available(*, deprecated, …)` — carry the phrase (R12).
//
//   Comments are read with TypeScript's scanner, so a `/** @deprecated */` inside a string or template literal is text,
//   not a tag. Without TypeScript (a checkout without the package's development dependencies installed) the walk falls back to comment patterns
//   and says so: a comment-shaped string literal then counts.
//
// `--inventory` lists the deprecated public exports per `exports` entry with their removal release (the type checker's
// view, alias and target tags; slower): `--inventory --json` prints it as JSON, the default prints a Markdown table.
// `--root <packageRoot>` checks another tree with the same layout (the Jest test's temp-tree fixtures).
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
/** The package root (package.json, src/, platform/). */
export const PACKAGE_ROOT = path.resolve(here, '../..');

/** The sentence every `@deprecated` tag ends with (R12): the release that removes the member. */
export const REMOVAL_VERSION = /Removed in (\d+)\.(\d+)\.(\d+)\./g;
/**
 * R12's one exception (ruling P2-10): exactly `Removed no earlier than the minor after <named event>.`, the event a
 * definite noun phrase of at least three words (`the Android native stack host ships`), never a vague one.
 */
export const CONDITIONAL_REMOVAL = /Removed no earlier than the minor after (the [A-Za-z][\w-]*(?: [\w-]+){2,})\./;
/** Words that make the event vague rather than named: a time or a release, not a thing that happens. */
const VAGUE_EVENT = /\b(?:next|later|future|some|someday|eventually|soon|release|version|tbd|whenever)\b/i;

/** Whether a doc comment's text carries R12's conditional sentence with a named event. */
export function hasConditionalRemoval(text) {
  const hit = CONDITIONAL_REMOVAL.exec(text.replace(/\s*\n\s*\*\s*/g, ' '));
  return hit !== null && !VAGUE_EVENT.test(hit[1]);
}

/** The trees whose doc comments the rules read, relative to the package root. */
export const SOURCE_TREES = ['src', 'platform/src', 'platform/plugin'];
/** Shipped single files read too. */
export const SOURCE_FILES = [];

const posix = value => value.split(path.sep).join('/');
const isTestFile = relative => /\.test\.[jt]sx?$/.test(relative) || /\.typecheck\.tsx?$/.test(relative) || /(^|\/)(__tests__|__snapshots__)\//.test(relative);

/** `X.Y.Z[-pre]` → `{major, minor, patch, prerelease}` (`null` for anything else). */
export function parseVersion(text) {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(String(text).trim());
  if (!match) return null;
  return {major: Number(match[1]), minor: Number(match[2]), patch: Number(match[3]), prerelease: match[4] ?? null};
}

/** Orders two versions by their release parts only (pre-release tags aside). */
export function compareReleases(a, b) {
  return a.major - b.major || a.minor - b.minor || a.patch - b.patch;
}

/** Whether `release` is a breaking boundary ahead of `current` (R17). */
export function isBreakingAhead(release, current) {
  if (compareReleases(release, current) <= 0) return false;
  if (release.patch !== 0) return false;
  // 0.x: a later minor is the breaking release (1.0.0 too). From 1.0: only a later major.
  return release.major === 0 || release.minor === 0;
}

const format = version => `${version.major}.${version.minor}.${version.patch}`;

function walk(directory, visit) {
  if (!fs.existsSync(directory)) return;
  for (const entry of fs.readdirSync(directory, {withFileTypes: true}).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(full, visit);
    else if (/\.(ts|tsx|js|jsx|mjs|cjs)$/.test(entry.name)) visit(full);
  }
}

/** Every source file the rules read, as `{file, relative}` from the package root. */
export function sourceFiles(root) {
  const files = [];
  for (const tree of SOURCE_TREES) {
    walk(path.join(root, tree), file => {
      const relative = posix(path.relative(root, file));
      if (!isTestFile(relative)) files.push({file, relative});
    });
  }
  for (const single of SOURCE_FILES) {
    const file = path.join(root, single);
    if (fs.existsSync(file)) files.push({file, relative: single});
  }
  return files;
}

/** What a doc comment deprecates, for a finding's message: the code on its line after it, else the next code line. */
function declarationAfter(text, end) {
  const [sameLine, ...rest] = text.slice(end).split('\n');
  const name = line => line.trim().replace(/^\|\s*/, '').replace(/\s*[{=:(<].*$/, '').replace(/^(?:(?:export|declare|default|readonly|abstract|async|static|public|private|protected|override)\s+)*(?:(?:const|let|var|function\*?|type|interface|class|enum|namespace)\s+)?/, '').replace(/[,;?]+$/, '').trim().slice(0, 80);
  if (sameLine.trim() !== '') return name(sameLine);
  for (const line of rest) {
    const trimmed = line.trim();
    if (trimmed === '' || trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) continue;
    return name(trimmed) || trimmed.slice(0, 80);
  }
  return '';
}

let typescriptModule;
/** TypeScript when the app's install has it (`null` without; `ASTRYX_CHECK_DEPRECATIONS_NO_TYPESCRIPT=1` forces the fallback). */
function typescript() {
  if (typescriptModule === undefined) {
    try {
      typescriptModule = process.env.ASTRYX_CHECK_DEPRECATIONS_NO_TYPESCRIPT ? null : loadTypeScript(PACKAGE_ROOT);
    } catch {
      typescriptModule = null;
    }
  }
  return typescriptModule;
}

/** Whether the comment walk has TypeScript's scanner (else comments come from patterns). */
export const hasTypeScript = () => typescript() !== null;

/** The fallback without TypeScript: `/* … *\/` blocks and `//` lines read by pattern (a comment-shaped string counts). */
function commentsByPattern(text) {
  const comments = [];
  for (const match of text.matchAll(/\/\*[\s\S]*?\*\/|^[^\S\n]*\/\/[^\n]*/gm)) {
    const start = match.index + match[0].length - match[0].trimStart().length;
    comments.push({start, end: match.index + match[0].length, text: match[0].trimStart(), doc: match[0].trimStart().startsWith('/**') && match[0].trim().length > 4});
  }
  return comments.sort((a, b) => a.start - b.start);
}

/** Token texts after which a `/` starts a regular expression, not a division (the parser's heuristic, shortened). */
const BEFORE_REGEX = new Set(['(', ',', '=', ':', '[', '!', '&', '|', '?', '{', '}', ';', '+', '-', '*', '%', '<', '>', '~', '^', '&&', '||', '??', '=>', '==', '===', '!=', '!==', 'return', 'typeof', 'case', 'do', 'else', 'in', 'instanceof', 'new', 'throw', 'void', 'delete', 'yield', 'await', null]);

/**
 * The comments of a TypeScript or JavaScript source, through TypeScript's scanner: `{start, end, text, doc}` (`doc` for
 * a `/** … *\/` comment). Strings, template literals (substitutions included) and regular expressions are skipped as the
 * parser would skip them, so a comment-shaped string is not a comment.
 */
export function commentsOf(text, jsx = false) {
  const ts = typescript();
  if (ts === null) return commentsByPattern(text);
  const scanner = ts.createScanner(ts.ScriptTarget.Latest, false, jsx ? ts.LanguageVariant.JSX : ts.LanguageVariant.Standard, text);
  const comments = [];
  const substitutions = []; // open template substitutions: the brace depth inside each
  let previous = null;
  let token = scanner.scan();
  while (token !== ts.SyntaxKind.EndOfFileToken) {
    if (token === ts.SyntaxKind.MultiLineCommentTrivia || token === ts.SyntaxKind.SingleLineCommentTrivia) {
      const start = scanner.getTokenStart();
      const end = scanner.getTokenEnd();
      comments.push({start, end, text: text.slice(start, end), doc: token === ts.SyntaxKind.MultiLineCommentTrivia && text.startsWith('/**', start) && end - start > 4});
    } else if (token === ts.SyntaxKind.TemplateHead) {
      substitutions.push(0);
    } else if (token === ts.SyntaxKind.OpenBraceToken && substitutions.length) {
      substitutions[substitutions.length - 1] += 1;
    } else if (token === ts.SyntaxKind.CloseBraceToken && substitutions.length) {
      if (substitutions[substitutions.length - 1] === 0) {
        token = scanner.reScanTemplateToken(false);
        if (token === ts.SyntaxKind.TemplateTail) substitutions.pop();
      } else substitutions[substitutions.length - 1] -= 1;
    } else if ((token === ts.SyntaxKind.SlashToken || token === ts.SyntaxKind.SlashEqualsToken) && BEFORE_REGEX.has(previous)) {
      token = scanner.reScanSlashToken();
    }
    if (token !== ts.SyntaxKind.WhitespaceTrivia && token !== ts.SyntaxKind.NewLineTrivia && token !== ts.SyntaxKind.MultiLineCommentTrivia && token !== ts.SyntaxKind.SingleLineCommentTrivia) {
      previous = ts.tokenToString(token) ?? (token === ts.SyntaxKind.Identifier ? 'identifier' : 'literal');
    }
    token = scanner.scan();
  }
  return comments;
}

/**
 * The `@deprecated` tags of one source text: `{line, comment, versions, declaration, entry}` per doc comment carrying the
 * tag (`entry` when it is the file's leading `@packageDocumentation` comment: a deprecated entry), and `{line, nonDoc:
 * true}` for a `@deprecated` in a `//` or plain block comment (R12). Comments come from TypeScript's scanner.
 */
export function deprecationTags(text, jsx = false) {
  const tags = [];
  const lineOf = index => text.slice(0, index).split('\n').length;
  // Prose about the tag (`@deprecated` in backticks) is not a tag, for TypeScript either.
  const carriesTag = comment => /@deprecated\b/.test(comment.replace(/`[^`\n]*`/g, ''));
  for (const comment of commentsOf(text, jsx)) {
    if (!carriesTag(comment.text)) continue;
    if (!comment.doc) {
      tags.push({line: lineOf(comment.start), nonDoc: true});
      continue;
    }
    const versions = [...comment.text.matchAll(REMOVAL_VERSION)].map(hit => ({major: Number(hit[1]), minor: Number(hit[2]), patch: Number(hit[3]), prerelease: null}));
    const leading = /^\s*(?:\/\/[^\n]*\n\s*)*$/.test(text.slice(0, comment.start));
    const entry = leading && /@packageDocumentation\b/.test(comment.text);
    const conditional = versions.length === 0 && hasConditionalRemoval(comment.text);
    tags.push({line: lineOf(comment.start), comment: comment.text, versions, conditional, declaration: entry ? '' : declarationAfter(text, comment.end), entry});
  }
  return tags.sort((a, b) => a.line - b.line);
}

/** package.json's version, parsed (R17 and R18 need it). */
export function packageVersion(root) {
  const file = path.join(root, 'package.json');
  if (!fs.existsSync(file)) return null;
  return parseVersion(JSON.parse(fs.readFileSync(file, 'utf8')).version);
}

/** The `exports` map as `{key, target}` rows (a conditions object yields its `types`, else `default`, else first string). */
export function exportsEntries(root) {
  const file = path.join(root, 'package.json');
  if (!fs.existsSync(file)) return [];
  const map = JSON.parse(fs.readFileSync(file, 'utf8')).exports ?? {};
  const rows = [];
  for (const [key, value] of Object.entries(map)) {
    const target = typeof value === 'string' ? value : value && typeof value === 'object' ? value.types ?? value.default ?? Object.values(value).find(entry => typeof entry === 'string') : null;
    if (typeof target === 'string') rows.push({key, target});
  }
  return rows;
}

/** R12, R17 and R18 over the doc comments of every source file. */
export function checkTags(root) {
  const findings = [];
  const current = packageVersion(root);
  for (const {file, relative} of sourceFiles(root)) {
    const text = fs.readFileSync(file, 'utf8');
    if (!text.includes('@deprecated')) continue;
    for (const tag of deprecationTags(text, /\.[jt]sx$/.test(relative))) {
      const where = `${relative}:${tag.line}`;
      if (tag.nonDoc) {
        findings.push(`${where}: R12 \`@deprecated\` in a \`//\` or \`/* */\` comment is not a doc tag (TypeScript and editors never see it): put it in the member's — or, for a whole entry, the file's leading \`/** @packageDocumentation … */\` — doc comment, ending with \`Removed in <major.minor.patch>.\``);
        continue;
      }
      const subject = tag.entry ? 'this entry' : tag.declaration ? `\`${tag.declaration}\`` : 'this member';
      if (tag.versions.length === 0) {
        if (tag.conditional) continue;
        findings.push(`${where}: R12 a \`@deprecated\` tag ends with the release that removes the member (\`Removed in 0.8.0.\`)`);
        continue;
      }
      if (!current) continue;
      for (const release of tag.versions) {
        if (compareReleases(current, release) >= 0) {
          findings.push(`${where}: R18 \`Removed in ${format(release)}.\` has come (package.json is ${format(current)}${current.prerelease ? `-${current.prerelease}` : ''}): delete ${subject} (a member kept past its release needs a new horizon and a CHANGELOG line)`);
        } else if (!isBreakingAhead(release, current)) {
          findings.push(`${where}: R17 \`Removed in ${format(release)}.\` is not a breaking release ahead of ${format(current)}: while the package is 0.x a deprecated member is removed in a later 0.<minor>.0 (or 1.0.0); from 1.0 on in a later <major>.0.0`);
        }
      }
    }
  }
  return findings;
}

/** The shipped native and build files the rules read outside TypeScript, relative to the package root. */
export const NATIVE_TREES = [
  {directory: 'platform/ios', pattern: /\.(h|m|mm|swift)$/},
  {directory: 'platform/android/src', pattern: /\.(kt|java)$/},
  {directory: 'platform/common', pattern: /\.(h|hpp|cpp|cc)$/},
  {directory: 'platform/scripts/podfile', pattern: /\.rb$/},
];
export const NATIVE_FILES = ['platform/android/build.gradle', 'Package.swift'];
const isNativeTest = relative => /(^|\/)(test|tests|Tests|androidTest)\//.test(relative);
/** A removal phrase anywhere (a warning string, an annotation message, a comment): `removed in 0.8.0`, any case. */
const REMOVAL_PHRASE = /[Rr]emoved in (\d+)\.(\d+)\.(\d+)/g;

/** Every native and build file the rules read, as `{file, relative}`. */
export function nativeFiles(root) {
  const files = [];
  const visit = (directory, pattern) => {
    if (!fs.existsSync(directory)) return;
    for (const entry of fs.readdirSync(directory, {withFileTypes: true}).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      if (entry.name.startsWith('.') || entry.name === 'node_modules' || entry.name === 'build') continue;
      const full = path.join(directory, entry.name);
      if (entry.isDirectory()) visit(full, pattern);
      else if (pattern.test(entry.name)) {
        const relative = posix(path.relative(root, full));
        if (!isNativeTest(relative)) files.push({file: full, relative});
      }
    }
  };
  for (const {directory, pattern} of NATIVE_TREES) visit(path.join(root, directory), pattern);
  for (const entry of fs.readdirSync(root).sort()) if (entry.endsWith('.podspec')) files.push({file: path.join(root, entry), relative: entry});
  for (const single of NATIVE_FILES) {
    const file = path.join(root, single);
    if (fs.existsSync(file)) files.push({file, relative: single});
  }
  return files;
}

/**
 * The package's own deprecation notices in a native or build file, each `{line, text}` where `text` must carry the
 * removal phrase: `[astryx] … is deprecated` warnings (the Gradle and Podfile helpers), Kotlin and Java `@Deprecated(…)`
 * on the package's own declarations (not an `override`: a deprecated framework method the package implements), the
 * Objective-C deprecation attributes and Swift's `@available(*, deprecated, …)`.
 */
export function nativeDeprecationNotices(text) {
  const notices = [];
  const lineOf = index => text.slice(0, index).split('\n').length;
  for (const match of text.matchAll(/^[^\n]*\[astryx\][^\n]*\bis deprecated\b[^\n]*$/gim)) notices.push({line: lineOf(match.index), text: match[0]});
  // A quoted message may hold parentheses (`"Use newThing()"`), so the argument list is read string-aware.
  const quotedOrPlain = String.raw`(?:"(?:[^"\\]|\\.)*"|[^)])*`;
  for (const match of text.matchAll(new RegExp(String.raw`@Deprecated\b(\s*\(${quotedOrPlain}\))?`, 'g'))) {
    const following = text.slice(match.index + match[0].length, match.index + match[0].length + 300);
    const declaration = /^[\s\S]*?\b(fun|val|var|class|object|interface|def|void|int|boolean|String)\b/.exec(following)?.[0] ?? following.split('\n').slice(0, 3).join('\n');
    if (/\boverride\b/.test(declaration)) continue;
    notices.push({line: lineOf(match.index), text: match[0]});
  }
  // Swift: `@available(*, deprecated, …)` deprecates the package's own member; `@available(iOS, deprecated: 17.0)` states a
  // platform version (an override of a method the platform deprecated) and is not the package's notice.
  for (const match of text.matchAll(new RegExp(String.raw`__attribute__\s*\(\(\s*deprecated\b[^;\n]*|DEPRECATED_MSG_ATTRIBUTE\s*\(${quotedOrPlain}\)|\bDEPRECATED_ATTRIBUTE\b|@available\s*\(\s*\*\s*,${quotedOrPlain}\)`, 'g'))) {
    if (match[0].startsWith('@available') && !/\bdeprecated\b/.test(match[0])) continue;
    notices.push({line: lineOf(match.index), text: match[0]});
  }
  return notices;
}

/** R12, R17 and R18 over the shipped native and build files (removal phrases anywhere; the package's own notices). */
export function checkNativeTags(root) {
  const findings = [];
  const current = packageVersion(root);
  for (const {file, relative} of nativeFiles(root)) {
    const text = fs.readFileSync(file, 'utf8');
    if (!/[Rr]emoved in \d|[Dd]eprecated|DEPRECATED/.test(text)) continue;
    for (const notice of nativeDeprecationNotices(text)) {
      if (!/[Rr]emoved in \d+\.\d+\.\d+/.test(notice.text)) findings.push(`${relative}:${notice.line}: R12 a deprecation notice names the release that removes the member (\`Removed in 0.8.0.\`): ${notice.text.trim().slice(0, 100)}`);
    }
    if (!current) continue;
    for (const match of text.matchAll(REMOVAL_PHRASE)) {
      const release = {major: Number(match[1]), minor: Number(match[2]), patch: Number(match[3]), prerelease: null};
      const where = `${relative}:${text.slice(0, match.index).split('\n').length}`;
      if (compareReleases(current, release) >= 0) findings.push(`${where}: R18 \`removed in ${format(release)}\` has come (package.json is ${format(current)}${current.prerelease ? `-${current.prerelease}` : ''}): delete what this line keeps`);
      else if (!isBreakingAhead(release, current)) findings.push(`${where}: R17 \`removed in ${format(release)}\` is not a breaking release ahead of ${format(current)}`);
    }
  }
  return findings;
}

/** R18: every `exports` key still points at a file (a wildcard key at its directory). */
export function checkExportsTargets(root) {
  const findings = [];
  for (const {key, target} of exportsEntries(root)) {
    const probe = target.includes('*') ? path.dirname(target.slice(0, target.indexOf('*') + 1)) : target;
    if (!fs.existsSync(path.join(root, probe))) {
      findings.push(`package.json: R18 exports["${key}"] points at ${target}, which does not exist (an entry leaves the exports map with its files)`);
    }
  }
  return findings;
}

/** Every rule, for the package at `root`. */
export function checkAll(root = PACKAGE_ROOT) {
  return [...checkTags(root), ...checkNativeTags(root), ...checkExportsTargets(root)];
}

// ---- Inventory: the type checker's list of deprecated public exports per entry -------------------------------------
/* eslint-disable no-bitwise -- TypeScript's SymbolFlags are bit sets. */

function loadTypeScript(root) {
  for (const base of [path.join(root, 'package.json'), path.join(PACKAGE_ROOT, 'package.json')]) {
    try {
      return createRequire(base)('typescript');
    } catch {
      // The next base.
    }
  }
  throw new Error('check-deprecations --inventory needs typescript (the package\'s development dependencies)');
}

function compilerOptions(ts, root) {
  const tsconfig = path.join(root, 'tsconfig.json');
  if (fs.existsSync(tsconfig)) {
    const read = ts.readConfigFile(tsconfig, ts.sys.readFile);
    if (!read.error) {
      const parsed = ts.parseJsonConfigFileContent(read.config, ts.sys, root);
      return {...parsed.options, noEmit: true, skipLibCheck: true};
    }
  }
  return {noEmit: true, skipLibCheck: true, allowJs: false, jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, types: []};
}

/**
 * The deprecated public exports per `exports` entry (TypeScript targets only): `{entry, name, kind, origin, removal,
 * comment}` rows, plus `{entry, name: '*', entryDeprecated: true, …}` for an entry whose index file is deprecated as a
 * whole, and the program's error count (resolution problems make the list incomplete, so it is reported beside it).
 */
export function inventory(root = PACKAGE_ROOT) {
  const ts = loadTypeScript(root);
  const entries = exportsEntries(root).filter(({target}) => /\.tsx?$/.test(target)).map(({key, target}) => ({key, file: path.resolve(root, target)}));
  const program = ts.createProgram(entries.map(entry => entry.file), compilerOptions(ts, root));
  const checker = program.getTypeChecker();
  const rel = file => posix(path.relative(root, file));
  const rows = [];
  for (const entry of entries) {
    const source = program.getSourceFile(entry.file);
    if (!source) continue;
    const text = source.getFullText();
    const leading = deprecationTags(text).find(tag => tag.entry);
    if (leading) rows.push({entry: entry.key, name: '*', kind: 'entry', origin: `${rel(entry.file)}:${leading.line}`, removal: leading.versions[0] ? format(leading.versions[0]) : null, entryDeprecated: true});
    const moduleSymbol = checker.getSymbolAtLocation(source);
    if (!moduleSymbol) continue;
    for (const symbol of checker.getExportsOfModule(moduleSymbol)) {
      let target = symbol;
      for (let hops = 0; target.flags & ts.SymbolFlags.Alias && hops < 10; hops += 1) {
        const next = checker.getAliasedSymbol(target);
        if (!next || next === target || next.flags & ts.SymbolFlags.Unknown) break;
        target = next;
      }
      const tags = [...symbol.getJsDocTags(checker), ...(target !== symbol ? target.getJsDocTags(checker) : [])];
      const deprecated = tags.find(tag => tag.name === 'deprecated');
      if (!deprecated) continue;
      const comment = ts.displayPartsToString(deprecated.text ?? []);
      const declaration = (symbol.declarations ?? [])[0] ?? (target.declarations ?? [])[0];
      const origin = declaration ? `${rel(declaration.getSourceFile().fileName)}:${declaration.getSourceFile().getLineAndCharacterOfPosition(declaration.getStart()).line + 1}` : null;
      const isValue = (target.flags & ts.SymbolFlags.Value) !== 0;
      const isType = (target.flags & (ts.SymbolFlags.Type | ts.SymbolFlags.Interface | ts.SymbolFlags.TypeAlias | ts.SymbolFlags.Enum)) !== 0;
      const removal = [...comment.matchAll(REMOVAL_VERSION)].map(hit => `${hit[1]}.${hit[2]}.${hit[3]}`)[0] ?? null;
      rows.push({entry: entry.key, name: symbol.name, kind: isValue && isType ? 'both' : isValue ? 'value' : isType ? 'type' : 'other', origin, removal, comment});
    }
  }
  const errors = ts.getPreEmitDiagnostics(program).filter(diagnostic => diagnostic.category === ts.DiagnosticCategory.Error).length;
  return {rows, errors, entries: entries.map(entry => entry.key)};
}

/** The inventory as a Markdown table (one row per entry and name). */
export function renderInventory(result) {
  const lines = ['| Entry | Name | Kind | Removed in | Declared at |', '| --- | --- | --- | --- | --- |'];
  for (const row of result.rows) lines.push(`| \`${row.entry}\` | ${row.name === '*' ? '*(the whole entry)*' : `\`${row.name}\``} | ${row.kind} | ${row.removal ?? '**none**'} | ${row.origin ?? ''} |`);
  lines.push('', `${result.rows.length} deprecated public exports over ${result.entries.length} entries${result.errors ? ` (${result.errors} type errors: the list may be incomplete)` : ''}.`);
  return lines.join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const rootIndex = process.argv.indexOf('--root');
  const root = rootIndex > 0 ? path.resolve(process.argv[rootIndex + 1]) : PACKAGE_ROOT;
  if (process.argv.includes('--inventory')) {
    const result = inventory(root);
    console.log(process.argv.includes('--json') ? JSON.stringify(result, null, 2) : renderInventory(result));
  } else {
    const findings = checkAll(root);
    if (!hasTypeScript()) console.error('check:deprecations: TypeScript not found (the package\'s development dependencies): comments read by pattern, so a comment-shaped string literal counts as a comment');
    if (findings.length) {
      console.error(`check:deprecations: FAIL (${findings.length})\n  ${findings.join('\n  ')}`);
      process.exitCode = 1;
    } else {
      console.log('check:deprecations: PASS');
    }
  }
}
