// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file How CI tooling reads repository paths out of source: a relative
 *   module specifier resolved to a tracked file, and a path literal cut
 *   where code computes the rest.
 * @input A file's repository path, a specifier or literal in it, and the set
 *   of tracked paths.
 * @output MODULE_SPECIFIER, resolveRelative() and literalPath().
 * @position Shared by fs-guard-tests.mjs (the Vitest change scope) and
 *   test-build-scope.mjs (the test-build parts' completeness test), so both
 *   read imports and literals the same way.
 */

import path from 'node:path';

const EXTENSIONS = ['', '.ts', '.tsx', '.mjs', '.js', '.cjs', '.mts', '.cts'];

/**
 * Every module specifier in source, as group 1: `from`, a bare `import '…'`,
 * `import()`, `require()`, `vi.importActual()` and `vi.mock()`.
 */
export const MODULE_SPECIFIER =
  /(?:\bfrom|\bimport|\brequire|\bimportActual|\bmock)\s*\(?\s*['"]([^'"]+)['"]/g;

/**
 * The tracked file a relative specifier names, or null. A TypeScript ESM
 * import names the emitted `.js`; the source is `.ts`.
 * @param {string} from the importing file's repository path
 * @param {string} specifier a specifier that starts with `.`
 * @param {Set<string>} tracked tracked repository paths
 * @returns {string | null}
 */
export function resolveRelative(from, specifier, tracked) {
  const base = path.posix.normalize(
    path.posix.join(path.posix.dirname(from), specifier),
  );
  const stems = [base, base.replace(/\.(?:m|c)?js$/, '')];
  for (const stem of stems) {
    for (const extension of EXTENSIONS) {
      if (tracked.has(stem + extension)) return stem + extension;
    }
    for (const extension of EXTENSIONS.slice(1)) {
      if (tracked.has(`${stem}/index${extension}`))
        return `${stem}/index${extension}`;
    }
  }
  return null;
}

/**
 * A path literal's fixed part (before `${…}` or a glob character), and that
 * part as a repository path: joined to the file's folder when the literal is
 * relative (`./` or `../`), as written otherwise. A literal such as
 * `.github/…` is not relative.
 * @param {string} file the repository path of the file that holds the literal
 * @param {string} literal
 * @returns {{fixed: string, joined: string}}
 */
export function literalPath(file, literal) {
  const fixed = literal.split(/\$\{|[*?[{]/)[0];
  const joined = /^\.\.?\//.test(fixed)
    ? path.posix.normalize(path.posix.join(path.posix.dirname(file), fixed))
    : fixed;
  return {fixed, joined};
}
