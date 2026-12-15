// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Core stylex reader for the web-parity audit (docs/parity/web-parity.md). It parses one core source file with the
 * TypeScript AST, finds every `const <name> = stylex.create({...})`, and returns each namespace's declarations with
 * token references written in the React Native token paths (`colorVars['--color-background-surface']` →
 * `$color.backgroundSurface`). Conditional values keep their `default` and every condition, flattened (`':focus-within'`,
 * `':hover:not(...) @media (hover: hover)'`); custom properties (`'--_field-radius'`) are kept as declarations, and the
 * comparison substitutes them into the `var()` that reads them across every namespace merged for one part. Read-only: the installed `@astryxdesign/core` package (the pinned build-time version, B6)
 * ships its `src/`, so the audit needs no other checkout.
 */
import fs from 'fs';
import path from 'path';
import ts from 'typescript';

/** One declaration value: a token path (`$color.accent`), a literal (string or number), null, or an unreadable expression. */
export type CoreScalar = string | number | null;
export interface CoreValue {
  readonly default: CoreScalar;
  /** Condition → value, nested conditions joined by a space. */
  readonly states: Readonly<Record<string, CoreScalar>>;
}
export type CoreNamespace = Readonly<Record<string, CoreValue>>;
/** `stylex.create` constant name → namespace name → declarations. A namespace given as a function is `dynamic`. */
export type CoreStyleFile = Readonly<
  Record<string, Readonly<Record<string, CoreNamespace | 'dynamic'>>>
>;

const camel = (text: string) =>
  text.replace(/-([a-z0-9])/g, (_, ch: string) => ch.toUpperCase());

/** A core custom property name → the React Native token path, or undefined for groups the RN theme does not carry. */
export function tokenPathOfVar(name: string): string | undefined {
  let match: RegExpMatchArray | null;
  if ((match = name.match(/^--color-(.+)$/))) {
    return `color.${camel(match[1]!)}`;
  }
  if ((match = name.match(/^--spacing-(.+)$/))) {
    return `space.s${match[1]!.replace(/-/g, '_')}`;
  }
  if ((match = name.match(/^--radius-(.+)$/))) {
    return `radius.${camel(match[1]!)}`;
  }
  if ((match = name.match(/^--size-(.+)$/))) {
    return `size.${camel(match[1]!)}`;
  }
  if (name === '--border-width') {
    return 'size.borderWidth';
  }
  if ((match = name.match(/^--shadow-(.+)$/))) {
    return `shadow.${camel(match[1]!)}`;
  }
  if ((match = name.match(/^--focus-outline-(width|color|offset)$/))) {
    return `focus.outline${match[1]![0]!.toUpperCase()}${match[1]!.slice(1)}`;
  }
  if ((match = name.match(/^--font-family-(.+)$/))) {
    return `font.family.${match[1]}`;
  }
  if ((match = name.match(/^--font-size-(.+)$/))) {
    return `font.size.${/^\d/.test(match[1]!) ? `s${match[1]}` : match[1]}`;
  }
  if ((match = name.match(/^--font-weight-(.+)$/))) {
    return `font.weight.${match[1]}`;
  }
  if (
    (match = name.match(
      /^--text-(heading|display)-(\d)-(size|weight|leading)$/,
    ))
  ) {
    return `font.${match[1]}${match[2]}.${match[3]}`;
  }
  if ((match = name.match(/^--text-([a-z]+)-(size|weight|leading)$/))) {
    return `font.${match[1]}.${match[2]}`;
  }
  return undefined;
}

function keyText(name: ts.PropertyName, source: ts.SourceFile): string {
  if (
    ts.isIdentifier(name) ||
    ts.isStringLiteral(name) ||
    ts.isNumericLiteral(name) ||
    ts.isNoSubstitutionTemplateLiteral(name)
  ) {
    return name.text;
  }
  if (ts.isComputedPropertyName(name)) {
    const inner = name.expression;
    if (
      ts.isStringLiteral(inner) ||
      ts.isNoSubstitutionTemplateLiteral(inner)
    ) {
      return inner.text;
    }
    return `[${inner.getText(source)}]`;
  }
  return name.getText(source);
}

interface Scope {
  readonly source: ts.SourceFile;
  /** Top-level `const NAME = <string | template | token>` initialisers, for identifiers used as values or keys. */
  readonly consts: ReadonlyMap<string, ts.Expression>;
}

