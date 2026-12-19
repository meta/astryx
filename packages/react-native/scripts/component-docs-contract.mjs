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
  // The comment's own text, not TypeScript's parse: the parse ends the description at the first `@`, which cut
  // CodeBlock's `isDiff` at "@@ is a hunk header" and `syntaxTheme` at a package path. Only a block tag at a line start
  // (`@default` and the like: an `@` and a lower-case word, not a package path or `@@`) ends it here.
  const raw = docs[docs.length - 1]
    .getText()
    .replace(/^\/\*\*/, '')
    .replace(/\*\/$/, '')
    .split('\n')
    .map(line => line.replace(/^\s*\* ?/, ''))
    .join('\n');
  const tag = /(?:^|\n)\s*@[a-z][A-Za-z]*\b(?![/@-])/;
  const text = raw.split(tag)[0];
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
      .map(member => ({name: ts.isStringLiteral(member.name) ? member.name.text : member.name.getText(source), type: compactType(member.type.getText(source)), optional: Boolean(member.questionToken), description: jsDoc(member)}));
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
  const restated = restatedPropTypes(name, file.replace(/\.contract\.ts$/, '.tsx'));
  return props.map(prop => (restated.has(prop.name) ? {...prop, type: restated.get(prop.name)} : prop));
}

/**
 * The props a component's own props type restates over its contract (`export type GridProps = Omit<GridCoreProps,
 * 'columns'> & {columns?: number | GridColumns}`): the type an app passes. The contract keeps the portable arm; the doc
 * shows what the component takes, so its words may describe the wider form.
 */
