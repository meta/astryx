// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Where the parts of a copied template are: each run of top-level
 * statements of one kind (imports, data, styles, parts, the page), with its
 * first and last line and the names it declares. A component is a part; a
 * type, a constant or a helper function is data. A short run of data between
 * two runs of one kind joins them, so a part's own tooltip type does not
 * split the parts.
 *
 * @input The source of the file a copy wrote.
 * @output The runs, in file order, or an empty list when the file does not
 *   parse.
 * @position Pure: parses the string and reads nothing else. The copy leaf
 *   puts the runs in its receipt, so an agent can read the parts it needs
 *   instead of the whole file.
 */

import {babelParse} from '../runtime/lazy-dependencies.mjs';

/**
 * @typedef {'imports' | 'data' | 'styles' | 'parts' | 'page'} OutlineKind
 */

/**
 * @typedef {object} OutlineRun
 * @property {OutlineKind} kind - What the statements are.
 * @property {number} start - The first line, counting from 1.
 * @property {number} end - The last line.
 * @property {string[]} names - The names the run declares, in file order.
 */

/** A component's name starts with a capital letter. @param {string} name */
const isComponentName = name => /^[A-Z]/.test(name);

/** The most lines the data between two runs of one kind may span and still join them. */
const JOINS = 8;

/** @param {any} node */
const isFunction = node =>
  node != null && (node.type === 'ArrowFunctionExpression' || node.type === 'FunctionExpression');

/**
 * Whether an expression calls `stylex.<name>(…)`.
 * @param {any} node
 */
function isStylexCall(node) {
  let call = node;
  while (call && (call.type === 'TSAsExpression' || call.type === 'TSSatisfiesExpression')) call = call.expression;
  return (
    call?.type === 'CallExpression' &&
    call.callee?.type === 'MemberExpression' &&
    call.callee.object?.type === 'Identifier' &&
    call.callee.object.name === 'stylex'
  );
}

/**
 * The kind and names of one top-level statement.
 * @param {any} statement
 * @param {Set<string>} pageNames names the default export gives
 * @returns {{kind: OutlineKind, names: string[]}}
 */
function kindOf(statement, pageNames) {
  const node =
    statement.type === 'ExportNamedDeclaration' && statement.declaration ? statement.declaration : statement;
  if (statement.type === 'ImportDeclaration') return {kind: 'imports', names: []};
  if (statement.type === 'ExportDefaultDeclaration') {
    const name = statement.declaration?.id?.name;
    return {kind: 'page', names: name ? [name] : []};
  }
  if (/^TS(TypeAlias|Interface|Enum)Declaration$/.test(node.type)) {
    return {kind: 'data', names: []};
  }
  if (node.type === 'FunctionDeclaration') {
    const name = node.id?.name ?? '';
    return {kind: pageNames.has(name) ? 'page' : isComponentName(name) ? 'parts' : 'data', names: name ? [name] : []};
  }
  if (node.type === 'VariableDeclaration') {
    /** @type {OutlineKind | null} */
    let kind = null;
    /** @type {string[]} */
    const names = [];
    for (const declarator of node.declarations) {
      const name = declarator.id?.type === 'Identifier' ? declarator.id.name : '';
      if (name) names.push(name);
      /** @type {OutlineKind} */
      const own = pageNames.has(name)
        ? 'page'
        : isFunction(declarator.init) && isComponentName(name)
          ? 'parts'
          : isStylexCall(declarator.init)
            ? 'styles'
            : 'data';
      kind = kind === null || kind === own ? own : 'data';
    }
    return {kind: kind ?? 'data', names};
  }
  return {kind: 'data', names: []};
}

/**
 * The runs of a source, in file order.
 * @param {string} source
 * @returns {OutlineRun[]}
 */
export function templateOutline(source) {
  let ast;
  try {
    ast = babelParse(source, {sourceType: 'module', plugins: ['typescript', 'jsx']});
  } catch {
    return [];
  }
  const body = ast.program.body;
  /** @type {Set<string>} */
  const pageNames = new Set();
  for (const statement of body) {
    if (statement.type === 'ExportDefaultDeclaration' && statement.declaration?.type === 'Identifier') {
      pageNames.add(statement.declaration.name);
    }
  }
  /** @type {OutlineRun[]} */
  let runs = [];
  for (const statement of body) {
    // An `export default Page` line only names the page declared above.
    if (statement.type === 'ExportDefaultDeclaration' && statement.declaration?.type === 'Identifier') continue;
    const {kind, names} = kindOf(statement, pageNames);
    const start = statement.loc?.start.line ?? 0;
    const end = statement.loc?.end.line ?? start;
    const last = runs.at(-1);
    if (last && last.kind === kind && kind !== 'page') {
      last.end = end;
      last.names.push(...names);
    } else {
      runs.push({kind, start, end, names: [...names]});
    }
  }
  for (let joined = true; joined; ) {
    joined = false;
    for (let i = 1; i < runs.length - 1; i++) {
      const [before, run, after] = [runs[i - 1], runs[i], runs[i + 1]];
      const short = run.kind === 'data' && run.end - run.start < JOINS;
      if (!short || before.kind !== after.kind || before.kind === 'page') continue;
      runs = [...runs.slice(0, i - 1), {...before, end: after.end, names: [...before.names, ...after.names]}, ...runs.slice(i + 2)];
      joined = true;
      break;
    }
  }
  return runs;
}
