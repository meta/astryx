// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Syntax-tree helpers for tests that read the package's own sources. A test asks the parsed source (TypeScript's
 * parser) for imports, exports, calls and literal values instead of matching the text, so quotes, spacing, trailing
 * commas and where a formatter breaks a line change no result, and a check whose pattern stops matching cannot pass by
 * reading nothing.
 */
import ts from 'typescript';

/** The parsed source (TSX for `.tsx` and `.jsx` files, TypeScript otherwise). */
export function parseSource(file: string, text: string): ts.SourceFile {
  return ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    /\.[jt]sx$/.test(file) ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
}

/** Every node of the tree, depth first. */
export function eachNode(node: ts.Node, visit: (node: ts.Node) => void): void {
  visit(node);
  ts.forEachChild(node, child => eachNode(child, visit));
}

/** The value of a string literal (either quote) or a template literal without substitutions; undefined otherwise. */
export function stringOf(node: ts.Node | undefined): string | undefined {
  return node &&
    (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))
    ? node.text
    : undefined;
}

/** `node` without the parentheses, `as` and `satisfies` around it. */
export function unwrap(node: ts.Expression): ts.Expression {
  let out = node;
  while (
    ts.isParenthesizedExpression(out) ||
    ts.isAsExpression(out) ||
    ts.isSatisfiesExpression(out) ||
    ts.isTypeAssertionExpression(out)
  ) {
    out = out.expression;
  }
  return out;
}

const NOT_A_LITERAL = Symbol('not a literal');

/** A literal written in the source as its value: objects, arrays, strings, numbers, booleans, null; NOT_A_LITERAL otherwise. */
export function literalValue(node: ts.Expression): unknown {
  const expression = unwrap(node);
  const text = stringOf(expression);
  if (text !== undefined) {
    return text;
  }
  if (ts.isNumericLiteral(expression)) {
    return Number(expression.text);
  }
  if (
    ts.isPrefixUnaryExpression(expression) &&
    expression.operator === ts.SyntaxKind.MinusToken &&
    ts.isNumericLiteral(expression.operand)
  ) {
    return -Number(expression.operand.text);
  }
  if (expression.kind === ts.SyntaxKind.TrueKeyword) {
    return true;
  }
  if (expression.kind === ts.SyntaxKind.FalseKeyword) {
    return false;
  }
  if (expression.kind === ts.SyntaxKind.NullKeyword) {
    return null;
  }
  if (ts.isArrayLiteralExpression(expression)) {
    return expression.elements.map(element => literalValue(element));
  }
  if (ts.isObjectLiteralExpression(expression)) {
    const out: Record<string, unknown> = {};
    for (const property of expression.properties) {
      if (!ts.isPropertyAssignment(property)) {
        return NOT_A_LITERAL;
      }
      const name = propertyName(property.name);
      if (name === undefined) {
        return NOT_A_LITERAL;
      }
      out[name] = literalValue(property.initializer);
    }
    return out;
  }
  return NOT_A_LITERAL;
}

/** A property's name when it is written out (an identifier, a string or a number); undefined for a computed name. */
export function propertyName(name: ts.PropertyName): string | undefined {
  if (ts.isIdentifier(name) || ts.isPrivateIdentifier(name)) {
    return name.text;
  }
  if (
    ts.isStringLiteral(name) ||
    ts.isNumericLiteral(name) ||
    ts.isNoSubstitutionTemplateLiteral(name)
  ) {
    return name.text;
  }
  return undefined;
}

/** The exported `const` declarations of a file whose name matches `name`, with their declared type's text and initializer. */
export function exportedConsts(
  source: ts.SourceFile,
  name: RegExp,
): {name: string; type: string | undefined; initializer: ts.Expression}[] {
  const out: {
    name: string;
    type: string | undefined;
    initializer: ts.Expression;
  }[] = [];
  for (const statement of source.statements) {
    if (
      !ts.isVariableStatement(statement) ||
      !statement.modifiers?.some(
        modifier => modifier.kind === ts.SyntaxKind.ExportKeyword,
      )
    ) {
      continue;
    }
    for (const declaration of statement.declarationList.declarations) {
      if (
        ts.isIdentifier(declaration.name) &&
        name.test(declaration.name.text) &&
        declaration.initializer
      ) {
        out.push({
          name: declaration.name.text,
          type: declaration.type?.getText(source),
          initializer: declaration.initializer,
        });
      }
    }
  }
  return out;
}

