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
