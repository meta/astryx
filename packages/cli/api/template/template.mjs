// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Programmatic API for the template command.
 *
 * This module is BOTH the template dispatcher and the stable import surface for
 * the template family. `template()` discovers the available templates, resolves
 * the requested one, and routes to a leaf (list/show/skeleton/copy/cdn). The shared
 * discovery/IO + cross-command helpers live in `foundation/discovery/template-adapter.mjs` and are
 * RE-EXPORTED here so external import paths (`api/template/template.mjs`) —
 * used by component, layout, search, init, discover, Doctor integration, and
 * lib/project — keep resolving unchanged.
 *
 * @position api/template — the template dispatcher + barrel; leaves live under
 *   ./list, ./show, ./skeleton, ./copy, ./cdn and shared discovery in foundation/discovery.
 */

import {
  discoverAll,
  discoverAllResolved,
  discoverAllUnresolved,
  pkgOf,
  matchTemplateName,
  templateLookupIds,
} from '../../foundation/discovery/template-adapter.mjs';
import {
  docPackageManager,
  quoteCommandArgument,
  runWithDocPackageManager,
} from '../../foundation/env/package-manager.mjs';
import {AstryxError} from '../error.mjs';
import {ERROR_CODES} from '../../foundation/response/error-codes.mjs';
import {orderByAffinity} from '../../foundation/text/suggest-order.mjs';
import {assertTemplateType, templateList} from './list/list.mjs';
import {templateShow} from './show/show.mjs';
import {templateSkeleton} from './skeleton/skeleton.mjs';
import {templateCopy} from './copy/copy.mjs';
import {templateCdn} from './cdn/cdn.mjs';
import {
  linkTemplateDescriptions,
  loadComponentLookup,
  loadTemplateIconSets,
  withOtherCommandHint,
} from './_adapter.mjs';

// Re-export the shared discovery/IO + cross-command helpers so this module
// stays the single import surface for the template family (same exports as
// before the leaf split). `discoverAll` is exposed both under its own name and
// the historical `discoverTemplates` alias.
export {
  discoverAll,
  discoverAll as discoverTemplates,
  discoverAllWithErrors,
  discoverCoreTemplates,
  discoverIntegrationTemplatesForOne,
  stripTemplateAssetRefs,
  replaceDemoMedia,
  replaceDemoContent,
  listTemplates,
  findRelatedBlocks,
  findShowcase,
  extractComponents,
  pkgOf,
} from '../../foundation/discovery/template-adapter.mjs';

/**
 * The runs a refused combination splits into: the mode alone (`template
 * <name> --skeleton`, `template --list`), and the template scaffolded to the
 * path, when a name and a path were given.
 * @param {string[]} mode the mode's own words
 * @param {string | undefined} name
 * @param {string | undefined} targetPath
 * @param {string | undefined} packageFilter
 * @returns {Array<{name: string, reason: string}>}
 */
function eachAlone(mode, name, targetPath, packageFilter) {
  const scope = packageFilter
    ? ` --package ${quoteCommandArgument(packageFilter)}`
    : '';
  const quoted = name ? ` ${quoteCommandArgument(name)}` : '';
  const alone =
    mode[0] === '--list'
      ? {name: `astryx template --list${scope}`, reason: 'list the templates'}
      : {
          name: `astryx template${quoted} ${mode.join(' ')}${scope}`,
          reason: 'print it',
        };
  return [
    alone,
    ...(name && targetPath
      ? [
          {
            name: `astryx template${quoted} ${quoteCommandArgument(targetPath)}${scope}`,
            reason: 'scaffold the template there',
          },
        ]
      : []),
  ];
}

/**
 * @typedef {import('../../foundation/discovery/template-adapter.mjs').DiscoveredTemplate} DiscoveredTemplate
 */
/**
 * @typedef {import('../../foundation/discovery/template-adapter.mjs').TemplateDiscoveryError} TemplateDiscoveryError
 */
/**
 * @typedef {import('../../foundation/discovery/template-adapter.mjs').TemplateDocModule} TemplateDocModule
 */

