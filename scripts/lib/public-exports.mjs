// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The public components and hooks a package entry exports.
 *
 * @input A package entry file (`src/index.ts`) and a reader for the package's
 *   source files, from the working tree or from a commit.
 * @output Each value export of the entry, followed through `export *` and
 *   named re-exports to its declaration, with its kind: a hook, a component,
 *   or another value. Type-only exports are left out.
 * @position check-new-export-examples compares these lists at a pull
 *   request's base and head. The reader parses syntax only, so it needs no
 *   build and no type check.
 */

import path from 'node:path';
import ts from 'typescript';

const EXTENSIONS = ['.ts', '.tsx', '/index.ts', '/index.tsx'];

/**
 * @typedef {object} SourceReader
 * @property {(file: string) => string | null} read text of a repo-relative
 *   file, or null when the file does not exist
 */

/**
 * @typedef {object} ExportedValue
 * @property {string} name the exported name
 * @property {'hook' | 'component' | 'value'} kind
 * @property {string} file repo-relative file that declares it
 * @property {string} local its name in that file
 */

/**
 * @typedef {object} Binding
 * @property {'type' | 'value' | 'unknown'} space
 * @property {string} file
 * @property {string} local
 * @property {ts.Node | null} node the declaration, when this file declares it
 */

/**
 * A component is a PascalCase value declared as a function, as a
 * `forwardRef(...)`, `memo(...)` or `Object.assign(...)` result, as a
 * PascalCase member such as `Tabs.Panel` or a context's `Provider`, or as
 * another component under a new name or type. A class is a component in a
 * `.tsx` file, or in any file when it extends a React component class. In a
 * `.tsx` file, the result of any other call is a component too. A context
 * object, a constant in capitals and other values are not.
 * @param {string} name
 * @param {Binding} binding
 * @param {(binding: Binding, local: string) => Binding | undefined} lookup
 *   finds a name declared or imported in a binding's file
 * @param {number} [depth]
 * @returns {'hook' | 'component' | 'value'}
 */
function classify(name, binding, lookup, depth = 0) {
  if (/^use[A-Z0-9]/.test(name)) return 'hook';
  if (!/^[A-Z]/.test(name) || /^[A-Z0-9_]+$/.test(name)) return 'value';
  if (/Context$/.test(name)) return 'value';
  const node = binding.node;
  if (node == null || depth > 5) return 'value';
  const inTsx = binding.file.endsWith('.tsx');
  if (ts.isFunctionDeclaration(node)) return 'component';
  /** @param {ts.Expression} expression */
  const isComponentReference = expression =>
    ts.isIdentifier(expression) &&
    /^[A-Z]/.test(expression.text) &&
    (() => {
      const target = lookup(binding, expression.text);
      return (
        target != null &&
        classify(expression.text, target, lookup, depth + 1) === 'component'
      );
    })();
  if (ts.isClassDeclaration(node)) {
    const base = node.heritageClauses?.find(
      clause => clause.token === ts.SyntaxKind.ExtendsKeyword,
    )?.types[0]?.expression;
    if (inTsx || base == null) return inTsx ? 'component' : 'value';
    return /(^|\.)(Pure)?Component$/.test(base.getText(node.getSourceFile())) ||
      isComponentReference(base)
      ? 'component'
      : 'value';
  }
  let init = ts.isVariableDeclaration(node)
    ? node.initializer
    : ts.isExpression(node)
      ? node
      : undefined;
  if (!init) return 'value';
  while (
    ts.isAsExpression(init) ||
    ts.isSatisfiesExpression(init) ||
    ts.isParenthesizedExpression(init)
  ) {
    init = init.expression;
  }
  if (ts.isPropertyAccessExpression(init) && /^[A-Z]/.test(init.name.text)) {
    return 'component';
  }
  if (ts.isIdentifier(init)) {
    const target = lookup(binding, init.text);
    return target
      ? classify(name, target, lookup, depth + 1)
      : inTsx
        ? 'component'
        : 'value';
  }
  if (ts.isArrowFunction(init) || ts.isFunctionExpression(init)) {
    return 'component';
  }
  if (ts.isCallExpression(init)) {
    const callee = init.expression.getText(init.getSourceFile());
    if (
      /(^|\.)(forwardRef|memo|lazy)$/.test(callee) ||
      callee === 'Object.assign'
    ) {
      return 'component';
    }
    // A higher-order component: a call that wraps a component.
    if (init.arguments.some(isComponentReference)) return 'component';
    if (/(^|\.)(createContext|create|defineVars|createTheme)$/.test(callee)) {
      return 'value';
    }
    return inTsx ? 'component' : 'value';
  }
  return 'value';
}