export type ModuleReference = {
  /** The module specifier as written (its value: quotes do not count). */
  specifier: string;
  kind: 'import' | 'export' | 'require' | 'dynamic-import' | 'side-effect';
  /** The imported or re-exported names (`default` for a default import, `*` for a namespace); [] for a bare import. */
  names: string[];
  /** Type-only names (`import type {…}` or `type X` in the list). */
  typeNames: string[];
};

/** Every module a file names: imports, re-exports, `require('…')` and `import('…')` with a literal specifier. */
export function moduleReferences(source: ts.SourceFile): ModuleReference[] {
  const out: ModuleReference[] = [];
  eachNode(source, node => {
    if (ts.isImportDeclaration(node)) {
      const specifier = stringOf(node.moduleSpecifier);
      if (specifier === undefined) {
        return;
      }
      const clause = node.importClause;
      if (!clause) {
        out.push({specifier, kind: 'side-effect', names: [], typeNames: []});
        return;
      }
      const names: string[] = [];
      const typeNames: string[] = [];
      const add = (name: string, typeOnly: boolean) =>
        (typeOnly ? typeNames : names).push(name);
      if (clause.name) {
        add('default', clause.isTypeOnly);
      }
      const bindings = clause.namedBindings;
      if (bindings && ts.isNamespaceImport(bindings)) {
        add('*', clause.isTypeOnly);
      }
      if (bindings && ts.isNamedImports(bindings)) {
        for (const element of bindings.elements) {
          add(
            (element.propertyName ?? element.name).text,
            clause.isTypeOnly || element.isTypeOnly,
          );
        }
      }
      out.push({specifier, kind: 'import', names, typeNames});
    } else if (ts.isExportDeclaration(node)) {
      const specifier = stringOf(node.moduleSpecifier);
      if (specifier === undefined) {
        return;
      }
      const names: string[] = [];
      const typeNames: string[] = [];
      const clause = node.exportClause;
      if (!clause) {
        (node.isTypeOnly ? typeNames : names).push('*');
      } else if (ts.isNamespaceExport(clause)) {
        (node.isTypeOnly ? typeNames : names).push('*');
      } else {
        for (const element of clause.elements) {
          (node.isTypeOnly || element.isTypeOnly ? typeNames : names).push(
            (element.propertyName ?? element.name).text,
          );
        }
      }
      out.push({specifier, kind: 'export', names, typeNames});
    } else if (ts.isCallExpression(node) && node.arguments.length >= 1) {
      const specifier = stringOf(node.arguments[0]);
      if (specifier === undefined) {
        return;
      }
      if (
        ts.isIdentifier(node.expression) &&
        node.expression.text === 'require'
      ) {
        out.push({specifier, kind: 'require', names: [], typeNames: []});
      } else if (node.expression.kind === ts.SyntaxKind.ImportKeyword) {
        out.push({specifier, kind: 'dynamic-import', names: [], typeNames: []});
      }
    } else if (
      ts.isImportTypeNode(node) &&
      ts.isLiteralTypeNode(node.argument)
    ) {
      const specifier = stringOf(node.argument.literal);
      if (specifier !== undefined) {
        out.push({specifier, kind: 'import', names: [], typeNames: ['*']});
      }
    }
  });
  return out;
}

/** The value names a file imports from `specifier` (named imports, not type-only). */
export function importedValueNames(
  source: ts.SourceFile,
  specifier: string,
): string[] {
  return moduleReferences(source)
    .filter(
      reference =>
        reference.kind === 'import' && reference.specifier === specifier,
    )
    .flatMap(reference => reference.names);
}