/**
 * @param {string} [name]
 * @param {object} [options]
 * @param {string} [options.targetPath]
 * @param {boolean} [options.overwrite]
 * @param {boolean} [options.list]
 * @param {boolean} [options.skeleton]
 * @param {boolean | string} [options.cdn] - Write the no-build-step CDN starter page; a string is used as the destination path.
 * @param {boolean} [options.show]
 * @param {'page'|'block'} [options.type] - Filter list views / narrow lookups by template kind.
 * @param {string} [options.package] - Narrow lookups to a specific package (id-only matches across packages are ambiguous).
 * @param {string} [options.cwd]
 * @returns {Promise<{type: string, data: unknown}>}
 */
export async function template(name, options = {}) {
  // Doc `{@pm}` steps in a description render for the project the call
  // names, as search's do.
  const dir = options.cwd ?? process.cwd();
  return runWithDocPackageManager(
    docPackageManager(dir),
    () => templateRead(name, options),
    dir,
  );
}

/**
 * The template call itself, inside its project's package-manager scope.
 * @param {string | undefined} name
 * @param {Parameters<typeof template>[1]} options
 */
async function templateRead(name, options = {}) {
  const {
    list = false,
    skeleton = false,
    show = false,
    cdn = false,
    targetPath,
    overwrite = false,
    type,
    package: packageFilter,
    cwd = process.cwd(),
  } = options;

  if (cdn) {
    const ignored = [
      name ? '<name>' : null,
      list ? '--list' : null,
      skeleton ? '--skeleton' : null,
      type != null ? '--type' : null,
      packageFilter ? '--package' : null,
    ].filter(Boolean);
    if (ignored.length > 0) {
      throw new AstryxError(
        `\`--cdn\` cannot be combined with ${ignored.join(', ')}: the CDN starter does not use templates.`,
        undefined,
        ERROR_CODES.ERR_INVALID_ARGUMENT,
      );
    }
  }
  if (list) {
    const ignored = [
      name ? '<name>' : null,
      targetPath ? '<path>' : null,
      skeleton ? '--skeleton' : null,
      overwrite ? '--overwrite' : null,
    ].filter(Boolean);
    if (ignored.length > 0) {
      throw new AstryxError(
        `\`--list\` cannot be combined with ${ignored.join(', ')}: it lists templates and does not scaffold.`,
        eachAlone(['--list'], name, targetPath, packageFilter),
        ERROR_CODES.ERR_INVALID_ARGUMENT,
      );
    }
  }
  if (skeleton) {
    const ignored = [
      targetPath ? '<path>' : null,
      overwrite ? '--overwrite' : null,
    ].filter(Boolean);
    if (ignored.length > 0) {
      throw new AstryxError(
        `\`--skeleton\` cannot be combined with ${ignored.join(', ')}: it prints the skeleton and does not write files.`,
        eachAlone(['--skeleton'], name, targetPath, packageFilter),
        ERROR_CODES.ERR_INVALID_ARGUMENT,
      );
    }
  }

  // The CDN starter ships as an asset rather than as a discovered template, so
  // it answers before discovery — nothing here needs a name resolved.
  if (cdn) {
    return templateCdn({
      targetPath: typeof cdn === 'string' ? cdn : targetPath,
      overwrite,
      cwd,
    });
  }

  if (type != null) assertTemplateType(type);

  const templates =
    packageFilter === '@astryxdesign/core'
      ? await discoverAllUnresolved(cwd)
      : packageFilter
        ? await discoverAllResolved(cwd)
        : await discoverAll(cwd);

  if (list || (!name && !skeleton)) {
    return linkTemplateDescriptions(
      templateList(templates, {type, package: packageFilter}),
      cwd,
    );
  }

  // Resolve `name` to a single template. Without an explicit package, an active
  // integration replacement owns the Core id it names. Package-qualified lookup
  // stays exact, which keeps the original addressable as
  // `--package @astryxdesign/core`.
  let pool = templates;
  if (type) pool = pool.filter(t => t.type === type);
  if (packageFilter) pool = pool.filter(t => pkgOf(t) === packageFilter);
  let candidates = packageFilter
    ? pool.filter(t => t.dirName === (name ?? ''))
    : matchTemplateName(pool, name ?? '');

  // A rejected same-id declaration must not displace Core for the bare command,
  // but a different-kind integration template remains reachable with --type.
  if (!packageFilter && !type && candidates.length > 1) {
    const core = candidates.filter(t => pkgOf(t) === '@astryxdesign/core');
    const rejected = candidates.filter(t => pkgOf(t) !== '@astryxdesign/core');
    if (
      core.length === 1 &&
      rejected.length === candidates.length - 1 &&
      rejected.every(
        t => t.replacementRejected && t.replacementTarget === (name ?? ''),
      )
    ) {
      candidates = core;
    }
  }

  if (name && candidates.length === 0) {
    /** @param {{dirName: string, name?: string}} t */
    const namesOf = t => [t.dirName, t.name];
    // A filter, not the name, can leave out a template with this id.
    // Name the filter and list those templates.
    // Outside --package @astryxdesign/core, the catalog drops a Core
    // template that an active integration template replaces. List that
    // replacement: the bare id selects it.
    const replacedHere = packageFilter !== '@astryxdesign/core';
    const outside =
      type === 'page' ||
      type === 'block' ||
      (type === undefined && packageFilter)
        ? templates.filter(t =>
            replacedHere
              ? templateLookupIds(t).includes(name)
              : t.dirName === name,
          )
        : [];
    if (outside.length > 0) {
      const listed = outside.map(t => ({
        name: t.dirName,
        reason: `${t.type} template in ${pkgOf(t)}${t.dirName === name ? '' : ` that replaces ${name}`}`,
      }));
      /** @type {Map<import('../../foundation/response/base').Suggestion, (typeof outside)[number]>} */
      const listedFrom = new Map(listed.map((s, i) => [s, outside[i]]));
      throw new AstryxError(
        `No ${type ? `${type} ` : ''}template "${name}"${packageFilter ? ` in package "${packageFilter}"` : ''}`,
        await withOtherCommandHint(name, listed, cwd, s => {
          const template = listedFrom.get(s);
          return template ? namesOf(template) : [s.name];
        }),
        ERROR_CODES.ERR_UNKNOWN_TEMPLATE,
      );
    }
    const ordered = orderByAffinity(name, templates, namesOf, {
      closest: true,
      typos: true,
    });
    const suggestions = ordered.map(t => ({
      name: t.dirName,
      reason: `${t.type} template`,
    }));
    /** @type {Map<import('../../foundation/response/base').Suggestion, (typeof ordered)[number]>} */
    const matched = new Map(suggestions.map((s, i) => [s, ordered[i]]));
    throw new AstryxError(
      `Unknown template "${name}"`,
      await withOtherCommandHint(name, suggestions, cwd, s => {
        const template = matched.get(s);
        return template ? namesOf(template) : [s.name];
      }),
      ERROR_CODES.ERR_UNKNOWN_TEMPLATE,
    );
  }
  if (name && candidates.length > 1) {
    throw new AstryxError(
      `Template "${name}" is ambiguous — narrow it with --type and/or --package.`,
      candidates.map(t => ({
        name: t.dirName,
        reason: `${t.type} template in ${pkgOf(t)}`,
      })),
      ERROR_CODES.ERR_AMBIGUOUS_TEMPLATE,
    );
  }
  const match = candidates[0];

  if (skeleton) {
    return linkTemplateDescriptions(templateSkeleton(match, templates), cwd);
  }

  // The project's icon set decides how the template's icons are written
  // (AST-084 FR9): both the printed source and the copied file follow it.
  // The components it names for one `astryx component` read are the ones
  // that command answers in this project.
  const [iconSets, components] = await Promise.all([
    loadTemplateIconSets(cwd),
    loadComponentLookup(cwd),
  ]);
  if (show || !targetPath) {
    return linkTemplateDescriptions(
      templateShow(match, {iconSets, components}),
      cwd,
    );
  }

  // The command as typed selects the same template again, an integration
  // replacement included.
  const command = [
    `astryx template ${name}`,
    type ? ` --type ${type}` : '',
    packageFilter ? ` --package ${packageFilter}` : '',
  ].join('');
  return templateCopy(match, {
    targetPath,
    cwd,
    overwrite,
    iconSets,
    components,
    command,
    // An integration that replaces this id, even when the Core original is
    // asked for by package.
    replaced: templates.some(
      t => t.replaces === match.dirName && !t.replacementRejected,
    ),
  });
}