function scalarOf(node: ts.Expression, scope: Scope, depth = 0): CoreScalar {
  if (
    ts.isParenthesizedExpression(node) ||
    ts.isAsExpression(node) ||
    ts.isSatisfiesExpression(node)
  ) {
    return scalarOf(node.expression, scope, depth);
  }
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return node.text;
  }
  if (ts.isNumericLiteral(node)) {
    return Number(node.text);
  }
  if (
    ts.isPrefixUnaryExpression(node) &&
    node.operator === ts.SyntaxKind.MinusToken &&
    ts.isNumericLiteral(node.operand)
  ) {
    return -Number(node.operand.text);
  }
  if (node.kind === ts.SyntaxKind.NullKeyword) {
    return null;
  }
  if (
    ts.isElementAccessExpression(node) &&
    ts.isIdentifier(node.expression) &&
    /Vars$/.test(node.expression.text) &&
    ts.isStringLiteral(node.argumentExpression)
  ) {
    const tokenPath = tokenPathOfVar(node.argumentExpression.text);
    return tokenPath ? `$${tokenPath}` : `var(${node.argumentExpression.text})`;
  }
  if (ts.isTemplateExpression(node)) {
    let text = node.head.text;
    for (const span of node.templateSpans) {
      const inner = scalarOf(span.expression, scope, depth + 1);
      text += `${typeof inner === 'string' && inner.startsWith('$') ? `{${inner}}` : String(inner)}${span.literal.text}`;
    }
    return text;
  }
  if (ts.isIdentifier(node) && depth < 4) {
    const init = scope.consts.get(node.text);
    if (init) {
      return scalarOf(init, scope, depth + 1);
    }
  }
  // A member of a top-level constant object (`THUMB_SIZE.sm.on`, `as const` included).
  if (ts.isPropertyAccessExpression(node) && depth < 4) {
    const member = constMember(node, scope);
    if (member) {
      return scalarOf(member, scope, depth + 1);
    }
  }
  return `expr:${node.getText(scope.source).replace(/\s+/g, ' ')}`;
}

/** `A.b.c` → the initialiser of `c` in the object literal `const A = {b: {c: …}}`, or undefined. */
function constMember(
  node: ts.PropertyAccessExpression,
  scope: Scope,
): ts.Expression | undefined {
  const unwrap = (expression: ts.Expression): ts.Expression =>
    ts.isParenthesizedExpression(expression) ||
    ts.isAsExpression(expression) ||
    ts.isSatisfiesExpression(expression)
      ? unwrap(expression.expression)
      : expression;
  const base = unwrap(node.expression);
  const object = ts.isIdentifier(base)
    ? scope.consts.get(base.text)
    : ts.isPropertyAccessExpression(base)
      ? constMember(base, scope)
      : undefined;
  const literal = object && unwrap(object);
  if (!literal || !ts.isObjectLiteralExpression(literal)) {
    return undefined;
  }
  for (const property of literal.properties) {
    if (
      ts.isPropertyAssignment(property) &&
      keyText(property.name, scope.source) === node.name.text
    ) {
      return property.initializer;
    }
  }
  return undefined;
}

function conditionKey(name: ts.PropertyName, scope: Scope): string {
  if (ts.isComputedPropertyName(name) && ts.isIdentifier(name.expression)) {
    const init = scope.consts.get(name.expression.text);
    if (init) {
      const value = scalarOf(init, scope);
      if (typeof value === 'string') {
        return value;
      }
    }
  }
  return keyText(name, scope.source);
}

function valueOf(node: ts.Expression, scope: Scope): CoreValue {
  if (!ts.isObjectLiteralExpression(node)) {
    return {default: scalarOf(node, scope), states: {}};
  }
  let fallback: CoreScalar = null;
  const states: Record<string, CoreScalar> = {};
  const walk = (object: ts.ObjectLiteralExpression, prefix: string) => {
    for (const property of object.properties) {
      if (!ts.isPropertyAssignment(property)) {
        continue;
      }
      const key = conditionKey(property.name, scope);
      const condition =
        key === 'default' ? prefix : prefix ? `${prefix} ${key}` : key;
      if (ts.isObjectLiteralExpression(property.initializer)) {
        walk(property.initializer, condition);
      } else if (condition === '') {
        fallback = scalarOf(property.initializer, scope);
      } else {
        states[condition] = scalarOf(property.initializer, scope);
      }
    }
  };
  walk(node, '');
  return {default: fallback, states};
}

function namespaceOf(
  object: ts.ObjectLiteralExpression,
  scope: Scope,
): CoreNamespace {
  const raw: Record<string, CoreValue> = {};
  for (const property of object.properties) {
    if (!ts.isPropertyAssignment(property)) {
      continue;
    }
    const key = conditionKey(property.name, scope);
    // A pseudo-element block (`'::placeholder': {color}`) or a nested condition block holding whole declarations.
    if (
      (key.startsWith('::') || key.startsWith(':') || key.startsWith('@')) &&
      ts.isObjectLiteralExpression(property.initializer)
    ) {
      for (const inner of property.initializer.properties) {
        if (ts.isPropertyAssignment(inner)) {
          raw[`${key}.${keyText(inner.name, scope.source)}`] = valueOf(
            inner.initializer,
            scope,
          );
        }
      }
      continue;
    }
    raw[key] = valueOf(property.initializer, scope);
  }
  // Custom properties stay in the namespace (a later namespace of the same element may set one an earlier one reads);
  // the comparison resolves them across the merged namespaces and never compares them as properties.
  const out: Record<string, CoreValue> = {};
  for (const [key, value] of Object.entries(raw)) {
    out[key] = value;
  }
  return out;
}

