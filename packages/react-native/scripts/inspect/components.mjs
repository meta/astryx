// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component inspector's coverage rule (docs/showcase/inspector.md): every public library component calls
// `useInspectable('<Name>', <base props>)` as the first statement of its body. Shared by the codemod
// (`scripts/inspect/codemod.mjs`) and the source test (`src/platform/inspect/coverage.test.ts`).
//
// Public components are the generator's list (scripts/generate-index.mjs → src/coverage.json): every catalog name the
// library implements (`components`, minus aliases — `aliasOf` re-exports another component's function, which
// registers under its own name) and every library addition (`additions`). Each row's `file` is where its exported
// name lives; the body is followed through `export const Name = Body` (also into an imported file) and `forwardRef`.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const PACKAGE_ROOT = path.resolve(here, '../..');
const ts = createRequire(path.join(PACKAGE_ROOT, 'package.json'))('typescript');
export {ts};

export const HOOK = 'useInspectable';

/** The public components, `{name, file}` (file absolute; a platform file is its own entry), sorted by name. */
export function publicComponents(root = PACKAGE_ROOT) {
  const coverage = JSON.parse(fs.readFileSync(path.join(root, 'src/coverage.json'), 'utf8'));
  const rows = [
    ...Object.entries(coverage.components).filter(([, row]) => row.file && !row.aliasOf),
    ...Object.entries(coverage.additions).filter(([, row]) => row.file),
  ];
  // A platform file (`<Name>.ios.tsx`, `<Name>.android.tsx`) is what Metro resolves on that platform: each is checked.
  const files = rows.flatMap(([name, row]) => {
    const file = path.join(root, row.file);
    const variants = ['ios', 'android'].map(platform => file.replace(/\.tsx$/, `.${platform}.tsx`)).filter(variant => fs.existsSync(variant));
    return [file, ...variants].map(each => ({name, file: each}));
  });
  return files.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : a.file < b.file ? -1 : 1));
}

/** The aliases (`aliasOf` rows): they register under their owner's name. */
export function aliasComponents(root = PACKAGE_ROOT) {
  const coverage = JSON.parse(fs.readFileSync(path.join(root, 'src/coverage.json'), 'utf8'));
  return Object.entries(coverage.components).filter(([, row]) => row.aliasOf).map(([name, row]) => ({name, aliasOf: row.aliasOf}));
}

const sources = new Map();
export function parse(file) {
  if (!sources.has(file)) {
    const text = fs.readFileSync(file, 'utf8');
    sources.set(file, ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS));
  }
  return sources.get(file);
}
export function forget(file) {
  sources.delete(file);
}

function resolveImport(fromFile, specifier) {
  if (!specifier.startsWith('.')) return null;
  const base = path.resolve(path.dirname(fromFile), specifier);
  for (const candidate of [`${base}.tsx`, `${base}.ts`, path.join(base, 'index.ts')]) if (fs.existsSync(candidate)) return candidate;
  return null;
}

function unwrap(node) {
  while (node && (ts.isAsExpression(node) || ts.isParenthesizedExpression(node) || ts.isSatisfiesExpression?.(node))) node = node.expression;
  return node;
}

/** A function-like node from an initializer: a function, an arrow, `forwardRef(fn)`, `React.forwardRef(fn)`, `memo(fn)`. */
function functionOf(node, file, depth) {
  node = unwrap(node);
  if (!node) return null;
  if (ts.isFunctionExpression(node) || ts.isArrowFunction(node)) return {file, fn: node};
  if (ts.isCallExpression(node)) {
    const callee = node.expression.getText(parse(file));
    if (/(^|\.)(forwardRef|memo)$/.test(callee) && node.arguments[0]) return functionOf(node.arguments[0], file, depth);
    return null;
  }
  if (ts.isIdentifier(node)) return findLocal(node.text, file, depth + 1);
  return null;
}

/** Finds the function body of `name` declared in (or imported into) `file`. */
export function findLocal(name, file, depth = 0) {
  if (depth > 4) return null;
  const source = parse(file);
  for (const statement of source.statements) {
    if (ts.isFunctionDeclaration(statement) && statement.name?.text === name && statement.body) return {file, fn: statement};
    if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (ts.isIdentifier(declaration.name) && declaration.name.text === name && declaration.initializer) return functionOf(declaration.initializer, file, depth);
      }
    }
  }
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement) || !statement.importClause?.namedBindings || !ts.isNamedImports(statement.importClause.namedBindings)) continue;
    for (const element of statement.importClause.namedBindings.elements) {
      if (element.name.text !== name) continue;
      const target = resolveImport(file, statement.moduleSpecifier.text);
      return target ? findLocal((element.propertyName ?? element.name).text, target, depth + 1) : null;
    }
  }
  return null;
}