export function restatedPropTypes(name, file) {
  const out = new Map();
  if (!fs.existsSync(file)) return out;
  const source = parse(file, ts.ScriptKind.TSX);
  for (const statement of source.statements) {
    if (!ts.isTypeAliasDeclaration(statement) || statement.name.text !== `${name}Props`) continue;
    const parts = ts.isIntersectionTypeNode(statement.type) ? statement.type.types : [statement.type];
    const omitted = new Set();
    for (const part of parts) {
      if (!ts.isTypeReferenceNode(part) || part.typeName.getText(source) !== 'Omit') continue;
      const [base, keys] = part.typeArguments ?? [];
      if (!base || base.getText(source) !== `${name}CoreProps` || !keys) continue;
      for (const key of ts.isUnionTypeNode(keys) ? keys.types : [keys]) if (ts.isLiteralTypeNode(key) && ts.isStringLiteral(key.literal)) omitted.add(key.literal.text);
    }
    for (const part of parts) {
      if (!ts.isTypeLiteralNode(part)) continue;
      for (const member of part.members) {
        const key = member.name && (ts.isIdentifier(member.name) || ts.isStringLiteral(member.name)) ? member.name.text : null;
        if (key && omitted.has(key) && ts.isPropertySignature(member) && member.type) out.set(key, compactType(member.type.getText(source)));
      }
    }
  }
  return out;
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

/**
 * What an app can write into a component's props, read through the TypeScript checker from its public props type: the
 * fields of each prop's value (an object's keys, a callback's event fields, a selection's getters, an array's items),
 * three levels deep, and every string value those types take. Declarations outside the package (React Native's own
 * types) are left to `hostProps`.
 */
export function propVocabulary(name, file, {values = true} = {}) {
  const out = new Set();
  const program = packageProgram();
  const checker = program.getTypeChecker();
  const source = program.getSourceFile(file);
  if (!source) return out;
  const symbol = checker.getExportsOfModule(checker.getSymbolAtLocation(source)).find(item => item.name === name);
  if (!symbol) return out;
  const target = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
  const declaration = target.valueDeclaration ?? target.declarations?.[0];
  if (!declaration) return out;
  const parameter = checker.getTypeOfSymbolAtLocation(target, declaration).getCallSignatures()[0]?.getParameters()[0];
  if (!parameter) return out;
  const root = PACKAGE_ROOT + path.sep;
  const own = property => property.declarations?.some(item => item.getSourceFile().fileName.startsWith(root) && !item.getSourceFile().fileName.includes(`${path.sep}node_modules${path.sep}`));
  const seen = new Set();
  const visit = (type, depth) => {
    if (!type || depth < 0 || seen.has(type)) return;
    seen.add(type);
    if (values && type.isStringLiteral()) out.add(type.value);
    if (type.isUnion() || type.isIntersection()) for (const member of type.types) visit(member, depth);
    for (const argument of checker.getTypeArguments?.(type) ?? []) visit(argument, depth - 1);
    for (const signature of type.getCallSignatures()) {
      for (const item of signature.getParameters()) {
        out.add(item.name);
        visit(checker.getTypeOfSymbolAtLocation(item, declaration), depth - 1);
      }
      visit(signature.getReturnType(), depth - 1);
    }
    for (const property of type.getProperties()) {
      if (!own(property)) continue;
      out.add(property.name);
      visit(checker.getTypeOfSymbolAtLocation(property, declaration), depth - 1);
    }
  };
  visit(checker.getTypeOfSymbolAtLocation(parameter, declaration), 4);
  return out;
}

// ---------------------------------------------------------------------------------------------
// APIs a doc's words may name
// ---------------------------------------------------------------------------------------------

/** The property names of the type a probe module's last statement declares as `type T = …`, seen from this package. */
function probeTypeProperties(text) {
  const probe = path.join(PACKAGE_ROOT, '__component_docs_api_probe__.ts');
  const options = {noEmit: true, skipLibCheck: true, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, types: []};
  const host = ts.createCompilerHost(options);
  const {getSourceFile, fileExists, readFile} = host;
  host.fileExists = file => file === probe || fileExists.call(host, file);
  host.readFile = file => (file === probe ? text : readFile.call(host, file));
  host.getSourceFile = (file, language, ...rest) => (file === probe ? ts.createSourceFile(file, text, language) : getSourceFile.call(host, file, language, ...rest));
  const program = ts.createProgram([probe], options, host);
  const checker = program.getTypeChecker();
  const source = program.getSourceFile(probe);
  const alias = source.statements.find(statement => ts.isTypeAliasDeclaration(statement) && statement.name.text === 'T');
  return alias ? checker.getTypeAtLocation(alias.name).getProperties().map(item => item.name) : [];
}

/**
 * The keys of the package root's exported plain-object values (`syntaxThemes.oneDarkPro`, an icon map's names) and the
 * result fields of its exported hooks (`useTableSelectionState`'s `selectionConfig`): what an app reads from an export.
 */
export function exportFields() {
  const probe = path.join(PACKAGE_ROOT, '__component_docs_api_probe__.ts');
  const text = "import * as M from './src/index';\nexport {M};\n";
  const options = {noEmit: true, skipLibCheck: true, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, types: [], customConditions: ['react-native'], moduleSuffixes: ['.ios', '.native', '']};
  const host = ts.createCompilerHost(options);
  const {getSourceFile, fileExists, readFile} = host;
  host.fileExists = file => file === probe || fileExists.call(host, file);
  host.readFile = file => (file === probe ? text : readFile.call(host, file));
  host.getSourceFile = (file, language, ...rest) => (file === probe ? ts.createSourceFile(file, text, language) : getSourceFile.call(host, file, language, ...rest));
  const program = ts.createProgram([probe], options, host);
  const checker = program.getTypeChecker();
  const source = program.getSourceFile(probe);
  const module = checker.getSymbolAtLocation(source.statements[0].importClause.namedBindings.name);
  const out = new Set();
  if (!module) return out;
  for (const symbol of checker.getExportsOfModule(checker.getAliasedSymbol(module))) {
    const target = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
    if (!(target.flags & (ts.SymbolFlags.Variable | ts.SymbolFlags.Function))) continue;
    const type = checker.getTypeOfSymbolAtLocation(target, source);
    // A hook's result fields (useTableSelectionState's selectionConfig and selectionState).
    if (/^use[A-Z]/.test(symbol.name)) for (const signature of type.getCallSignatures()) for (const property of signature.getReturnType().getProperties()) out.add(property.name);
    if (type.getCallSignatures().length || type.getConstructSignatures().length) continue;
    for (const property of type.getProperties()) out.add(property.name);
  }
  return out;
}

/** A module's value exports as TypeScript sees them from this package (React's hooks, React Native's components and APIs). */
export function moduleValueExports(specifier) {
  return probeTypeProperties(`import * as M from '${specifier}';\ntype T = typeof M;\nexport type {T};\n`);
}

/** The props and style keys React Native's host components take (View, Text, Image, TextInput, ScrollView, Pressable). */
export function hostProps() {
  return new Set(
    probeTypeProperties(
      "import type {ImageProps, ImageStyle, PressableProps, ScrollViewProps, TextInputProps, TextProps, TextStyle, ViewProps, ViewStyle} from 'react-native';\ntype T = ImageProps & PressableProps & ScrollViewProps & TextInputProps & TextProps & ViewProps & ImageStyle & TextStyle & ViewStyle;\nexport type {T};\n",
    ),
  );
}

/**
 * The API names in a piece of doc text: hooks (`useX`), theme, registry, factory and parser functions (`defineX`,
 * `registerX`, `createX`, `parseX`, `getX`), plugins (`xPlugin`), an `isX(` call, `xstyle`, and component names with two
 * or more capitals (`InfoTip`).
 */
export function apiNames(text) {
  const out = new Set();
  for (const match of text.matchAll(/\b(use[A-Z]\w*|define[A-Z]\w*|register[A-Z]\w*|create[A-Z]\w*|parse[A-Z]\w*|get[A-Z]\w*|is[A-Z]\w*(?=\()|[a-z]\w*Plugins?|xstyle|[A-Z][a-z]+[A-Z]\w*)\b/g)) out.add(match[1]);
  return [...out];
}

/** The names a doc may mention: every public entry's exports, and React's and React Native's value exports. */
export function allowedApiNames(extra = []) {
  const snapshot = JSON.parse(fs.readFileSync(path.join(PACKAGE_ROOT, 'public-exports.json'), 'utf8'));
  const names = new Set(extra);
  for (const [entry, list] of Object.entries(snapshot.entries ?? {})) if (!UNDOCUMENTED_ENTRIES.has(entry)) for (const name of Object.keys(list ?? {})) names.add(name);
  for (const specifier of ['react', 'react-native']) for (const name of moduleValueExports(specifier)) names.add(name);
  return names;
}

/**
 * The code a sentence names, by kind: `api` (a hook, a theme or registry function, an `isX(` call, `xstyle`, a component
 * name with two or more capitals), `call` (a backticked `name(…)`), `word` (a backticked camelCase identifier: a prop, an
 * option or a value), `jsx` (`<Component …>`) and `jsxProp` (`Component.prop` from `<Component prop=…>`).
 */
export function codeNames(sentence) {
  const out = [];
  for (const name of apiNames(sentence)) out.push({kind: 'api', name});
  for (const match of sentence.matchAll(/`([A-Za-z_$][\w$]*)\(/g)) out.push({kind: 'call', name: match[1]});
  for (const match of sentence.matchAll(/`([a-z][a-z0-9]*[A-Z][\w$]*)`/g)) out.push({kind: 'word', name: match[1]});
  const prose = sentence.replace(/`[^`]*`/g, ' ');
  for (const match of prose.matchAll(/(?<![\w.$-])([a-z][a-z0-9]*[A-Z][\w$]*)(?![\w$])/g)) out.push({kind: 'bare', name: match[1]});
  for (const match of sentence.matchAll(/(?<![\w.$])([A-Z][a-z0-9]+[A-Z][\w$]*)(?![\w$])/g)) out.push({kind: 'type', name: match[1]});
  // A browser type (`HTMLInputElement`) and a cast (`as ISODateString`) in code.
  for (const match of sentence.matchAll(/(?<![\w.$])([A-Z]?[\w$]*(?:HTML|SVG)[A-Z][\w$]*)/g)) out.push({kind: 'dom', name: match[1]});
  // An HTML element named in prose (`a wrapper div`, `a span`).
  for (const match of prose.matchAll(/\bdiv\b(?!-)|\b(?:a|an|the|or)\s+span\s+(?:item|element|container)\b|\banchor (?:element|link)\b/g)) out.push({kind: 'element', name: match[0].replace(/^(?:a|an|the|or)\s+/, '')});
  // A type named with a leading acronym (`ISODateString`).
  for (const match of sentence.matchAll(/(?<![\w.$])((?!HTML|SVG)[A-Z]{2,}[A-Z][a-z]{2,}[\w$]*)/g)) out.push({kind: 'acronym', name: match[1]});
  for (const match of sentence.matchAll(/`as\s+([A-Z][\w$]*)`/g)) out.push({kind: 'cast', name: match[1]});
  // A plain lower-case word right after pass, provide, supply, set or add (`pass plugins`): counts only as the
  // component's own web prop (below).
  for (const match of prose.matchAll(/\b(?:pass|provide|supply|set|add)\s+(?:(?:a|an|the|your|its)\s+)?([a-z][a-z]{3,})(?![\w$-])/gi)) out.push({kind: 'plain', name: match[1]});
  for (const match of prose.matchAll(/(?<![\w.$-])(aria-[a-z]+)(?![\w-])/g)) out.push({kind: 'aria', name: match[1]});
  // A prop named as `prop.key` or written as `prop="…"` / `prop={…}` outside JSX.
  for (const match of sentence.matchAll(/(?<![\w.$<-])([a-z][\w$]*)\.[a-z][\w$]*/g)) out.push({kind: 'member', name: match[1]});
  for (const match of sentence.matchAll(/(?<![\w.$<-])([a-z][\w$]*)=["'{]/g)) out.push({kind: 'member', name: match[1]});
  for (const match of sentence.matchAll(/<([A-Z][\w.]*)((?:\s+[a-zA-Z][\w-]*(?:=(?:\{[^}]*\}|"[^"]*"|'[^']*'))?)*)\s*\/?>/g)) {
    out.push({kind: 'jsx', name: match[1]});
    const attributes = match[2].replace(/=(?:\{[^}]*\}|"[^"]*"|'[^']*')/g, '');
    for (const prop of attributes.matchAll(/[a-zA-Z][\w-]*/g)) out.push({kind: 'jsxProp', name: `${match[1]}.${prop[0]}`});
  }
  return out;
}

/**
 * The code names in a text that an app of this package cannot use, outside sentences that say an API is absent. The
 * context: `allowed` (every public entry's exports and React's and React Native's value exports), `props` (the
 * component's own props), `propsOf` (each documented component's props), `host` (React Native host component props),
 * `literals` (the string values the component's prop types take), `types` (its prop types' text), `webOnly` (its
 * contract's web-only props), `webOnlyOf` (each contract's), `vocabulary` (`propVocabulary`: the fields and string
 * values of its public props' types), `vocabularyOf` (each documented component's), `fields` (`exportFields`) and
 * `webNames` (the web docs' names; a capitalised
 * name counts only when the web has it).
 */
export function unknownCode(text, context) {
  const {allowed, props = [], propsOf = new Map(), host = new Set(), literals = new Set(), vocabulary = new Set(), webNames} = context;
  const {webOnly = new Set(), webOnlyOf = new Map(), types = '', vocabularyOf = new Map(), fields = new Set()} = context;
  const own = new Set(props);
  const anyProp = name => [...propsOf.values()].some(list => list.has(name));
  // A web prop the contracts list as not taken here (`webOnly`): this component's, or another's no component takes.
  const webProp = name => !own.has(name) && (webOnly.has(name) || ([...webOnlyOf.values()].some(list => list.has(name)) && !anyProp(name)));
  const anyVocabulary = name => [...vocabularyOf.values()].some(list => list.has(name));
  const known = name => allowed.has(name) || own.has(name) || anyProp(name) || host.has(name) || literals.has(name) || vocabulary.has(name) || anyVocabulary(name) || fields.has(name) || PLATFORM_NAMES.has(name);
  const out = new Set();
  for (const {sentence} of splitSentences(text)) {
    if (isAbsence(sentence)) continue;
    // A sentence that says something is exported names only exports.
    if (/\bexported\b/.test(sentence)) for (const {kind, name} of codeNames(sentence)) if ((kind === 'word' || kind === 'bare') && !allowed.has(name) && !own.has(name)) out.add(name);
    // A name the sentence attributes to the web package ("core’s useTableSortable") compares, it does not instruct.
    const attributed = sentence
      .replace(/\b(?:core|the web)['’]s\s+`?[A-Za-z_$][\w$]*(?:\(\))?`?/g, 'core’s API')
      // JavaScript's own globals (`Intl.Locale.getTextInfo()`).
      .replace(/\b(?:Intl|Math|Date|Array|Object|JSON|String|Number|Promise)(?:\.[A-Za-z_$][\w$]*)+(?:\(\))?/g, 'a JavaScript built-in');
    for (const {kind, name} of codeNames(attributed)) {
      if (kind === 'api') {
        if (allowed.has(name) || own.has(name)) continue;
        // A getter a prop's value carries (TableSelection's getIsItemSelected) is something an app writes.
        if (/^get[A-Z]/.test(name) && vocabulary.has(name)) continue;
        if (/^[A-Z]/.test(name) && !webNames.has(name)) continue;
      } else if (kind === 'call') {
        if (allowed.has(name) || own.has(name) || host.has(name) || vocabulary.has(name)) continue;
      } else if (kind === 'word' || kind === 'bare') {
        // A field of a public prop's value (a Timestamp entry's timezoneID) is usable even where the contract lists a
        // web prop of the same name.
        if (vocabulary.has(name) || (!webProp(name) && known(name))) continue;
      } else if (kind === 'member') {
        // `components.code`, `presentation="adaptive"`: counts where the name is a web prop, of this component or of a
        // component the sentence names (`a TabList given role="tablist"`). `role="…"` and `alt="…"` explain
        // screen-reader semantics, as an `aria-` attribute does.
        const namedWebProp = [...webOnlyOf].some(([component, list]) => list.has(name) && new RegExp(`\\b${component}\\b`).test(sentence));
        if (namedWebProp) {
          out.add(name);
          continue;
        }
        if (!webProp(name)) continue;
        if ((name === 'role' || name === 'alt') && !/\b(?:pass|set|use|add)\b/i.test(sentence)) continue;
      } else if (kind === 'element') {
        // an HTML element: never something an app of this package renders
      } else if (kind === 'acronym') {
        // Apple framework names (UIKit, UIDatePicker, UISearchBar) name the platform control a prop maps to.
        if (/^(?:UI|NS|WK|AV|CA|CG)[A-Z][a-z]/.test(name) || allowed.has(name) || types.includes(name) || vocabulary.has(name) || fields.has(name)) continue;
      } else if (kind === 'aria') {
        // An ARIA attribute is web: it counts wherever a sentence names it outside a statement that it is absent, unless
        // this component takes it as a prop, or the sentence names a component here that does (IconButton's
        // `aria-expanded`).
        const takers = [...propsOf].filter(([, list]) => list.has(name)).map(([component]) => component);
        if (own.has(name) || takers.some(component => new RegExp(`\\b${component}\\b`).test(sentence))) continue;
      } else if (kind === 'dom') {
        // a browser type: never something an app of this package uses
      } else if (kind === 'cast') {
        if (allowed.has(name) || types.includes(name)) continue;
      } else if (kind === 'plain') {
        if (!webOnly.has(name) || own.has(name)) continue;
      } else if (kind === 'type') {
        // A type counts only where the sentence tells the reader to use it (import, type, cast or pass it).
        if (!/\b(?:import|imports|typed? (?:it )?as|cast|pass|use)\b/i.test(sentence)) continue;
        if (allowed.has(name) || own.has(name) || types.includes(name) || PRODUCT_NAMES.has(name) || /^My[A-Z]/.test(name)) continue;
        if (/s$/.test(name) && allowed.has(name.slice(0, -1))) continue;
        if (vocabulary.has(name)) continue;
      } else if (kind === 'jsx') {
        if (allowed.has(name.split('.')[0]) || propsOf.has(name)) continue;
        if (!webNames.has(name.split('.')[0])) continue;
      } else if (kind === 'jsxProp') {
        const [component, prop] = name.split('.');
        const accepted = propsOf.get(component);
        if (webOnlyOf.get(component)?.has(prop)) {
          out.add(name);
          continue;
        }
        if (!accepted || accepted.has(prop) || host.has(prop) || prop === 'key' || prop === 'ref') continue;
      }
      out.add(name);
    }
  }
  return [...out];
}

/** A sentence that says a web API is absent here ("… is not offered here", "… are web-only"): it may name the API. */
export function isAbsence(sentence) {
  return /\b(?:not offered|web-only|web only|not available|not accepted|not supported|not exported|exports no|has no|have no)\b/i.test(sentence) || /^On the web\b/.test(sentence);
}

/**
 * A text's sentences, each with the whitespace after it, so joining them gives the text back. A sentence ends at `.`,
 * `!` or `?` before whitespace and a non-space, outside backticks, brackets and braces, and not after an abbreviation
 * (`e.g.`, `i.e.`, `etc.`, `vs.`, `cf.`).
 */
export function splitSentences(text) {
  const out = [];
  let at = 0;
  let depth = 0;
  let code = false;
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (char === '`') code = !code;
    else if (!code && '({['.includes(char)) depth++;
    else if (!code && ')}]'.includes(char)) depth = Math.max(0, depth - 1);
    else if (!code && depth === 0 && '.!?'.includes(char)) {
      const space = /^\s+(?=\S)/.exec(text.slice(index + 1));
      if (!space || /\b(?:e\.g|i\.e|etc|vs|cf)$/.test(text.slice(at, index))) continue;
      out.push({sentence: text.slice(at, index + 1), after: space[0]});
      at = index + 1 + space[0].length;
      index = at - 1;
    }
  }
  out.push({sentence: text.slice(at), after: ''});
  return out;
}

/**
 * Every name the web docs document (components, parts, hooks), for telling a web API from a plain capitalised word: the
 * web package's docs beside this package (packages/core/src), or this repository's copy of them (upstream/core/src).
 */
export function webCatalogNames() {
  const roots = [path.join(PACKAGE_ROOT, 'upstream/core/src'), path.join(PACKAGE_ROOT, '../core/src')];
  // The installed web package (its exports map has no ./package.json, so look for its folder up the tree).
  for (let dir = PACKAGE_ROOT; ; dir = path.dirname(dir)) {
    const installed = path.join(dir, 'node_modules/@astryxdesign/core/src');
    if (fs.existsSync(installed)) {
      roots.push(fs.realpathSync(installed));
      break;
    }
    if (path.dirname(dir) === dir) break;
  }
  const names = new Set();
  for (const root of roots.filter(dir => fs.existsSync(dir))) {
    for (const file of filesUnder(root)) {
      if (!file.endsWith('.doc.mjs')) continue;
      const text = fs.readFileSync(file, 'utf8');
      for (const match of text.matchAll(/\bname:\s*['"]([A-Za-z]\w*)['"]/g)) names.add(match[1]);
      for (const list of text.matchAll(/\bhiddenComponents:\s*\[([^\]]*)\]/g)) for (const match of list[1].matchAll(/['"]([A-Za-z]\w*)['"]/g)) names.add(match[1]);
    }
  }
  return names;
}

/** Platform names, and native API names the docs cite beside the prop that maps to them (UIKit, WKWebView). */
const PLATFORM_NAMES = new Set(['showsCancelButton', 'allowedExternalSchemes', 'selectedDetentIdentifier', 'iOS', 'iPadOS', 'macOS', 'tvOS', 'watchOS', 'visionOS', 'iPhone', 'iPad']);

/** Product and format names the docs cite that are not code (`type` names with two capitals). */
const PRODUCT_NAMES = new Set(['CommonMark', 'CoreGraphics', 'GitHub', 'JavaScript', 'TypeScript', 'PostScript', 'SwiftUI', 'TalkBack', 'VoiceOver', 'WebGL', 'WebP', 'StyleX']);

/** The props a contract lists as web-only (its `webOnly` array), or none. */
export function contractWebOnly(file) {
  if (!fs.existsSync(file)) return new Set();
  const list = /\bwebOnly:\s*\[([^\]]*)\]/.exec(fs.readFileSync(file, 'utf8'));
  return new Set(list ? [...list[1].matchAll(/['"]([^'"]+)['"]/g)].map(match => match[1]) : []);
}


/** The string literal values in a doc's prop types (`'popUp' | 'pullDown'`). */
export function typeLiterals(doc) {
  return new Set((doc.props ?? []).flatMap(prop => [...String(prop.type).matchAll(/'([^']+)'/g)].map(match => match[1])));
}

/**
 * The identifiers the package's own code declares or uses under src/ and platform/src, comments, strings and tests left
 * out: a name here that no public entry exports is internal, so a doc may not drop a sentence for naming it (the fact
 * is rewritten in words an app can use instead).
 */
export function packageIdentifiers() {
  const words = new Set();
  for (const root of ['src', 'platform/src']) {
    for (const file of filesUnder(path.join(PACKAGE_ROOT, root))) {
      if (!/\.(ts|tsx)$/.test(file) || /\.(test|typecheck)\.tsx?$/.test(file) || file.includes(`${path.sep}__tests__${path.sep}`)) continue;
      const code = fs
        .readFileSync(file, 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/(^|[^:])\/\/.*$/gm, '$1')
        .replace(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g, "''");
      for (const match of code.matchAll(/[A-Za-z_$][\w$]*/g)) words.add(match[0]);
    }
  }
  return words;
}

/** A dropped doc sentence that states a default (`Defaults to …`): the fact has to be rewritten, not dropped. */
export function statesDefault(sentence) {
  return /\bdefaults?\b|\bdefaulted\b/i.test(sentence) && !isAbsence(sentence);
}

/**
 * What a prop's words promise that its React Native type rejects: an element, an SVG component or a ReactNode for an
 * icon-name prop, a ReactNode or a template-literal type for a string prop, any ReactNode for a union of string values,
 * a single object for an array prop. Returns the phrases found.
 */
export function typePromises(type, words) {
  const compact = String(type).replace(/\s+/g, ' ').trim();
  const out = [];
  const find = (pattern) => {
    for (const match of words.matchAll(pattern)) out.push(match[0]);
  };
  const iconOnly = /^IconName$/.test(compact);
  const stringOnly = /^string$/.test(compact);
  const literalUnion = /^'[^']*'(?: \| '[^']*')*$/.test(compact);
  const arrayOnly = /^(?:ReadonlyArray<.*>|.*\[\])$/.test(compact);
  if (iconOnly) find(/\b(?:ReactNode|SVG(?: icon)? component|icon component|(?:icon )?element|React element)\b/gi);
  if (stringOnly) find(/\bReactNode\b|\btemplate literal type\b|\brich content\b/gi);
  if (literalUnion) find(/\bany ReactNode\b|\bReactNode\b/gi);
  if (arrayOnly) find(/\b(?:a single object|single object)\b/gi);
  const numberUnion = /^\d+(?: \| \d+)+$/.test(compact);
  if (numberUnion) find(/\bthree-letter\b|\bday name\b|\ba string\b/gi);
  if (literalUnion) find(/\b(?:number|string) = /gi);
  if (stringOnly) find(/\b(?:when|if) (?:it is )?a number\b/gi);
  if (stringOnly) find(/\ba function (?:receives|retains|returns)\b|\bnull\b|\bnumeric zero\b|\bbooleans\b|\brich labels?\b|\bstring or number label\b/gi);
  if (literalUnion) find(/\bnumbers? (?:are|is) treated as\b|\bstrings are used as-is\b/gi);
  return out;
}

/**
 * A contract's native-to-web value projections (`projections: {width: {content: 'fit-content'}}`), as
 * `{prop: {webValue: nativeValue}}`, for reading a web default in native terms.
 */
export function contractProjections(file) {
  if (!fs.existsSync(file)) return {};
  const block = /\bprojections:\s*\{([\s\S]*?)\}\s*,\s*\n/.exec(fs.readFileSync(file, 'utf8'));
  const out = {};
  if (!block) return out;
  for (const match of block[1].matchAll(/(\w+):\s*\{([^}]*)\}/g)) {
    out[match[1]] = {};
    for (const pair of match[2].matchAll(/['"]?(\w+)['"]?\s*:\s*['"]([^'"]*)['"]/g)) out[match[1]][pair[2]] = pair[1];
  }
  return out;
}

/**
 * A default in the prop's React Native terms, or null when its type cannot take it: a web value the contract projects
 * (`'fit-content'` → `'content'`), a bare number for a quoted member of a string union (`3` → `'3'`), and nothing for
 * a quoted CSS value on a number prop (`'100%'`).
 */
export function nativeDefault(type, value, projection = {}) {
  if (value === null || value === undefined) return null;
  const compact = String(type).replace(/\s+/g, ' ').trim();
  const members = compact.split(' | ').map(item => item.trim());
  const literal = /^'[^']*'(?: \| '[^']*')*$/.test(compact);
  const quoted = /^'([^']*)'$/.exec(String(value));
  if (literal) {
    if (members.includes(String(value))) return value;
    if (quoted && projection[quoted[1]] !== undefined) return `'${projection[quoted[1]]}'`;
    if (members.includes(`'${value}'`)) return `'${value}'`;
    return null;
  }
  if (compact === 'number' && quoted) return null;
  return value;
}

/** Whether a default is one the prop's type takes (a literal union's member, a number for a number, and so on). */
export function defaultFits(type, value) {
  return nativeDefault(type, value) === value;
}

/** The core and lab value exports this package's docs compare with (scripts/component-docs-web-exports.json). */
export function webExports() {
  const snapshot = JSON.parse(fs.readFileSync(path.join(PACKAGE_ROOT, 'scripts/component-docs-web-exports.json'), 'utf8'));
  return new Set([...snapshot.core, ...snapshot.lab]);
}

/**
 * The capitalised value names `packages/core` and `packages/lab` export, read through the TypeScript checker from their
 * `src/index.ts` beside this package, or null where they are not there (outside the meta/astryx repository).
 */
export function webExportsFromSources() {
  const out = {};
  for (const name of ['core', 'lab']) {
    const file = path.join(PACKAGE_ROOT, '..', name, 'src/index.ts');
    if (!fs.existsSync(file)) return null;
    const program = ts.createProgram([file], {noEmit: true, skipLibCheck: true, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, types: []});
    const checker = program.getTypeChecker();
    const values = checker.getExportsOfModule(checker.getSymbolAtLocation(program.getSourceFile(file))).filter(symbol => {
      const target = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
      return target.flags & ts.SymbolFlags.Value && /^[A-Z]/.test(symbol.name);
    });
    out[name] = [...new Set(values.map(symbol => symbol.name))].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  }
  return out;
}

/**
 * The names a doc's "not offered" statements call absent: the backticked names of its "Not offered here" line, and the
 * camelCase names a difference line says are web-only or not offered.
 */
export function notOfferedNames(description) {
  const differences = description.split(/Differences from the web component:|\nNotes:/)[1] ?? '';
  const out = new Set();
  const line = /Not offered here: ([^\n]*)/.exec(differences)?.[1] ?? '';
  for (const match of line.matchAll(/`([A-Za-z_$][\w$]*)/g)) out.add(match[1]);
  for (const gap of differences.split('\n- ')) {
    for (const {sentence} of splitSentences(gap)) {
      const claim = /\b(?:is|are) (?:web-only|not offered)\b/.exec(sentence);
      if (!claim) continue;
      // The subject: the list right before the claim, after the last colon, semicolon or dash. An item attributed to
      // core (`core’s rich ReactNode label`) names core's form, not this package's prop.
      const subject = sentence
        .slice(0, claim.index)
        .replace(/\([^)]*\)/g, '')
        .split(/[:;—]|\s-\s/)
        .pop();
      // A list led by core's (`core’s number, date, entity, list and nested values`) names core's forms throughout.
      if (/^\s*core['’]s\b/i.test(subject)) continue;
      for (const item of subject.split(/,\s*(?:and\s+|or\s+)?|\s+(?:and|or)\s+/)) {
        const bare = item.trim().replace(/^(?:the|its)\s+/, '');
        if (/\bcore\b/i.test(bare)) continue;
        const name = /^`?([A-Za-z_$][\w$]*)(?:\(\))?`?(?:\s+props?)?$/.exec(bare);
        if (name) out.add(name[1]);
      }
    }
  }
  return [...out];
}

// ---------------------------------------------------------------------------------------------
// Prop types against the web's: the closed list of props whose words need a hand review
// ---------------------------------------------------------------------------------------------

/**
 * A type as a sorted list of the values it takes, as the TS checker reads it, all the way down: string and number
 * literals, `string`, `number`, `boolean`, a function with its parameters and its return type, an array or tuple of its
 * elements, an object with every key and its type. Aliases are expanded, so `keyof ButtonVariantMap` and the literal
 * union it names read the same; `undefined` and `null` are left out (an optional prop). A type declared outside the
 * package's own sources (React's and the platform's: `ReactNode`, `MouseEvent<HTMLElement>`) reads as its name, and a
 * type met again inside itself reads as `↻`.
 */
export function describePropType(checker, type, path = new Set()) {
  const out = new Set();
  // TypeScript's own utility types (`Readonly<…>`, `Record<…>`) are read through, not named.
  const external = item => {
    if (item.aliasSymbol && /^(?:Readonly|Partial|Required|Pick|Omit|Record|NonNullable|Exclude|Extract|ReadonlyArray)$/.test(item.aliasSymbol.getName())) return false;
    const symbol = item.aliasSymbol ?? item.getSymbol();
    if (!symbol || symbol.getName() === '__type') return false;
    const declarations = symbol.declarations ?? [];
    return declarations.length > 0 && declarations.every(declaration => declaration.getSourceFile().fileName.includes('/node_modules/'));
  };
  const visit = item => {
    if (item.isUnion()) return item.types.forEach(visit);
    const flags = item.flags;
    if (flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Null | ts.TypeFlags.Void | ts.TypeFlags.Never)) return;
    if (flags & ts.TypeFlags.StringLiteral) return out.add(`'${item.value}'`);
    if (flags & ts.TypeFlags.NumberLiteral) return out.add(String(item.value));
    if (flags & (ts.TypeFlags.BooleanLiteral | ts.TypeFlags.Boolean)) return out.add('boolean');
    if (flags & ts.TypeFlags.String) return out.add('string');
    if (flags & ts.TypeFlags.Number) return out.add('number');
    if (flags & ts.TypeFlags.BigInt) return out.add('bigint');
    if (flags & ts.TypeFlags.TemplateLiteral) return out.add('template');
    if (flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown)) return out.add('any');
    if (path.has(item)) return out.add('↻');
    const inner = new Set([...path, item]);
    const read = next => describePropType(checker, next, inner).join('|');
    if (checker.isTupleType(item)) return out.add(`tuple<${checker.getTypeArguments(item).map(read).join('; ')}>`);
    if (checker.isArrayType(item)) return out.add(`array<${read(checker.getTypeArguments(item)[0])}>`);
    // React's node kinds read as their names: the web's and this package's React types may differ in version.
    const kind = (item.aliasSymbol ?? item.getSymbol())?.getName();
    if (kind && /^(?:ReactElement|ReactPortal|Iterable|Promise|AwaitedReactNode|ReactNode|JSXElementConstructor|Element)$/.test(kind) && external(item)) return out.add(kind === 'Element' ? 'ReactElement' : kind);
    if (external(item)) {
      // Named, with its type arguments read the same way, so a reading never depends on how TypeScript prints them.
      const args = item.aliasSymbol ? item.aliasTypeArguments ?? [] : item.objectFlags & ts.ObjectFlags.Reference ? checker.getTypeArguments(item) : [];
      return out.add(`${(item.aliasSymbol ?? item.getSymbol()).getName()}${args.length ? `<${args.map(read).join('; ')}>` : ''}`);
    }
    const signatures = item.getCallSignatures();
    if (signatures.length) {
      for (const signature of signatures) out.add(`fn(${signature.getParameters().map(param => read(checker.getTypeOfSymbol(param))).join('; ')}) => ${read(signature.getReturnType()) || 'void'}`);
      return;
    }
    if (flags & (ts.TypeFlags.Object | ts.TypeFlags.Intersection)) {
      // Symbol-keyed members (`__@iterator@1690`) carry a per-program id: left out, so a reading is stable.
      const members = item
        .getProperties()
        .filter(member => !member.name.startsWith('__@'))
        .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
      const indexes = checker.getIndexInfosOfType(item).map(info => `[${read(info.keyType)}]:${read(info.type)}`);
      return out.add(`{${[...indexes, ...members.map(member => `${member.name}${member.flags & ts.SymbolFlags.Optional ? '?' : ''}:${read(checker.getTypeOfSymbol(member))}`)].join(', ')}}`);
    }
    out.add(checker.typeToString(item, undefined, ts.TypeFormatFlags.NoTruncation));
  };
  visit(type);
  return [...out].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

function fnv(text) {
  let hash = 0x811c9dc5;
  for (const char of text) hash = Math.imul(hash ^ char.codePointAt(0), 0x01000193) >>> 0;
  return hash.toString(16).padStart(8, '0');
}

/** A reading kept whole up to 400 characters; a longer one keeps its start and a digest of the whole. */
function shortReading(text) {
  return text.length <= 400 ? text : `${text.slice(0, 160)}… #${fnv(text)}`;
}

function propertiesDescribed(checker, type) {
  const out = {};
  for (const property of type.getProperties()) {
    const declaration = property.valueDeclaration ?? property.declarations?.[0];
    if (!declaration || declaration.getSourceFile().fileName.includes('/node_modules/')) continue;
    out[property.name] = shortReading(describePropType(checker, checker.getTypeOfSymbolAtLocation(property, declaration)).join(' | '));
  }
  return out;
}

/**
 * A component's React Native prop types, described: its contract's interfaces (core, iOS, Android), with the props its
 * own props type restates read from that type; a component with no contract, its first parameter's type.
 */
export function nativePropTypes(name, file) {
  const program = packageProgram();
  const checker = program.getTypeChecker();
  const exportsOf = source => (source ? checker.getExportsOfModule(checker.getSymbolAtLocation(source)) : []);
  const contractFile = path.resolve(file.replace(/\.tsx?$/, '.contract.ts'));
  const componentExports = exportsOf(program.getSourceFile(path.resolve(file)));
  const contractExports = exportsOf(program.getSourceFile(contractFile));
  const out = {};
  const interfaces = [`${name}CoreProps`, `${name}IOSProps`, `${name}AndroidProps`].map(iface => contractExports.find(symbol => symbol.name === iface)).filter(Boolean);
  if (interfaces.length) {
    for (const symbol of interfaces) for (const [prop, described] of Object.entries(propertiesDescribed(checker, checker.getDeclaredTypeOfSymbol(symbol)))) out[prop] = out[prop] ? [...new Set([...out[prop].split(' | '), ...described.split(' | ')])].sort().join(' | ') : described;
    // A prop the component's own props type restates (Grid's `columns`) reads as that type, the one the doc shows.
    const restated = restatedPropTypes(name, path.resolve(file));
    const alias = componentExports.find(symbol => symbol.name === `${name}Props`);
    if (restated.size && alias) {
      const own = propertiesDescribed(checker, checker.getDeclaredTypeOfSymbol(alias.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(alias) : alias));
      for (const prop of restated.keys()) if (own[prop]) out[prop] = own[prop];
    }
    return out;
  }
  const symbol = componentExports.find(item => item.name === name);
  if (!symbol) return out;
  const target = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
  const declaration = target.valueDeclaration ?? target.declarations?.[0];
  const param = declaration && checker.getTypeOfSymbolAtLocation(target, declaration).getCallSignatures()[0]?.getParameters()[0];
  return param ? propertiesDescribed(checker, checker.getTypeOfSymbolAtLocation(param, declaration)) : out;
}

/** The web's prop types snapshot: `scripts/component-docs-web-prop-types.json` (component → prop → described type). */
export function webPropTypes() {
  return JSON.parse(fs.readFileSync(path.join(PACKAGE_ROOT, 'scripts/component-docs-web-prop-types.json'), 'utf8')).components;
}

/**
 * The web's prop types read from `@astryxdesign/core` and `@astryxdesign/lab` beside this package (lab first, as the
 * docs compare), for the documented props of the named components (`{Name: [prop, …]}`); null where those sources are
 * not present.
 */
export function webPropTypesFromSources(propsByName) {
  const names = Object.keys(propsByName).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const out = {};
  for (const pkg of ['lab', 'core']) {
    const file = path.join(PACKAGE_ROOT, '..', pkg, 'src/index.ts');
    if (!fs.existsSync(file)) return null;
    const program = ts.createProgram([file], {noEmit: true, skipLibCheck: true, strict: true, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, types: []});
    const checker = program.getTypeChecker();
    const list = checker.getExportsOfModule(checker.getSymbolAtLocation(program.getSourceFile(file)));
    for (const name of names) {
      if (out[name]) continue;
      const symbol = list.find(item => item.name === name);
      if (!symbol) continue;
      const target = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
      const declaration = target.valueDeclaration ?? target.declarations?.[0];
      const param = declaration && checker.getTypeOfSymbolAtLocation(target, declaration).getCallSignatures()[0]?.getParameters()[0];
      if (!param) continue;
      const documented = new Set(propsByName[name]);
      out[name] = Object.fromEntries(Object.entries(propertiesDescribed(checker, checker.getTypeOfSymbolAtLocation(param, declaration))).filter(([prop]) => documented.has(prop)));
    }
  }
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

/** A short digest of a prop's two described types: what a reviewed entry was written against. */
export function propTypesDigest(web, native) {
  return fnv(`${web}\u0000${native}`);
}

/**
 * The closed list: every documented prop the web also has whose React Native type differs from the web's in any way
 * (a narrower union, no ReactNode, a string for a number, no function, other keys). Its words came from the web, so
 * each needs a reviewed entry in `scripts/component-docs-prop-types-reviewed.json`.
 */
export function propsWithOtherTypes(docs, web = webPropTypes()) {
  const out = [];
  for (const {file, doc} of docs) {
    const theirs = web[doc.name];
    if (!theirs) continue;
    const source = file.replace(/\.doc\.mjs$/, '.tsx');
    const ours = nativePropTypes(doc.name, source);
    for (const prop of doc.props ?? []) {
      if (!(prop.name in theirs) || !(prop.name in ours) || theirs[prop.name] === ours[prop.name]) continue;
      out.push({key: `${doc.name}.${prop.name}`, type: prop.type, digest: propTypesDigest(theirs[prop.name], ours[prop.name]), web: theirs[prop.name], native: ours[prop.name]});
    }
  }
  return out;
}

/** The reviewed entries (`scripts/component-docs-prop-types-reviewed.json`). */
export function reviewedPropTypes() {
  const file = path.join(PACKAGE_ROOT, 'scripts/component-docs-prop-types-reviewed.json');
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).props : {};
}

/** What the closed list is missing: a prop with no reviewed entry, an entry whose types changed, an unused entry. */
export function propTypeReviewProblems(list, reviewed = reviewedPropTypes()) {
  const problems = [];
  const keys = new Set(list.map(item => item.key));
  for (const item of list) {
    const entry = reviewed[item.key];
    if (!entry) problems.push(`${item.key} (${item.type}): its type differs from the web's and it has no reviewed entry`);
    else if (entry.digest !== item.digest || entry.type !== item.type) problems.push(`${item.key}: the reviewed entry was written for another type (${entry.type}, ${entry.digest}); now ${item.type}, ${item.digest}`);
    else if (!(entry.verdict === 'fits' || entry.verdict === 'rewritten') || !entry.reason?.trim()) problems.push(`${item.key}: an entry needs a verdict ('fits' or 'rewritten') and a reason`);
  }
  for (const key of Object.keys(reviewed)) if (!keys.has(key)) problems.push(`${key}: reviewed entry for a prop not on the list`);
  return problems;
}

/**
 * The forms a doc's differences call absent: `notOfferedNames`, plus each object form written in braces in the subject
 * of a sentence that says something is not offered or web-only, as `{minWidth,max,repeat}`, and a prop's config object
 * (`mobileNav's configuration object`) as `mobileNav:object`. A subject attributed to core
 * (`core’s config object ({…})`) names core's form and is left out.
 */
export function notOfferedForms(description) {
  const out = new Set(notOfferedNames(description));
  const differences = description.split(/Differences from the web component:|\nNotes:/)[1] ?? '';
  for (const gap of differences.split('\n- ')) {
    for (const {sentence} of splitSentences(gap)) {
      const claim = /\b(?:is|are) (?:web-only|not offered)\b|\bnot offered\b/.exec(sentence);
      if (!claim) continue;
      // The subject: the clause right before the claim, after the last colon, semicolon or dash.
      const subject = sentence
        .slice(0, claim.index)
        .split(/[:;—]\s|\s-\s/)
        .pop();
      if (/^\s*core['’]s\b/i.test(subject)) continue;
      // `mobileNav's configuration object`: that prop's object form.
      for (const match of subject.matchAll(/(?<![\w’'])`?([a-z][\w$]*)`?['’]s (?:configuration|config) object\b/g)) out.add(`${match[1]}:object`);
      for (const group of subject.matchAll(/(core['’]s[^{]*)?\{([^{}]*)\}/g)) {
        if (group[1]) continue;
        const keys = group[2]
          .split(/[,;]|\s+/)
          .map(key => /^([A-Za-z_$][\w$]*)\??(?::|$)/.exec(key.trim().replace(/^\.\.\./, ''))?.[1])
          .filter(Boolean);
        if (keys.length) out.add(`{${keys.join(',')}}`);
      }
    }
  }
  return [...out];
}

// ---------------------------------------------------------------------------------------------
// Web-origin words (the docs test checks that each one shipped has a current review)
// ---------------------------------------------------------------------------------------------

function docFilesUnder(root, into = []) {
  if (!fs.existsSync(root)) return into;
  for (const entry of fs.readdirSync(root, {withFileTypes: true})) {
    if (entry.name === 'node_modules') continue;
    const file = path.join(root, entry.name);
    if (entry.isDirectory()) docFilesUnder(file, into);
    else if (entry.name.endsWith('.doc.mjs')) into.push(file);
  }
  return into.sort();
}

/** A sentence as compared with the web doc: quotes, units, case, spacing and the closing stop do not count. */
export function webComparable(text) {
  return text
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/(\d)\s?dp\b/g, '$1px')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.:;]$/, '')
    .toLowerCase();
}

/**
 * Every string of each web doc under `root` (the vendored core docs, or `@astryxdesign/core`'s own in meta/astryx),
 * comparable, by each name it documents (its own name and the names it lists).
 */
export function loadWebText(root) {
  const byName = new Map();
  const strings = value => (typeof value === 'string' ? [value] : Array.isArray(value) ? value.flatMap(strings) : value && typeof value === 'object' ? Object.values(value).flatMap(strings) : []);
  for (const file of docFilesUnder(root)) {
    const source = parse(file, ts.ScriptKind.JS);
    const scope = constants(source);
    const node = scope.get('docs');
    if (!node) continue;
    const doc = clean(literal(node, scope));
    if (!doc || typeof doc.name !== 'string' || doc.name === '') continue;
    const text = webComparable(strings(doc).join(' \u0000 '));
    const names = [doc.name, ...(doc.components ?? []).map(entry => entry?.name).filter(name => typeof name === 'string' && name !== '')];
    for (const name of names) byName.set(name, `${byName.get(name) ?? ''} \u0000 ${text}`);
  }
  return name => byName.get(name) ?? '';
}

/** A component source's lines without its flavour-only blocks (the internal flavour's, below). */
const flavour = {lines: source => source};

/**
 * Code as a review is keyed to it: without its flavour-only blocks, spacing and trailing commas, so the internal and the
 * open flavour of one source read the same.
 */
export function reviewedSource(source) {
  return flavour.lines(source)
    .replace(/\s+/g, '')
    .replace(/,([)\]}>])/g, '$1');
}

/** What a review was written against: the sentence and the code it cites (`citedCode`, read as `reviewedSource`). */
export function webTextDigest(sentence, cited) {
  let hash = 0x811c9dc5;
  for (const char of `${sentence}\u0000${reviewedSource(cited)}`) hash = Math.imul(hash ^ char.codePointAt(0), 0x01000193) >>> 0;
  return hash.toString(16).padStart(8, '0');
}

// ---------------------------------------------------------------------------------------------
// The code a review cites
// ---------------------------------------------------------------------------------------------

/**
 * The node kinds a cited line resolves to: a statement or declaration, or one of these smaller units (a `case` clause, a
 * prop's type or default, an object field, a JSX attribute, child expression, element or opening tag, an export name).
 * An array element is a unit too (one entry of a style list).
 */
const CITED_UNITS = new Set([
  ts.SyntaxKind.PropertySignature,
  ts.SyntaxKind.MethodSignature,
  ts.SyntaxKind.PropertyAssignment,
  ts.SyntaxKind.ShorthandPropertyAssignment,
  ts.SyntaxKind.SpreadAssignment,
  ts.SyntaxKind.PropertyDeclaration,
  ts.SyntaxKind.BindingElement,
  ts.SyntaxKind.Parameter,
  ts.SyntaxKind.EnumMember,
  ts.SyntaxKind.ExportSpecifier,
  ts.SyntaxKind.JsxAttribute,
  ts.SyntaxKind.JsxSpreadAttribute,
  ts.SyntaxKind.JsxExpression,
  ts.SyntaxKind.JsxElement,
  ts.SyntaxKind.JsxFragment,
  ts.SyntaxKind.JsxOpeningElement,
  ts.SyntaxKind.JsxSelfClosingElement,
  ts.SyntaxKind.CaseClause,
  ts.SyntaxKind.DefaultClause,
]);

const isCitedUnit = node =>
  CITED_UNITS.has(node.kind) ||
  (ts.isStatement(node) && !ts.isBlock(node)) ||
  ts.isClassElement(node) ||
  ts.isTypeElement(node) ||
  (ts.isArrayLiteralExpression(node.parent) && node.parent.elements.includes(node));

/** `forwardRef` or `memo`, bare or as a member (`React.memo`): a wrapper whose first argument is the component. */
const isComponentWrapper = callee => {
  const name = ts.isIdentifier(callee) ? callee.text : ts.isPropertyAccessExpression(callee) ? callee.name.text : '';
  return name === 'forwardRef' || name === 'memo';
};

/**
 * The body of a declaration that has one: a function, a class, an interface, an enum, or a `const` bound to a function
 * (also through `forwardRef(…)` or `memo(…)`; any other call, such as a hook's, is a value and has no body here). For a
 * class, an interface or an enum, its opening brace.
 */
function declarationBody(node) {
  if (ts.isFunctionLike(node) && node.body) return node.body;
  if (ts.isClassDeclaration(node) || ts.isInterfaceDeclaration(node) || ts.isEnumDeclaration(node)) {
    return node.getChildren().find(child => child.kind === ts.SyntaxKind.OpenBraceToken) ?? null;
  }
  if (ts.isVariableStatement(node) && node.declarationList.flags & ts.NodeFlags.Const && node.declarationList.declarations.length === 1) {
    let init = node.declarationList.declarations[0].initializer;
    while (init && !ts.isArrowFunction(init) && !ts.isFunctionExpression(init)) {
      if (ts.isParenthesizedExpression(init) || ts.isAsExpression(init) || ts.isSatisfiesExpression(init)) init = init.expression;
      else if (ts.isCallExpression(init) && isComponentWrapper(init.expression)) init = init.arguments[0];
      else init = undefined;
    }
    if (init) return init.body;
  }
  return null;
}

/**
 * One file read for citing: its lines and, for each line, the units its tokens resolve to. A token resolves to its
 * deepest enclosing unit on every line it spans (wrapped JSX text, a multi-line template literal). A line's code tokens
 * decide its units; punctuation counts only on a line with no code, so `a, b,` cites `a` and `b`, not their list, and a
 * line of `/>` cites the element it closes.
 */
export function citeIndex(file, text) {
  const kind = /\.[jt]sx$/.test(file) ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, kind);
  const lines = text.split('\n');
  const code = lines.map(() => []);
  const punctuation = lines.map(() => []);
  const visit = (node, unit) => {
    // A JSDoc block is a comment: its lines cite themselves.
    if (node.kind >= ts.SyntaxKind.FirstJSDocNode && node.kind <= ts.SyntaxKind.LastJSDocNode) return;
    const own = node !== sf && isCitedUnit(node) ? node : unit;
    const children = node.getChildren(sf);
    if (children.length > 0) {
      for (const child of children) visit(child, own);
      return;
    }
    if (!own || node.kind === ts.SyntaxKind.EndOfFileToken || node.getWidth(sf) === 0) return;
    if (ts.isJsxText(node) && node.containsOnlyTriviaWhiteSpaces) return;
    const tokenText = node.getText(sf);
    const start = node.getStart(sf) + (tokenText.length - tokenText.trimStart().length);
    const end = node.getStart(sf) + tokenText.trimEnd().length;
    const isPunctuation = node.kind >= ts.SyntaxKind.FirstPunctuation && node.kind <= ts.SyntaxKind.LastPunctuation;
    const into = isPunctuation ? punctuation : code;
    const lastLine = sf.getLineAndCharacterOfPosition(Math.max(start, end - 1)).line;
    for (let line = sf.getLineAndCharacterOfPosition(start).line; line <= lastLine; line++) {
      if (!into[line].includes(own)) into[line].push(own);
    }
  };
  visit(sf, null);
  return {sf, lines, units: lines.map((_, line) => (code[line].length ? code[line] : punctuation[line])), spans: new Map()};
}

/**
 * What lines `first`–`last` (1-based) cite, with the stretch of the file it covers (`key`) and where it starts (`pos`), or
 * null when the lines are not in the file. Each unit a token on them resolves to counts whole, in source order; a unit
 * inside another cited unit adds nothing. A declaration that runs past the cited lines and has a body (a function, a
 * class, an interface, an enum, or a `const` bound to a function) gives the part before its body, its signature, plus
 * the units of its body on the cited lines. A comment line gives its own text; a blank line adds nothing; lines that
 * give nothing else give their own text.
 */
function citedSpan(index, first, last) {
  const {sf, lines, units} = index;
  if (first < 1 || last < first || last > lines.length) return null;
  const found = [];
  const comments = [];
  for (let line = first - 1; line < last; line++) {
    for (const unit of units[line]) if (!found.includes(unit)) found.push(unit);
    if (units[line].length === 0 && /\S/.test(lines[line])) comments.push(line);
  }
  if (found.length === 0 && comments.length === 0) {
    return {text: lines.slice(first - 1, last).join('\n'), key: `lines ${first}-${last}`, pos: sf.getPositionOfLineAndCharacter(first - 1, 0)};
  }
  const lastEnd = sf.getPositionOfLineAndCharacter(last - 1, 0) + lines[last - 1].length;
  const contains = (outer, inner) => outer !== inner && outer.getStart(sf) <= inner.getStart(sf) && outer.getEnd() >= inner.getEnd();
  const outermost = list => list.filter(unit => !list.some(other => contains(other, unit)));
  const parts = [];
  // A declaration cut to its signature still cites the units of its body that sit on the cited lines.
  for (let pending = outermost(found); pending.length > 0; ) {
    const next = [];
    for (const unit of pending) {
      const body = declarationBody(unit);
      const start = unit.getStart(sf);
      if (body && unit.getEnd() > lastEnd) {
        parts.push({start, end: body.getStart(sf), text: sf.text.slice(start, body.getStart(sf))});
        next.push(...outermost(found.filter(other => contains(unit, other) && other.getStart(sf) >= body.getStart(sf))));
      } else parts.push({start, end: unit.getEnd(), text: unit.getText(sf)});
    }
    pending = next;
  }
  for (const line of comments) {
    const start = sf.getPositionOfLineAndCharacter(line, 0);
    if (!parts.some(part => part.start <= start && part.end >= start + lines[line].length)) parts.push({start, end: start + lines[line].length, text: lines[line]});
  }
  parts.sort((a, b) => a.start - b.start);
  return {text: parts.map(part => part.text).join('\n'), key: parts.map(part => `${part.start}-${part.end}`).join(','), pos: parts[0].start, end: Math.max(...parts.map(part => part.end))};
}

/** The code lines `first`–`last` (1-based) cite (`citedSpan`), or null when the lines are not in the file. */
export function citedCode(index, first, last) {
  return citedSpan(index, first, last)?.text ?? null;
}

/**
 * The digest of a sentence and the code lines `first`–`last` cite, or null when the lines are not in the file. When the
 * same cited code appears more than once in its file (from other lines of the same count), the digest covers the whole
 * top-level declaration around the cited copy, or the whole file when there is none or the cited code is that whole
 * statement, so an edit to the cited copy always reads as a change, never as a move to another copy.
 */
export function citedDigest(sentence, index, first, last) {
  const span = citedSpan(index, first, last);
  if (!span) return null;
  const count = last - first + 1;
  if (!index.spans.has(count)) {
    const keysByText = new Map();
    for (let start = 1; start + count - 1 <= index.lines.length; start++) {
      const other = citedSpan(index, start, start + count - 1);
      const text = reviewedSource(other.text);
      if (!keysByText.has(text)) keysByText.set(text, new Set());
      keysByText.get(text).add(other.key);
    }
    index.spans.set(count, keysByText);
  }
  if (index.spans.get(count).get(reviewedSource(span.text)).size === 1) return webTextDigest(sentence, span.text);
  const {sf} = index;
  const around = sf.statements.find(statement => statement.getStart(sf) <= span.pos && statement.getEnd() > span.pos);
  // A top-level statement that is itself the cited code has no declaration around it: the whole file stands in.
  const isCited = around && around.getStart(sf) >= span.pos && around.getEnd() <= span.end;
  return webTextDigest(sentence, `${span.text}\u0000in:${around && !isCited ? around.getText(sf) : sf.text}`);
}

/** A review's `where` (`src/…:line` or `src/…:first-last`) as a file and lines, or null. */
export function parseWhere(where) {
  const match = /^(src\/[\w/.-]+):(\d+)(?:-(\d+))?$/.exec(where ?? '');
  return match ? {file: match[1], first: Number(match[2]), last: Number(match[3] ?? match[2])} : null;
}

/**
 * Where a review stands against the code: `current` (its digest is the sentence and the code `where` cites:
 * `citedDigest`), `moved` (other lines of the same file give the same digest: `where` gives the nearest), or `stale`
 * (any other digest, or its file is gone: review the sentence again). An edit to the cited code is never current. A review
 * with no `where` digests the sentence alone. `read` gives a package file's text, or null; `cache` keeps each file's
 * reading across reviews.
 */
export function reviewStatus(sentence, entry, read = readPackageFile, cache = new Map()) {
  const at = parseWhere(entry.where);
  if (!entry.where) return {state: webTextDigest(sentence, '') === entry.digest ? 'current' : 'stale', digest: webTextDigest(sentence, '')};
  if (!at) return {state: 'stale', digest: null};
  if (!cache.has(at.file)) {
    const text = read(at.file);
    cache.set(at.file, text == null ? null : citeIndex(at.file, text));
  }
  const index = cache.get(at.file);
  if (!index) return {state: 'stale', digest: null};
  const span = at.last - at.first;
  const here = citedDigest(sentence, index, at.first, at.last);
  if (here === entry.digest) return {state: 'current', where: entry.where, digest: here};
  // Moved code keeps its review: the nearest lines whose cited code gives the same digest.
  for (let distance = 1; distance < index.lines.length; distance++) {
    for (const first of [at.first - distance, at.first + distance]) {
      if (first < 1 || first + span > index.lines.length) continue;
      if (citedDigest(sentence, index, first, first + span) === entry.digest) return {state: 'moved', where: `${at.file}:${first}${span ? `-${first + span}` : ''}`, digest: entry.digest};
    }
  }
  return {state: 'stale', where: entry.where, digest: here};
}

function readPackageFile(file) {
  const full = path.join(PACKAGE_ROOT, file);
  return fs.existsSync(full) ? fs.readFileSync(full, 'utf8') : null;
}
