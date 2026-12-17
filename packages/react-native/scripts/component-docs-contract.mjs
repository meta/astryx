// Copyright (c) Meta Platforms, Inc. and affiliates.

// How a component's doc reads its React Native contract (src/<Folder>/<Name>.contract.ts): the props, their types on
// one line, requiredness, defaults and words, without the members the docs leave out. The component docs' props are this reading of
// each contract; scripts/component-docs.test.mjs checks every doc's props against it, so a contract change that its doc
// does not follow fails `check:generated`.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(PACKAGE_ROOT, 'package.json'));
const ts = require('typescript');
export const SKIP = Symbol('not a literal');

export function parse(file, kind) {
  return ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, kind);
}

/** Top-level `const name = …` initializers of a file, for shorthand and identifier references. */
export function constants(source) {
  const map = new Map();
  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (ts.isIdentifier(declaration.name) && declaration.initializer) map.set(declaration.name.text, declaration.initializer);
    }
  }
  return map;
}

/** Static value of a literal expression (with `[…].join('…')` and same-file constants); anything else is SKIP. */
export function literal(node, scope, seen = new Set()) {
  const K = ts.SyntaxKind;
  switch (node.kind) {
    case K.StringLiteral:
    case K.NoSubstitutionTemplateLiteral:
      return node.text;
    case K.NumericLiteral:
      return Number(node.text);
    case K.TrueKeyword:
      return true;
    case K.FalseKeyword:
      return false;
    case K.NullKeyword:
      return null;
    case K.ParenthesizedExpression:
    case K.AsExpression:
    case K.SatisfiesExpression:
    case K.TypeAssertionExpression:
      return literal(node.expression, scope, seen);
    case K.PrefixUnaryExpression: {
      const value = literal(node.operand, scope, seen);
      return node.operator === K.MinusToken && typeof value === 'number' ? -value : SKIP;
    }
    case K.BinaryExpression: {
      if (node.operatorToken.kind !== K.PlusToken) return SKIP;
      const left = literal(node.left, scope, seen);
      const right = literal(node.right, scope, seen);
      return typeof left === 'string' && typeof right === 'string' ? left + right : SKIP;
    }
    case K.CallExpression: {
      // `[…].join('\n')`: how the examples write a multi-line source.
      const callee = node.expression;
      if (!ts.isPropertyAccessExpression(callee) || callee.name.text !== 'join' || node.arguments.length > 1) return SKIP;
      const list = literal(callee.expression, scope, seen);
      const separator = node.arguments.length ? literal(node.arguments[0], scope, seen) : ',';
      if (!Array.isArray(list) || typeof separator !== 'string' || list.some(item => typeof item !== 'string')) return SKIP;
      return list.join(separator);
    }
    case K.Identifier: {
      const target = scope.get(node.text);
      if (!target || seen.has(node.text)) return SKIP;
      return literal(target, scope, new Set([...seen, node.text]));
    }
    case K.ArrayLiteralExpression: {
      const out = [];
      for (const element of node.elements) {
        if (ts.isSpreadElement(element)) {
          const spread = literal(element.expression, scope, seen);
          if (Array.isArray(spread)) out.push(...spread);
          else out.push(SKIP);
        } else out.push(literal(element, scope, seen));
      }
      return out;
    }
    case K.ObjectLiteralExpression: {
      const out = {};
      for (const property of node.properties) {
        if (ts.isPropertyAssignment(property)) {
          const key = ts.isIdentifier(property.name) || ts.isStringLiteral(property.name) || ts.isNumericLiteral(property.name) ? property.name.text : null;
          if (key !== null) out[key] = literal(property.initializer, scope, seen);
        } else if (ts.isShorthandPropertyAssignment(property)) {
          out[property.name.text] = literal(property.name, scope, seen);
        } else if (ts.isSpreadAssignment(property)) {
          const spread = literal(property.expression, scope, seen);
          if (spread && typeof spread === 'object' && !Array.isArray(spread)) Object.assign(out, spread);
        }
      }
      return out;
    }
    default:
      return SKIP;
  }
}

