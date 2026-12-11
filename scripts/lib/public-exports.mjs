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
/** The spellings a JavaScript module may be imported by, after its stem. */
const JS_EXTENSIONS = [
  '.js',
  '.mjs',
  '.cjs',
  '.jsx',
  '/index.js',
  '/index.mjs',
];

/**
 * @typedef {object} SourceReader
 * @property {(file: string) => string | null} read text of a repo-relative
 *   file, or null when the file does not exist
 */

/**
 * @typedef {object} ExportedValue
 * @property {string} name the exported name
 * @property {'hook' | 'component' | 'value' | 'unreadable'} kind `unreadable`:
 *   an `export *` of a module the reader cannot read, named by its path
 * @property {string} file repo-relative file that declares it
 * @property {string} local its name in that file
 */

/**
 * @typedef {object} Binding
 * @property {'type' | 'value' | 'unknown' | 'unread'} space
 * @property {string} file
 * @property {string} local
 * @property {ts.Node | null} node the declaration, when this file declares it
 */

/**
 * Calls whose result is a value, not a component, even when PascalCase. The
 * whole callee must match, so another object's `create` is not a value.
 */
const VALUE_FACTORY =
  /^((React\.)?createContext|(stylex\.)?(defineVars|defineConsts|createTheme|keyframes|positionTry|firstThatWorks)|stylex\.create|Symbol)$/;

/** Calls that return their first argument, so the argument decides the kind. */
const PASS_THROUGH = /^Object\.freeze$/;

/**
 * Whether a module specifier names another package, not a file.
 * @param {string | null} spec
 * @returns {spec is string}
 */
function isPackageSpecifier(spec) {
  return spec != null && !spec.startsWith('.') && !spec.startsWith('/');
}

/**
 * The expression inside any parentheses, `as`, `satisfies` and type
 * assertions.
 * @param {ts.Expression} expression
 * @returns {ts.Expression}
 */
function unwrap(expression) {
  let inner = expression;
  while (
    ts.isAsExpression(inner) ||
    ts.isSatisfiesExpression(inner) ||
    ts.isParenthesizedExpression(inner) ||
    ts.isTypeAssertionExpression(inner)
  ) {
    inner = inner.expression;
  }
  return inner;
}

/**
 * Whether a class extends an error class: a base named `…Error`, or a base
 * this reader can follow, through any files, to such a class.
 * @param {Binding} binding the binding whose file declares the class
 * @param {ts.ClassLikeDeclaration} classNode
 * @param {(binding: Binding, local: string) => Binding | undefined} lookup
 * @param {number} depth
 * @returns {boolean}
 */
function extendsError(binding, classNode, lookup, depth) {
  const heritage = classNode.heritageClauses?.find(
    clause => clause.token === ts.SyntaxKind.ExtendsKeyword,
  )?.types[0]?.expression;
  if (!heritage) return false;
  const base = unwrap(heritage);
  if (/Error$/.test(base.getText(classNode.getSourceFile()))) return true;
  if (!ts.isIdentifier(base) || depth > 5) return false;
  const target = lookup(binding, base.text);
  const node = target?.node;
  if (!target || !node) return false;
  const declared = ts.isVariableDeclaration(node)
    ? node.initializer && unwrap(node.initializer)
    : node;
  return declared != null &&
    (ts.isClassDeclaration(declared) || ts.isClassExpression(declared))
    ? extendsError(target, declared, lookup, depth + 1)
    : false;
}

