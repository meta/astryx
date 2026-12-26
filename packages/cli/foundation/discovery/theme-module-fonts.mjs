// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Fonts a built theme module loads itself.
 *
 * A theme module can import stylesheets for their side effects. When one of
 * those stylesheets loads a font family (an `@font-face` rule or a font
 * service, also through its own `@import`s, read as the theme build's font
 * reader reads them), the module loads fonts on its own, whatever the
 * generated app module imports. The module is read, never run: only its
 * static imports count, so a dynamic import, a script, or an import through
 * another JavaScript module is not seen.
 *
 * @input A built theme module file
 * @output The stylesheets it statically imports that load a font family, and
 *   the commands that drop a recorded system-font fallback for it
 * @position packages/cli/foundation/discovery — shared theme inspection
 */

import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {babelParse} from '../runtime/lazy-dependencies.mjs';
import {resolvePackageModule} from './module-exports.mjs';
import {stylesheetFontFamilies} from '../fonts/font-stylesheet.mjs';
import {
  formatCliCommand,
  quoteCommandArgument,
} from '../env/package-manager.mjs';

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
 * The stylesheets a theme module statically imports that load a font
 * family, in import order, each with the families it loads. An unreadable
 * or unparsable module gives none: it loads nothing this reader can show.
 * @param {string} moduleFile
 * @returns {Array<{specifier: string, file: string, families: string[]}>}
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
  /** @type {Array<{specifier: string, file: string, families: string[]}>} */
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
    const families = [...stylesheetFontFamilies(file)];
    if (families.length > 0) found.push({specifier, file, families});
  }
  return found;
}

/**
 * Where a shared theme's copy came from, read from the receipt `theme add`
 * keeps in the copy's folder: the folder, archive or URL as given, or null
 * when the receipt does not say. Undefined when the folder holds no receipt
 * (a theme the app wrote or ejected itself) or the copy changed since, since
 * `theme remove` then keeps the copy and an add by its name finds it.
 * @param {string} dir
 * @returns {string | null | undefined}
 */
function sharedCopySource(dir) {
  /** @type {any} */
  let receipt;
  try {
    receipt = JSON.parse(
      fs.readFileSync(path.join(dir, '.astryx-shared.json'), 'utf-8'),
    );
  } catch {
    return fs.existsSync(path.join(dir, '.astryx-shared.json'))
      ? null
      : undefined;
  }
  const changed = Object.entries(receipt?.files ?? {}).some(([name, hash]) => {
    try {
      const bytes = fs.readFileSync(path.join(dir, name));
      return crypto.createHash('sha256').update(bytes).digest('hex') !== hash;
    } catch {
      return true;
    }
  });
  if (changed) return undefined;
  return typeof receipt?.from === 'string' && receipt.from !== ''
    ? receipt.from
    : null;
}

/**
 * The steps that drop a theme's recorded system-font fallback and add it
 * again with its fonts, as one sentence with each command quoted. A default
 * theme beside others is not removed while it is the default, so another
 * theme becomes the default first and the theme is made the default again
 * at the end; a theme not added yet is just added. The add names its
 * package when another package also provides the slug, and a shared copy's
 * folder, archive or URL, since removing the copy deletes it.
 * @param {{themes: Record<string, string>, defaultSlug: string | null, projectDir: string}} state
 * @param {string} slug
 * @param {{owner: string, sharedSlug: boolean, moduleFile?: string}} options
 *   `owner`: the package (or local themes root) the theme comes from;
 *   `sharedSlug`: another owner provides the same slug; `moduleFile`: the
 *   theme's built module, whose folder holds a shared copy's receipt
 * @returns {string}
 */
export function fontFallbackWayOut(
  state,
  slug,
  {owner, sharedSlug, moduleFile},
) {
  const run = (/** @type {string} */ command) =>
    `\`${formatCliCommand(command, state.projectDir)}\``;
  const local = owner.startsWith('.');
  const source =
    local && moduleFile
      ? sharedCopySource(path.dirname(moduleFile))
      : undefined;
  const add =
    source === null
      ? 'add it again from the folder, archive or URL you got it from'
      : run(
          source !== undefined
            ? `theme add ${quoteCommandArgument(source)}`
            : sharedSlug && !local
              ? `theme add ${slug} --package ${owner}`
              : `theme add ${slug}`,
        );
  if (!Object.hasOwn(state.themes, slug)) return add;
  const other = Object.keys(state.themes).find(name => name !== slug);
  const steps =
    state.defaultSlug === slug && other
      ? [
          run(`theme use ${other}`),
          run(`theme remove ${slug}`),
          add,
          run(`theme use ${slug}`),
        ]
      : [run(`theme remove ${slug}`), add];
  return steps.join(', then ');
}