function isStylexCreate(node: ts.Expression): node is ts.CallExpression {
  return (
    ts.isCallExpression(node) &&
    ts.isPropertyAccessExpression(node.expression) &&
    ts.isIdentifier(node.expression.expression) &&
    node.expression.expression.text === 'stylex' &&
    node.expression.name.text === 'create' &&
    node.arguments.length === 1
  );
}

/** Parses one core source text. */
export function parseCoreStyles(
  text: string,
  fileName = 'file.tsx',
): CoreStyleFile {
  const source = ts.createSourceFile(
    fileName,
    text,
    ts.ScriptTarget.Latest,
    true,
    fileName.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const consts = new Map<string, ts.Expression>();
  const creates: Array<[string, ts.ObjectLiteralExpression]> = [];
  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement)) {
      continue;
    }
    for (const declaration of statement.declarationList.declarations) {
      if (!ts.isIdentifier(declaration.name) || !declaration.initializer) {
        continue;
      }
      const init = declaration.initializer;
      if (
        isStylexCreate(init) &&
        ts.isObjectLiteralExpression(init.arguments[0]!)
      ) {
        creates.push([declaration.name.text, init.arguments[0]]);
      } else {
        consts.set(declaration.name.text, init);
      }
    }
  }
  const scope: Scope = {source, consts};
  const out: Record<string, Record<string, CoreNamespace | 'dynamic'>> = {};
  for (const [name, object] of creates) {
    const namespaces: Record<string, CoreNamespace | 'dynamic'> = {};
    for (const property of object.properties) {
      if (!ts.isPropertyAssignment(property)) {
        continue;
      }
      const key = keyText(property.name, source);
      const init = property.initializer;
      namespaces[key] = ts.isObjectLiteralExpression(init)
        ? namespaceOf(init, scope)
        : 'dynamic';
    }
    out[name] = namespaces;
  }
  return out;
}

/** The installed core package's `src/` (this package's devDependency, pinned). */
export function coreSourceRoot(): string {
  // The package's `exports` map hides package.json from require.resolve, so the install directory is read directly.
  const root = path.resolve(
    __dirname,
    '../../node_modules/@astryxdesign/core/src',
  );
  if (!fs.existsSync(root)) {
    throw new Error(
      `parity: ${root} is missing; install this package's development dependencies`,
    );
  }
  return root;
}

export function coreVersion(): string {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(coreSourceRoot(), '..', 'package.json'), 'utf8'),
  ) as {version: string};
  return manifest.version;
}

const fileCache = new Map<string, CoreStyleFile>();

/** A vendored core main source the pinned package lacks (`upstream:<core src path>`). */
const UPSTREAM_PREFIX = 'upstream:';
const UPSTREAM_CORE_SRC = path.resolve(__dirname, '../../upstream/core/src');

/** Parses `<core src>/<relative>` (or the vendored `upstream:<relative>`), cached per run. */
export function readCoreStyles(relative: string): CoreStyleFile {
  let parsed = fileCache.get(relative);
  if (!parsed) {
    const file = relative.startsWith(UPSTREAM_PREFIX)
      ? path.join(UPSTREAM_CORE_SRC, relative.slice(UPSTREAM_PREFIX.length))
      : path.join(coreSourceRoot(), relative);
    parsed = parseCoreStyles(fs.readFileSync(file, 'utf8'), relative);
    fileCache.set(relative, parsed);
  }
  return parsed;
}

/** `Field/inputStyles.stylex.ts#inputWrapperStyles.base` → the namespace; throws when the file, constant or namespace is gone. */
export function coreNamespace(ref: string): CoreNamespace {
  const match = ref.match(/^([^#]+)#([^.]+)\.(.+)$/);
  if (!match) {
    throw new Error(`parity: bad core reference ${ref}`);
  }
  const styles = readCoreStyles(match[1]!)[match[2]!];
  const namespace = styles?.[match[3]!];
  if (!namespace || namespace === 'dynamic') {
    throw new Error(
      `parity: core reference ${ref} not found (or dynamic) in @astryxdesign/core ${coreVersion()}`,
    );
  }
  return namespace;
}