/** A JSDoc or block comment's text, `/**`, `*` and `*\/` taken off and whitespace folded to single spaces. */
function commentText(raw: string): string {
  return raw
    .replace(/^\/\*\*?/, '')
    .replace(/\*\/$/, '')
    .split('\n')
    .map(line => line.replace(/^\s*\*?\s?/, ''))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export type ExportedName = {
  /** The exported name. */
  name: string;
  /** The module re-exported from, or undefined for a local `export {…}`. */
  from: string | undefined;
  typeOnly: boolean;
  /** The doc comments (`/** … *\/`) written before the name in the list, each folded to one line. */
  docs: string[];
};

/** Every name of every `export {…}` list in a file, with the doc comments written before it. */
export function exportListNames(source: ts.SourceFile): ExportedName[] {
  const text = source.text;
  const out: ExportedName[] = [];
  for (const statement of source.statements) {
    if (
      !ts.isExportDeclaration(statement) ||
      !statement.exportClause ||
      !ts.isNamedExports(statement.exportClause)
    ) {
      continue;
    }
    const from = stringOf(statement.moduleSpecifier);
    for (const element of statement.exportClause.elements) {
      const ranges = [
        ...(ts.getTrailingCommentRanges(text, element.pos) ?? []),
        ...(ts.getLeadingCommentRanges(text, element.pos) ?? []),
      ];
      const seen = new Set<number>();
      const docs = ranges
        .filter(
          range =>
            !seen.has(range.pos) &&
            seen.add(range.pos) &&
            text.startsWith('/**', range.pos),
        )
        .sort((a, b) => a.pos - b.pos)
        .map(range => commentText(text.slice(range.pos, range.end)));
      out.push({
        name: element.name.text,
        from,
        typeOnly: statement.isTypeOnly || element.isTypeOnly,
        docs,
      });
    }
  }
  return out;
}

/** The calls in a file whose callee is the identifier `name` (or a property access ending in it). */
export function callsTo(
  source: ts.SourceFile,
  name: string,
): ts.CallExpression[] {
  const out: ts.CallExpression[] = [];
  eachNode(source, node => {
    if (!ts.isCallExpression(node)) {
      return;
    }
    const callee = node.expression;
    if (
      (ts.isIdentifier(callee) && callee.text === name) ||
      (ts.isPropertyAccessExpression(callee) && callee.name.text === name)
    ) {
      out.push(node);
    }
  });
  return out;
}

/** The string literal members of a type (`'a'`, or a union of them); [] for anything else. */
export function stringLiteralMembers(type: ts.TypeNode): string[] {
  let node: ts.TypeNode = type;
  while (ts.isParenthesizedTypeNode(node)) {
    node = node.type;
  }
  if (ts.isUnionTypeNode(node)) {
    return node.types.flatMap(member => stringLiteralMembers(member));
  }
  if (ts.isLiteralTypeNode(node)) {
    const value = stringOf(node.literal);
    return value === undefined ? [] : [value];
  }
  return [];
}

/** A call's arguments that are bare identifiers, by name (undefined for any other argument). */
export function argumentNames(call: ts.CallExpression): (string | undefined)[] {
  return call.arguments.map(argument =>
    ts.isIdentifier(argument) ? argument.text : undefined,
  );
}

/** The string literal members of every property signature `name: 'a' | 'b'` in a file. */
export function propertySignatureStrings(
  source: ts.SourceFile,
  name: string,
): string[] {
  const out: string[] = [];
  eachNode(source, node => {
    if (
      ts.isPropertySignature(node) &&
      propertyName(node.name) === name &&
      node.type
    ) {
      out.push(...stringLiteralMembers(node.type));
    }
  });
  return out;
}

/** The strings assigned to a property anywhere in a file (`X.<property> = 'a'`). */
export function assignedPropertyStrings(
  source: ts.SourceFile,
  property: string,
): string[] {
  const out: string[] = [];
  eachNode(source, node => {
    if (
      !ts.isBinaryExpression(node) ||
      node.operatorToken.kind !== ts.SyntaxKind.EqualsToken
    ) {
      return;
    }
    if (
      !ts.isPropertyAccessExpression(node.left) ||
      node.left.name.text !== property
    ) {
      return;
    }
    const value = stringOf(node.right);
    if (value !== undefined) {
      out.push(value);
    }
  });
  return out;
}
