// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Generated icon-set origin parsing, split from icon-set-writer.mjs so
 *   static template-icon mapping does not pull integration loaders into
 *   build-dependency graphs.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import {babelParse as parse} from '../runtime/lazy-dependencies.mjs';

export const PURE_MARK = /\/\*\s*[#@]__PURE__\s*\*\/\s*/gu;
export const PURE = '/* @__PURE__ */ ';

/**
 * An authoring error with an ERR_* code and suggestions.
 */
export class IconSetAuthoringError extends Error {
  /**
   * @param {string} message
   * @param {string} code
   * @param {Array<{name: string, reason: string}>} [suggestions]
   */
  constructor(message, code, suggestions = []) {
    super(message);
    this.code = code;
    this.suggestions = suggestions;
  }
}

/**
 * Where each type member of a statement ends (the members of every type
 * literal and interface in it).
 * @param {any} node
 * @returns {number[]}
 */
function typeMemberEnds(node) {
  /** @type {number[]} */
  const ends = [];
  /** @param {any} each */
  const visit = each => {
    if (each == null || typeof each !== 'object') return;
    if (Array.isArray(each)) {
      for (const item of each) visit(item);
      return;
    }
    if (typeof each.type !== 'string') return;
    const members =
      each.type === 'TSTypeLiteral'
        ? each.members
        : each.type === 'TSInterfaceBody'
          ? each.body
          : null;
    if (members) {
      for (const member of members) ends.push(member.end);
    }
    for (const key of Object.keys(each)) {
      if (
        key === 'loc' ||
        key === 'leadingComments' ||
        key === 'trailingComments' ||
        key === 'innerComments'
      ) {
        continue;
      }
      visit(each[key]);
    }
  };
  visit(node);
  return ends;
}

/**
 * A statement's text with whitespace, quotes, padding and trailing
 * separators normalized, its comments as written.
 * @param {string} statement
 */
export function collapsedStatement(statement) {
  return statement
    .replace(/\s+/gu, ' ')
    .replace(/"((?:[^"'\\]|\\.)*)"/gu, "'$1'")
    .replace(/([{(]) /gu, '$1')
    .replace(/[,;]? ?([})])/gu, '$1')
    .trim()
    .replace(/ ?;$/u, '');
}

/**
 * One statement's text in the normalized form {@link generatedStatements}
 * gives.
 * @param {string} statement
 */
export function normalizedStatement(statement) {
  return collapsedStatement(statement.replace(PURE_MARK, ''));
}

/**
 * The text of each top-level statement of a module, as written, with a
 * separator after each type member a formatter left without one.
 * @param {string} text
 * @param {string} label the module's path, for the error
 * @returns {string[]}
 */
export function statementTexts(text, label) {
  let ast;
  try {
    ast = parse(text, {sourceType: 'module', plugins: ['jsx', 'typescript']});
  } catch (error) {
    throw new IconSetAuthoringError(
      `The generated icons module ${label} does not parse (${error instanceof Error ? error.message : String(error)}). Fix or delete it, then run the command again.`,
      'ERR_INVALID_ARGUMENT',
    );
  }
  return ast.program.body.map(node => {
    const start = /** @type {number} */ (node.start);
    // A formatter without semicolons ends each type member with a line
    // break, which collapses to a space: give each member its separator.
    const separators = typeMemberEnds(node)
      .filter(end => !/^\s*[;,]/u.test(text.slice(end, end + 1)))
      .filter(end => !/[;,]$/u.test(text.slice(end - 1, end)))
      .sort((a, b) => b - a);
    let statement = text.slice(start, /** @type {number} */ (node.end));
    for (const end of separators) {
      const at = end - start;
      statement = `${statement.slice(0, at)};${statement.slice(at)}`;
    }
    return statement;
  });
}

/**
 * @param {string} text
 * @param {string} label the module's path, for the error
 * @returns {string[]}
 */
export function generatedStatements(text, label) {
  return statementTexts(text, label).map(normalizedStatement);
}

/**
 * Where each of the set's exports comes from, read from its generated
 * module: the module it re-exports or adapts (a package specifier, or a
 * `./` path from the package root) and the export it reads there
 * (`default` for a default export).
 * @param {string} packageDir
 * @param {string} generated
 * @returns {Map<string, {module: string, source: string, adapt: boolean}>}
 */
export function generatedOrigins(packageDir, generated) {
  /** @type {Map<string, {module: string, source: string, adapt: boolean}>} */
  const origins = new Map();
  const file = path.join(packageDir, generated);
  if (!fs.existsSync(file)) return origins;
  let statements;
  try {
    statements = generatedStatements(fs.readFileSync(file, 'utf-8'), generated);
  } catch {
    return origins;
  }
  /** @param {string} specifier as the generated module writes it */
  const fromRoot = specifier => {
    if (!specifier.startsWith('.')) return specifier;
    const rel = path
      .relative(packageDir, path.resolve(path.dirname(file), specifier))
      .split(path.sep)
      .join('/');
    return `./${rel}`;
  };
  for (const statement of statements) {
    const reexport = /^export \{(\w+)(?: as (\w+))?\} from '([^']+)'$/u.exec(
      statement,
    );
    if (reexport) {
      origins.set(reexport[2] ?? reexport[1], {
        module: fromRoot(reexport[3]),
        source: reexport[1],
        adapt: false,
      });
      continue;
    }
    const adapted = /^import \{(\w+) as (\w+)Source\} from '([^']+)'$/u.exec(
      statement,
    );
    if (adapted) {
      origins.set(adapted[2], {
        module: fromRoot(adapted[3]),
        source: adapted[1],
        adapt: true,
      });
      continue;
    }
    const adaptedDefault = /^import (\w+)Source from '([^']+)'$/u.exec(
      statement,
    );
    if (adaptedDefault) {
      origins.set(adaptedDefault[1], {
        module: fromRoot(adaptedDefault[2]),
        source: 'default',
        adapt: true,
      });
    }
  }
  return origins;
}
