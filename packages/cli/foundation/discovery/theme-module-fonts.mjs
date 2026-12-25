// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Fonts a built theme module loads itself.
 *
 * A theme module can import stylesheets for their side effects. When one of
 * those stylesheets declares an `@font-face` rule, the module loads fonts on
 * its own, whatever the generated app module imports. The module is read,
 * never run: only its static imports count, so a dynamic import, a script, or
 * an import through another JavaScript module is not seen.
 *
 * @input A built theme module file
 * @output The stylesheets it statically imports that declare `@font-face`
 * @position packages/cli/foundation/discovery — shared theme inspection
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import {babelParse} from '../runtime/lazy-dependencies.mjs';
import {resolvePackageModule} from './module-exports.mjs';

const FONT_FACE = /@font-face\b/iu;
const CSS_COMMENT = /\/\*[\s\S]*?\*\//gu;

/**
 * The file a stylesheet import names from the module that writes it.
 * @param {string} specifier
 * @param {string} moduleFile
 * @returns {string | null}
 */
function resolveStylesheet(specifier, moduleFile) {
  const file = specifier.startsWith('.')
    ? path.resolve(path.dirname(moduleFile), specifier)
    : resolvePackageModule(specifier, moduleFile);
  if (!file) return null;
  try {
    return fs.statSync(file).isFile() ? file : null;
  } catch {
    return null;
  }
}

/**
 * The stylesheets a theme module statically imports that declare an
 * `@font-face` rule, in import order. An unreadable or unparsable module
 * gives none: it loads nothing this reader can show.
 * @param {string} moduleFile
 * @returns {Array<{specifier: string, file: string}>}
 */
export function themeModuleFontStylesheets(moduleFile) {
  /** @type {any} */
  let ast;
  try {
    ast = babelParse(fs.readFileSync(moduleFile, 'utf-8'), {
      sourceType: 'module',
      plugins: ['importAttributes'],
    });
  } catch {
    return [];
  }
  /** @type {Array<{specifier: string, file: string}>} */
  const found = [];
  for (const node of ast.program.body) {
    if (node.type !== 'ImportDeclaration' || node.importKind === 'type') {
      continue;
    }
    const specifier = node.source.value;
    // A query (`?inline`, `?url`) hands the stylesheet over as data; only a
    // plain import applies it to the page.
    if (typeof specifier !== 'string' || !/\.css$/u.test(specifier)) {
      continue;
    }
    const file = resolveStylesheet(specifier, moduleFile);
    if (!file) continue;
    let css;
    try {
      css = fs.readFileSync(file, 'utf-8');
    } catch {
      continue;
    }
    if (FONT_FACE.test(css.replace(CSS_COMMENT, ''))) {
      found.push({specifier, file});
    }
  }
  return found;
}
