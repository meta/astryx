// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * A barrel's named re-exports, read from its syntax tree (so its layout, quoting and trailing commas do not count): each
 * name with the module it comes from and whether its own doc comment says @deprecated.
 */
import * as ts from 'typescript';

export type BarrelExport = {name: string; from: string; deprecated: boolean};

export function namedReExports(text: string): BarrelExport[] {
  const file = ts.createSourceFile(
    'barrel.ts',
    text,
    ts.ScriptTarget.Latest,
    true,
  );
  const out: BarrelExport[] = [];
  for (const statement of file.statements) {
    if (
      !ts.isExportDeclaration(statement) ||
      !statement.exportClause ||
      !ts.isNamedExports(statement.exportClause)
    )
      continue;
    const from =
      statement.moduleSpecifier && ts.isStringLiteral(statement.moduleSpecifier)
        ? statement.moduleSpecifier.text
        : '';
    for (const element of statement.exportClause.elements) {
      const comments =
        ts.getLeadingCommentRanges(text, element.getFullStart()) ?? [];
      out.push({
        name: element.name.text,
        from,
        deprecated: comments.some(range =>
          text.slice(range.pos, range.end).includes('@deprecated'),
        ),
      });
    }
  }
  return out;
}