/** Drops SKIP values (and the array holes they leave) recursively. */
export function clean(value) {
  if (value === SKIP) return undefined;
  if (Array.isArray(value)) return value.map(clean).filter(item => item !== undefined);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [key, item] of Object.entries(value)) {
      const cleaned = clean(item);
      if (cleaned !== undefined) out[key] = cleaned;
    }
    return out;
  }
  return value;
}

/**
 * What a doc leaves out of a contract: words dropped from a member's text, the lines whose members are left out, and a
 * member whose words leave it out (a member core has retired, which the contract mirrors with core's own marker).
 */
const omit = {text: text => text, lines: () => new Set(), words: words => /^Deprecated\b/.test(words)};

export function jsDoc(node) {
  const docs = node.jsDoc;
  if (!docs || docs.length === 0) return null;
  const comment = docs[docs.length - 1].comment;
  const text = typeof comment === 'string' ? comment : Array.isArray(comment) ? comment.map(part => part.text ?? '').join('') : '';
  return omit.text(text).trim() || null;
}

/** A type's text on one line, string literals in single quotes (as web's docs write a prop type). */
export function compactType(text) {
  const scanner = ts.createScanner(ts.ScriptTarget.Latest, false, ts.LanguageVariant.Standard, text);
  let out = '';
  let at = 0;
  for (let kind = scanner.scan(); kind !== ts.SyntaxKind.EndOfFileToken; kind = scanner.scan()) {
    if (kind !== ts.SyntaxKind.StringLiteral) continue;
    const start = scanner.getTokenStart();
    out += `${text.slice(at, start)}'${scanner.getTokenValue().replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`;
    at = scanner.getTokenEnd();
  }
  return (out + text.slice(at))
    .replace(/\s+/g, ' ')
    .replace(/([{(<[]) /g, '$1')
    .replace(/[;,]? ([})>\]])/g, '$1')
    .replace(/(^|[:<(,=]) ?\| /g, (match, before) => (before === '' ? '' : `${before}${before === '<' || before === '(' ? '' : ' '}`))
    .trim();
}

/**
 * The contract's props (`<Name>.contract.ts`): core props first, then the iOS- and Android-only ones; a prop both
 * platforms offer with different values carries both types and each platform's words.
 */
export function contractProps(name, file) {
  if (!fs.existsSync(file)) return [];
  const source = parse(file, ts.ScriptKind.TS);
  const scope = constants(source);
  const hidden = omit.lines(source);
  const interfaces = {};
  for (const statement of source.statements) {
    if (!ts.isInterfaceDeclaration(statement)) continue;
    interfaces[statement.name.text] = statement.members
      .filter(member => ts.isPropertySignature(member) && member.type)
      .filter(member => !hidden.has(source.getLineAndCharacterOfPosition(member.getStart()).line))
      .filter(member => !omit.words(jsDoc(member) ?? ''))
      .map(member => ({name: member.name.getText(source), type: compactType(member.type.getText(source)), optional: Boolean(member.questionToken), description: jsDoc(member)}));
  }
  const constant = [...scope.keys()].find(key => key.endsWith('_CONTRACT'));
  const data = constant ? clean(literal(scope.get(constant), scope)) : null;
  const core = data?.core ?? {};
  const props = (interfaces[`${name}CoreProps`] ?? []).map(member => {
    const spec = core[member.name] ?? {};
    const required = spec.required ?? !member.optional;
    return {
      name: member.name,
      type: member.type,
      description: member.description,
      default: spec.default === undefined || required ? null : typeof spec.default === 'string' ? `'${spec.default}'` : JSON.stringify(spec.default),
      required,
      platforms: null,
    };
  });
  const ios = interfaces[`${name}IOSProps`] ?? [];
  const android = interfaces[`${name}AndroidProps`] ?? [];
  for (const prop of [...new Set([...ios, ...android].map(member => member.name))]) {
    if (props.some(item => item.name === prop)) continue;
    const onIos = ios.find(item => item.name === prop);
    const onAndroid = android.find(item => item.name === prop);
    const member = onIos ?? onAndroid;
    const platforms = [...(onIos ? ['ios'] : []), ...(onAndroid ? ['android'] : [])];
    // A prop both platforms offer with different values: both types, each platform's words.
    if (onIos && onAndroid && (onIos.type !== onAndroid.type || onIos.description !== onAndroid.description)) {
      props.push({
        name: prop,
        type: onIos.type === onAndroid.type ? onIos.type : `${onIos.type} | ${onAndroid.type}`,
        description: [`iOS (${onIos.type}): ${onIos.description ?? ''}`.trim(), `Android (${onAndroid.type}): ${onAndroid.description ?? ''}`.trim()].join(' '),
        default: null,
        required: !onIos.optional && !onAndroid.optional,
        platforms,
        platformTypes: {ios: onIos.type, android: onAndroid.type},
      });
      continue;
    }
    props.push({name: prop, type: member.type, description: member.description, default: null, required: !member.optional, platforms});
  }
  return props;
}

// ---------------------------------------------------------------------------------------------
// Components with no contract: their props from the source
// ---------------------------------------------------------------------------------------------

/** The public entries whose components the docs cover (`internal` and `examples` hold the library's own plumbing). */
const UNDOCUMENTED_ENTRIES = new Set(['./internal', './examples']);
/** Sources and names a doc never covers: a folder of src/ and a flag of the public-exports record. None here. */
const notCovered = {folder: null, name: () => false};

/** Every file under a folder (no node_modules, no dot folders). */
function filesUnder(dir, into = []) {
  if (!fs.existsSync(dir)) return into;
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) filesUnder(full, into);
    else into.push(full);
  }
  return into;
}