/**
 * Every PascalCase value export is a component, except a name in capitals, a
 * `*Context`, an enum, a class that extends an error class, a literal (object,
 * array, string, number, template, boolean or regular expression), a `new`
 * expression and the result of a value factory such as `createContext` or
 * `stylex.defineVars`. Another name for a declaration takes that
 * declaration's kind. An export whose declaration this reader cannot see,
 * such as another package's export, a namespace, a destructured name or an
 * `export import` alias, is judged by its name.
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
  // An export with no declaration to read (another package's, a namespace, a
  // destructured name) is judged by its name alone.
  if (
    node == null ||
    ts.isBindingElement(node) ||
    ts.isImportEqualsDeclaration(node)
  ) {
    return 'component';
  }
  // A chain too long to follow is judged by its name.
  if (depth > 5) return 'component';
  if (ts.isEnumDeclaration(node)) return 'value';
  const initializer = ts.isVariableDeclaration(node)
    ? node.initializer && unwrap(node.initializer)
    : undefined;
  const classNode =
    initializer && ts.isClassExpression(initializer) ? initializer : node;
  if (ts.isClassDeclaration(classNode) || ts.isClassExpression(classNode)) {
    return extendsError(binding, classNode, lookup, depth)
      ? 'value'
      : 'component';
  }
  if (ts.isFunctionDeclaration(node)) return 'component';
  let init = ts.isVariableDeclaration(node)
    ? node.initializer
    : ts.isExpression(node)
      ? node
      : undefined;
  // A declaration with no initializer, such as `export let Panel: FC;`, is
  // judged by its name.
  if (!init) return 'component';
  init = unwrap(init);
  if (
    ts.isObjectLiteralExpression(init) ||
    ts.isArrayLiteralExpression(init) ||
    ts.isStringLiteralLike(init) ||
    ts.isTemplateExpression(init) ||
    ts.isNumericLiteral(init) ||
    ts.isBigIntLiteral(init) ||
    ts.isRegularExpressionLiteral(init) ||
    ts.isNewExpression(init) ||
    ts.isPrefixUnaryExpression(init) ||
    init.kind === ts.SyntaxKind.TrueKeyword ||
    init.kind === ts.SyntaxKind.FalseKeyword ||
    init.kind === ts.SyntaxKind.NullKeyword
  ) {
    return 'value';
  }
  if (ts.isIdentifier(init)) {
    const target = lookup(binding, init.text);
    return target ? classify(name, target, lookup, depth + 1) : 'component';
  }
  if (ts.isCallExpression(init)) {
    const callee = init.expression.getText(init.getSourceFile());
    if (VALUE_FACTORY.test(callee)) return 'value';
    const [first] = init.arguments;
    if (PASS_THROUGH.test(callee) && first != null) {
      return classify(name, {...binding, node: first}, lookup, depth + 1);
    }
  }
  return 'component';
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

/**
 * Every name a destructuring pattern declares.
 * @param {ts.BindingName} pattern
 * @returns {Array<ts.BindingElement & {name: ts.Identifier}>}
 */