/** The body's statements (a block body), or null for an expression-bodied arrow. */
export function bodyStatements(fn) {
  return fn.body && ts.isBlock(fn.body) ? fn.body.statements : null;
}

/** Whether a statement is the codemod's hoisted `const inspectBase = …` (it may precede the hook). */
function isInspectBase(statement) {
  return statement && ts.isVariableStatement(statement) && statement.declarationList.declarations.length === 1 && ts.isIdentifier(statement.declarationList.declarations[0].name) && statement.declarationList.declarations[0].name.text === 'inspectBase';
}

/** `const {…, ...rest} = <param>`: the props destructured in the body; returns the binding pattern or null. */
export function propsDestructuring(statement, fn) {
  const param = fn.parameters[0];
  if (!statement || !param || !ts.isIdentifier(param.name) || !ts.isVariableStatement(statement)) return null;
  const [declaration] = statement.declarationList.declarations;
  if (statement.declarationList.declarations.length !== 1 || !ts.isObjectBindingPattern(declaration.name)) return null;
  if (!declaration.initializer || !ts.isIdentifier(declaration.initializer) || declaration.initializer.text !== param.name.text) return null;
  return declaration.name;
}

/**
 * The hook call in the first statement, `{name, target}` texts, or null. It may follow a hoisted `const inspectBase`
 * or the body's destructuring of its props parameter (`const {…, ...base} = props`).
 */
export function firstHookCall(fn, source) {
  const statements = bodyStatements(fn);
  const lead = statements && (isInspectBase(statements[0]) || propsDestructuring(statements[0], fn)) ? 1 : 0;
  const first = statements?.[lead];
  if (!first || !ts.isExpressionStatement(first)) return null;
  const call = first.expression;
  if (!ts.isCallExpression(call) || call.expression.getText(source) !== HOOK) return null;
  const [nameArg, targetArg] = call.arguments;
  return {name: nameArg && ts.isStringLiteral(nameArg) ? nameArg.text : null, target: targetArg ? targetArg.getText(source) : null, args: call.arguments.map(arg => arg.getText(source))};
}

/**
 * What the codemod passes: the base-props binding of the first parameter (its rest element, or the parameter itself),
 * and the local names bound to `variant` and `size`, when destructured.
 */
export function hookArguments(fn) {
  const param = fn.parameters[0];
  if (!param) return null;
  let pattern = param.name;
  if (ts.isIdentifier(param.name)) {
    const statements = bodyStatements(fn);
    const destructured = propsDestructuring(statements?.[0], fn) ?? propsDestructuring(statements?.[1], fn);
    if (!destructured) return {target: param.name.text, variant: null, size: null};
    pattern = destructured;
  }
  if (!ts.isObjectBindingPattern(pattern)) return null;
  let target = null;
  let variant = null;
  let size = null;
  for (const element of pattern.elements) {
    if (element.dotDotDotToken && ts.isIdentifier(element.name)) target = element.name.text;
    const key = element.propertyName && ts.isIdentifier(element.propertyName) ? element.propertyName.text : ts.isIdentifier(element.name) ? element.name.text : null;
    if (key === 'variant' && ts.isIdentifier(element.name)) variant = element.name.text;
    if (key === 'size' && ts.isIdentifier(element.name)) size = element.name.text;
  }
  return target ? {target, variant, size} : {target: null, variant, size};
}

/** Every public component with its resolved body and whether it calls the hook first with its own name. */
export function audit(root = PACKAGE_ROOT) {
  return publicComponents(root).map(({name, file}) => {
    const found = findLocal(name, file);
    if (!found) return {name, file, problem: 'component body not found'};
    const source = parse(found.file);
    const hook = firstHookCall(found.fn, source);
    const args = hookArguments(found.fn);
    return {name, file, bodyFile: found.file, fn: found.fn, hook, args, ok: hook?.name === name && hook.target !== null};
  });
}

export function relative(file, root = PACKAGE_ROOT) {
  return path.relative(root, file).split(path.sep).join('/');
}