/**
 * The components a doc must cover: each PascalCase name a public entry exports (public-exports.json) whose own
 * same-name source is a `.tsx` under src/, with that file. Sorted by name.
 */
export function exportedComponents() {
  const snapshot = JSON.parse(fs.readFileSync(path.join(PACKAGE_ROOT, 'public-exports.json'), 'utf8'));
  const sources = new Map();
  for (const file of filesUnder(path.join(PACKAGE_ROOT, 'src')).sort()) {
    const relative = path.relative(PACKAGE_ROOT, file).split(path.sep).join('/');
    if (!file.endsWith('.tsx') || (notCovered.folder && relative.startsWith(notCovered.folder)) || /\.(test|examples|stories)\.tsx$/.test(file)) continue;
    const stem = path.basename(file, '.tsx');
    if (!sources.has(stem)) sources.set(stem, file);
  }
  const specifiers = exportSpecifiers(snapshot);
  const out = new Map();
  for (const [entry, names] of Object.entries(snapshot.entries ?? {})) {
    if (UNDOCUMENTED_ENTRIES.has(entry)) continue;
    for (const [name, info] of Object.entries(names ?? {})) {
      // A component name: PascalCase, not an ALL_CAPS constant (HStack and VStack are components).
      if (notCovered.name(info) || !/^[A-Z](?![A-Z0-9_]*$)/.test(name) || !sources.has(name) || out.has(name)) continue;
      out.set(name, {file: sources.get(name), specifier: specifiers.get(name)});
    }
  }
  return [...out].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([name, item]) => ({name, ...item}));
}

/**
 * The specifier an app imports each public name from: the package root where it exports the name, else the first entry
 * that does (never `./internal` or `./examples`).
 */
