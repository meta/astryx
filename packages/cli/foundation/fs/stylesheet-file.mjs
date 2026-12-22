// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The files an app's bundler handles that Node cannot load, by name:
 * stylesheets (CSS, and Sass, Less, Stylus or PostCSS source) and assets it
 * gives a URL for (pictures, fonts). A theme module may import one.
 *
 * @input A file name or an import specifier.
 * @output Whether it names such a stylesheet or asset, and whether a
 *   stylesheet is in a language other than CSS.
 * @position foundation/fs — read by the module loader and the starter copy
 */

/**
 * A stylesheet an app's bundler compiles (CSS, or Sass, Less, Stylus or
 * PostCSS source): Node cannot load one, and a theme module may import it.
 */
export const STYLESHEET_FILE =
  /\.(?:css|scss|sass|less|styl|stylus|pcss|postcss|sss)$/i;

/**
 * Files an app's bundler emits and gives a module its URL for (an icon's
 * .svg, a picture, a font): a theme module may import one, and Node cannot
 * load it.
 */
export const ASSET_FILE =
  /\.(?:svg|png|jpe?g|gif|webp|avif|ico|bmp|woff2?|ttf|otf|eot)$/i;

/**
 * The file part of an import that names a file only a bundler loads (a
 * stylesheet or an asset), or null. The file part ends at the first `?` or
 * `#` whose prefix names such a file. A query can hold a `/`, and a folder
 * name can hold a `#` or a `?`.
 * @param {string} specifier
 * @returns {string | null}
 */
export function bundlerFilePart(specifier) {
  const namesBundlerFile = (/** @type {string} */ file) =>
    STYLESHEET_FILE.test(file) || ASSET_FILE.test(file);
  for (let cut = 0; cut < specifier.length; cut += 1) {
    const char = specifier[cut];
    if (
      (char === '?' || char === '#') &&
      namesBundlerFile(specifier.slice(0, cut))
    )
      return specifier.slice(0, cut);
  }
  return namesBundlerFile(specifier) ? specifier : null;
}

/**
 * Whether an import names a file only a bundler loads (a stylesheet or an
 * asset), a query or hash after it left out.
 * @param {string} specifier
 */
export function isBundlerFile(specifier) {
  return bundlerFilePart(specifier) != null;
}

/**
 * Whether an import names a stylesheet in a language other than CSS (Sass,
 * Less, Stylus or PostCSS source), a query or hash after it left out: the
 * one list the theme build loads as stylesheets.
 * @param {string} specifier
 */
export function isOtherLanguageStylesheet(specifier) {
  const file = specifier.replace(/[?#].*$/, '');
  return STYLESHEET_FILE.test(file) && !/\.css$/i.test(file);
}
