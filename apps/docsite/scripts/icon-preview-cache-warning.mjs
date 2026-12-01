// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file icon-preview-cache-warning.mjs
 *
 * A Webpack plugin that drops one accepted cache warning from the build log.
 * next.config.mjs adds it only when the `DOCSITE_ICON_SET` build setting adds
 * the template icon loader and the icon library import loader.
 *
 * Webpack's persistent cache tracks each loader and the modules it imports.
 * These loaders import the icon sets and the template docs at build time
 * through `packages/cli/foundation/fs/import-url.mjs`. Webpack cannot follow
 * its `import(url)`, so it warns whenever the cache captures its build
 * dependencies (a cold or invalidated cache). The warning is accurate: the
 * cache does not track those modules. The template loader adds each template
 * doc as a dependency of its preview, so a doc change still rebuilds the
 * preview. Any other build-dependency warning still shows.
 *
 * @input Webpack's infrastructure log
 * @output The log without the warning for `fs/import-url.mjs`
 * @position Build-time docsite tooling, read by next.config.mjs
 */

import * as path from 'node:path';

const PLUGIN = 'IconPreviewCacheWarning';

/** The module whose `import(url)` the cache cannot follow. */
export const IMPORT_URL_MODULE = path.resolve(
  import.meta.dirname,
  '../../../packages/cli/foundation/fs/import-url.mjs',
);

/**
 * Whether a log entry is the accepted warning: a `warn` that names the
 * import-url module and its `import(url)` expression.
 * @param {string} type
 * @param {unknown[] | undefined} args
 */
export function isAcceptedCacheWarning(type, args) {
  const message = args?.[0];
  return (
    type === 'warn' &&
    typeof message === 'string' &&
    message.includes(IMPORT_URL_MODULE) &&
    message.includes('import(url)')
  );
}

export class IconPreviewCacheWarning {
  /**
   * @param {{hooks: {infrastructureLog: {tap: (name: string, fn: (origin: string, type: string, args?: unknown[]) => true | undefined) => void}}}} compiler
   */
  apply(compiler) {
    compiler.hooks.infrastructureLog.tap(PLUGIN, (_origin, type, args) =>
      isAcceptedCacheWarning(type, args) ? true : undefined,
    );
  }
}