export function exportSpecifiers(snapshot = JSON.parse(fs.readFileSync(path.join(PACKAGE_ROOT, 'public-exports.json'), 'utf8'))) {
  const packageName = JSON.parse(fs.readFileSync(path.join(PACKAGE_ROOT, 'package.json'), 'utf8')).name;
  const out = new Map();
  const entries = Object.entries(snapshot.entries ?? {}).filter(([entry]) => !UNDOCUMENTED_ENTRIES.has(entry));
  entries.sort(([a], [b]) => (a === '.' ? -1 : b === '.' ? 1 : 0));
  for (const [entry, names] of entries) {
    for (const name of Object.keys(names ?? {})) if (!out.has(name)) out.set(name, entry === '.' ? packageName : `${packageName}/${entry.slice(2)}`);
  }
  return out;
}

/** The first paragraph of the words on a module's export (its JSDoc), or null. */
export function exportSummary(name, file) {
  const program = packageProgram();
  const checker = program.getTypeChecker();
  const source = program.getSourceFile(file);
  if (!source) return null;
  const symbol = checker.getExportsOfModule(checker.getSymbolAtLocation(source)).find(item => item.name === name);
  const target = symbol && symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
  const declaration = target?.valueDeclaration ?? target?.declarations?.[0];
  const node = declaration && ts.isVariableDeclaration(declaration) ? declaration.parent.parent : declaration;
  const words = node ? jsDoc(node) : null;
  return words ? words.split(/\n\s*\n/)[0].replace(/\s+/g, ' ').trim() : null;
}

let program = null;
/** One TypeScript program over the package (its iOS settings), shared by every source read. */
function packageProgram() {
  if (program) return program;
  const config = ts.readConfigFile(path.join(PACKAGE_ROOT, 'tsconfig.ios.json'), ts.sys.readFile);
  const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, PACKAGE_ROOT);
  program = ts.createProgram(parsed.fileNames, {...parsed.options, noEmit: true, skipLibCheck: true});
  return program;
}

/**
 * A component's props read from its source (for a component with no contract): the properties of its first
 * parameter's type declared in this package (React Native's own props, such as a Pressable's, are not listed), each
 * with its type as written, requiredness and words. Sorted as declared.
 */
export function sourceProps(name, file) {
  const program = packageProgram();
  const checker = program.getTypeChecker();
  const source = program.getSourceFile(file);
  if (!source) return [];
  const symbol = checker.getExportsOfModule(checker.getSymbolAtLocation(source)).find(item => item.name === name);
  if (!symbol) return [];
  const target = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
  const declaration = target.valueDeclaration ?? target.declarations?.[0];
  if (!declaration) return [];
  const type = checker.getTypeOfSymbolAtLocation(target, declaration);
  const signature = type.getCallSignatures()[0];
  const parameter = signature?.getParameters()[0];
  if (!parameter) return [];
  const props = checker.getTypeOfSymbolAtLocation(parameter, declaration);
  const root = PACKAGE_ROOT + path.sep;
  return props
    .getProperties()
    .map(property => {
      const node = property.declarations?.find(item => item.getSourceFile().fileName.startsWith(root) && !item.getSourceFile().fileName.includes(`${path.sep}node_modules${path.sep}`));
      if (!node || !(ts.isPropertySignature(node) || ts.isPropertyDeclaration(node))) return null;
      if (omit.lines(node.getSourceFile()).has(node.getSourceFile().getLineAndCharacterOfPosition(node.getStart()).line)) return null;
      const words = jsDoc(node);
      if (omit.words(words ?? '')) return null;
      return {
        name: property.name,
        type: node.type ? compactType(node.type.getText()) : compactType(checker.typeToString(checker.getTypeOfSymbolAtLocation(property, node))),
        description: words,
        default: null,
        required: !(property.flags & ts.SymbolFlags.Optional),
        platforms: null,
        at: `${node.getSourceFile().fileName}:${node.getStart()}`,
      };
    })
    .filter(Boolean)
    .sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0))
    .map(({at, ...prop}) => prop);
}