/** @param {ts.Node} node */
function hasDefaultModifier(node) {
  return (
    ts.canHaveModifiers(node) &&
    (ts.getModifiers(node) ?? []).some(
      m => m.kind === ts.SyntaxKind.DefaultKeyword,
    )
  );
}

/** @param {ts.Node} node */
function hasExportModifier(node) {
  return (
    ts.canHaveModifiers(node) &&
    (ts.getModifiers(node) ?? []).some(
      m => m.kind === ts.SyntaxKind.ExportKeyword,
    )
  );
}

/**
 * Reads the value exports of `entry` and of every module it re-exports.
 * @param {SourceReader} reader
 * @param {string} entry repo-relative entry file
 * @returns {ExportedValue[]} sorted by name
 */
export function readPublicExports(reader, entry) {
  /** @type {Map<string, string | null>} */
  const texts = new Map();
  /** @param {string} file */
  const read = file => {
    if (!texts.has(file)) texts.set(file, reader.read(file));
    return texts.get(file) ?? null;
  };
  /** @type {Map<string, {exports: Map<string, Binding>, locals: Map<string, Binding>, imports: Map<string, {from: string, name: string}>, stars: string[], named: Array<{from: string | null, name: string, exported: string, typeOnly: boolean}>, defaultExpression: ts.Expression | null}>} */
  const modules = new Map();
  /** @type {Map<string, Map<string, Binding>>} */
  const resolved = new Map();

  /** @param {string} from @param {string} spec */
  function resolveSpecifier(from, spec) {
    if (!spec.startsWith('.')) return null;
    const base = path.posix.join(path.posix.dirname(from), spec);
    const stem = base.replace(/\.(m?js|jsx)$/, '');
    for (const candidate of [base, ...EXTENSIONS.map(e => stem + e)]) {
      if (/\.tsx?$/.test(candidate) && read(candidate) != null) {
        return candidate;
      }
    }
    return null;
  }

  /** @param {string} file */
  function parse(file) {
    const cached = modules.get(file);
    if (cached) return cached;
    const text = read(file) ?? '';
    const sf = ts.createSourceFile(
      file,
      text,
      ts.ScriptTarget.Latest,
      true,
      file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
    );
    const info = {
      exports: new Map(),
      locals: new Map(),
      imports: new Map(),
      stars: [],
      named: [],
      /** @type {ts.Expression | null} */
      defaultExpression: null,
    };
    modules.set(file, info);
    /** @param {string} name @param {'type'|'value'} space @param {ts.Node} node @param {boolean} exported */
    const declare = (name, space, node, exported) => {
      const binding = {space, file, local: name, node};
      info.locals.set(name, binding);
      if (exported) info.exports.set(name, binding);
    };
    for (const statement of sf.statements) {
      const exported = hasExportModifier(statement);
      if (ts.isVariableStatement(statement)) {
        for (const d of statement.declarationList.declarations) {
          if (ts.isIdentifier(d.name)) {
            declare(d.name.text, 'value', d, exported);
          }
        }
      } else if (
        (ts.isFunctionDeclaration(statement) ||
          ts.isClassDeclaration(statement) ||
          ts.isEnumDeclaration(statement)) &&
        statement.name
      ) {
        declare(statement.name.text, 'value', statement, exported);
        if (exported && hasDefaultModifier(statement)) {
          info.exports.set('default', info.locals.get(statement.name.text));
        }
      } else if (
        ts.isExportAssignment(statement) &&
        !statement.isExportEquals
      ) {
        info.defaultExpression = statement.expression;
      } else if (
        (ts.isInterfaceDeclaration(statement) ||
          ts.isTypeAliasDeclaration(statement)) &&
        statement.name
      ) {
        declare(statement.name.text, 'type', statement, exported);
      } else if (
        ts.isImportDeclaration(statement) &&
        ts.isStringLiteral(statement.moduleSpecifier) &&
        statement.importClause
      ) {
        const from = resolveSpecifier(file, statement.moduleSpecifier.text);
        const bindings = statement.importClause.namedBindings;
        if (from && statement.importClause.name) {
          info.imports.set(statement.importClause.name.text, {
            from,
            name: 'default',
          });
        }
        if (from && bindings && ts.isNamedImports(bindings)) {
          for (const el of bindings.elements) {
            info.imports.set(el.name.text, {
              from,
              name: (el.propertyName ?? el.name).text,
            });
          }
        }
      } else if (ts.isExportDeclaration(statement)) {
        const spec =
          statement.moduleSpecifier &&
          ts.isStringLiteral(statement.moduleSpecifier)
            ? statement.moduleSpecifier.text
            : null;
        const from = spec == null ? null : resolveSpecifier(file, spec);
        if (spec != null && from == null) continue;
        const clause = statement.exportClause;
        if (clause == null) {
          if (from) info.stars.push(from);
        } else if (ts.isNamedExports(clause)) {
          for (const el of clause.elements) {
            info.named.push({
              from,
              name: (el.propertyName ?? el.name).text,
              exported: el.name.text,
              typeOnly: statement.isTypeOnly || el.isTypeOnly,
            });
          }
        }
      }
    }
    return info;
  }

  /**
   * @param {string} file
   * @param {Set<string>} visiting
   * @returns {Map<string, Binding>}
   */
  function exportsOf(file, visiting = new Set()) {
    const done = resolved.get(file);
    if (done) return done;
    if (visiting.has(file)) return new Map();
    visiting.add(file);
    const info = parse(file);
    /** @type {Map<string, Binding>} */
    const out = new Map();
    for (const star of info.stars) {
      for (const [name, binding] of exportsOf(star, visiting)) {
        if (name !== 'default' && !out.has(name)) out.set(name, binding);
      }
    }
    for (const [name, binding] of info.exports) out.set(name, binding);
    const expression = info.defaultExpression;
    if (expression) {
      const named = ts.isIdentifier(expression)
        ? (info.locals.get(expression.text) ??
          (info.imports.has(expression.text)
            ? exportsOf(info.imports.get(expression.text).from, visiting).get(
                info.imports.get(expression.text).name,
              )
            : undefined))
        : undefined;
      out.set(
        'default',
        named ?? {space: 'value', file, local: 'default', node: expression},
      );
    }
    for (const item of info.named) {
      /** @type {Binding | undefined} */
      let binding;
      if (item.from) {
        binding = exportsOf(item.from, visiting).get(item.name);
      } else {
        binding = info.locals.get(item.name);
        const imported = info.imports.get(item.name);
        if (!binding && imported) {
          binding = exportsOf(imported.from, visiting).get(imported.name);
        }
      }
      binding ??= {
        space: 'unknown',
        file: item.from ?? file,
        local: item.name,
        node: null,
      };
      out.set(
        item.exported,
        item.typeOnly ? {...binding, space: 'type'} : binding,
      );
    }
    visiting.delete(file);
    resolved.set(file, out);
    return out;
  }

  /** @type {(binding: Binding, local: string) => Binding | undefined} */
  const lookup = (binding, local) => {
    const info = parse(binding.file);
    const own = info.locals.get(local);
    if (own) return own;
    const imported = info.imports.get(local);
    return imported ? exportsOf(imported.from).get(imported.name) : undefined;
  };

  /** @type {ExportedValue[]} */
  const values = [];
  for (const [name, binding] of exportsOf(entry)) {
    if (binding.space === 'type') continue;
    values.push({
      name,
      kind: classify(name, binding, lookup),
      file: binding.file,
      local: binding.local,
    });
  }
  return values.sort((a, b) => (a.name < b.name ? -1 : 1));
}