function bindingElements(pattern) {
  if (ts.isIdentifier(pattern)) return [];
  return pattern.elements.flatMap(element =>
    ts.isOmittedExpression(element)
      ? []
      : ts.isIdentifier(element.name)
        ? [/** @type {ts.BindingElement & {name: ts.Identifier}} */ (element)]
        : bindingElements(element.name),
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
 * Reads the value exports of the entry files and of every module they
 * re-export. A name that several entries export is listed once.
 * @param {SourceReader} reader
 * @param {string | string[]} entries repo-relative entry files
 * @returns {ExportedValue[]} sorted by name
 */
export function readPublicExports(reader, entries) {
  /** @type {Map<string, string | null>} */
  const texts = new Map();
  /** @param {string} file */
  const read = file => {
    if (!texts.has(file)) texts.set(file, reader.read(file));
    return texts.get(file) ?? null;
  };
  /** @type {Map<string, {exports: Map<string, Binding>, locals: Map<string, Binding>, imports: Map<string, {from: string | null, source: string, name: string, typeOnly: boolean}>, stars: string[], unreadStars: string[], named: Array<{from: string | null, source: string | null, external: boolean, name: string, exported: string, typeOnly: boolean}>, defaultExpression: ts.Expression | null}>} */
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

  /**
   * The identity of a module the reader cannot read: another package's
   * specifier, or the repository path of the file a relative specifier
   * names, so every spelling of one module has one identity.
   * @param {string} file the file that names the module
   * @param {string} spec
   * @returns {string}
   */
  function unreadModule(file, spec) {
    if (isPackageSpecifier(spec)) return spec;
    const base = path.posix.join(path.posix.dirname(file), spec);
    const stem = base.replace(/\.(m?js|cjs|jsx)$/, '');
    for (const candidate of [base, ...JS_EXTENSIONS.map(e => stem + e)]) {
      if (read(candidate) != null) return candidate;
    }
    return base;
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
      unreadStars: [],
      named: [],
      /** @type {ts.Expression | null} */
      defaultExpression: null,
    };
    modules.set(file, info);
    /** @param {string} name @param {'type'|'value'} space @param {ts.Node} node @param {boolean} exported */
    const declare = (name, space, node, exported) => {
      // A type that shares a value's name (`export type Chip = …` after
      // `export const Chip`) does not hide the value.
      if (space === 'type' && info.locals.get(name)?.space === 'value') return;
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
          } else {
            for (const element of bindingElements(d.name)) {
              declare(element.name.text, 'value', element, exported);
            }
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
        (ts.isFunctionDeclaration(statement) ||
          ts.isClassDeclaration(statement)) &&
        exported &&
        hasDefaultModifier(statement)
      ) {
        info.exports.set('default', {
          space: 'value',
          file,
          local: 'default',
          node: statement,
        });
      } else if (ts.isImportEqualsDeclaration(statement)) {
        declare(
          statement.name.text,
          statement.isTypeOnly ? 'type' : 'value',
          statement,
          exported,
        );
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
        const source = statement.moduleSpecifier.text;
        const from = resolveSpecifier(file, source);
        const bindings = statement.importClause.namedBindings;
        if (statement.importClause.name) {
          info.imports.set(statement.importClause.name.text, {
            from,
            source,
            name: 'default',
            typeOnly: statement.importClause.isTypeOnly,
          });
        }
        if (bindings && ts.isNamespaceImport(bindings)) {
          info.imports.set(bindings.name.text, {
            from: null,
            source,
            name: '*',
            typeOnly: statement.importClause.isTypeOnly,
          });
        }
        if (bindings && ts.isNamedImports(bindings)) {
          for (const el of bindings.elements) {
            info.imports.set(el.name.text, {
              from,
              source,
              name: (el.propertyName ?? el.name).text,
              typeOnly: statement.importClause.isTypeOnly || el.isTypeOnly,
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
        const clause = statement.exportClause;
        if (clause == null) {
          if (from && !statement.isTypeOnly) info.stars.push(from);
          if (!from && spec?.startsWith('.') && !statement.isTypeOnly) {
            info.unreadStars.push(unreadModule(file, spec));
          }
        } else if (ts.isNamespaceExport(clause)) {
          if (!statement.isTypeOnly) {
            declare(clause.name.text, 'value', null, true);
          }
        } else if (ts.isNamedExports(clause)) {
          for (const el of clause.elements) {
            info.named.push({
              from,
              source: spec,
              external: spec != null && from == null,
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
    // A path is never an export name, so it cannot collide with one.
    for (const module of info.unreadStars) {
      out.set(module, {space: 'unread', file: module, local: '*', node: null});
    }
    for (const [name, binding] of info.exports) out.set(name, binding);
    const expression = info.defaultExpression;
    if (expression) {
      const named = ts.isIdentifier(expression)
        ? (info.locals.get(expression.text) ??
          (info.imports.get(expression.text)?.from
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
      } else if (!item.external) {
        binding = info.locals.get(item.name);
        const imported = info.imports.get(item.name);
        if (!binding && imported?.typeOnly) {
          binding = {space: 'type', file, local: item.name, node: null};
        } else if (!binding && imported?.from) {
          binding = exportsOf(imported.from, visiting).get(imported.name);
        } else if (!binding && imported) {
          binding = {
            space: 'unknown',
            file: unreadModule(file, imported.source),
            local: imported.name,
            node: null,
          };
        }
      }
      binding ??= {
        space: 'unknown',
        // A module the reader cannot read has one identity, whichever file
        // re-exports from it.
        file:
          item.from ?? (item.source ? unreadModule(file, item.source) : file),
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
    return imported?.from
      ? exportsOf(imported.from).get(imported.name)
      : undefined;
  };

  /** @type {Map<string, Binding>} */
  const all = new Map();
  for (const entry of Array.isArray(entries) ? entries : [entries]) {
    for (const [name, binding] of exportsOf(entry)) {
      if (!all.has(name)) all.set(name, binding);
    }
  }
  /** @type {ExportedValue[]} */
  const values = [];
  for (const [name, binding] of all) {
    if (binding.space === 'type') continue;
    values.push({
      name,
      kind:
        binding.space === 'unread'
          ? 'unreadable'
          : classify(name, binding, lookup),
      file: binding.file,
      local: binding.local,
    });
  }
  return values.sort((a, b) => (a.name < b.name ? -1 : 1));
}
