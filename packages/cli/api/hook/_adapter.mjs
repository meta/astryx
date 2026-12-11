// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Shared resolution + IO for the hook command's leaves.
 *
 * Both the list leaf (hook.list) and the single-hook leaves (hook.detail /
 * hook.detail.params) need to (a) locate @astryxdesign/core and (b) resolve a
 * named hook's authored doc. Those two steps live here so each leaf stays a thin
 * projection over a single shared resolver: the leaves shape the `{type, data}`
 * envelope, this adapter does the "find it on disk" work.
 *
 * @input  cwd, hook name
 * @output resolved core dir / loaded HookDoc (or a thrown AstryxError)
 * @position api/hook/_adapter.mjs — shared by ./list, ./detail, ./detail/params
 */

import {coreContentDir} from '../../foundation/fs/paths.mjs';
import {
  findHookDoc,
  getAllHookNames,
  hookNameCandidates,
} from '../../foundation/discovery/hook-discovery.mjs';
import {loadDocs} from '../../foundation/discovery/component-loader.mjs';
import {CORE_PROVIDER_ID} from '../../foundation/identity/providers.mjs';
import {levenshteinDistance} from '../../foundation/text/string-utils.mjs';
import {AstryxError, coreDirOrThrow} from '../error.mjs';
import {ERROR_CODES} from '../../foundation/response/error-codes.mjs';

/** The package that owns Core's components, hooks, and codemods. */
export {CORE_PROVIDER_ID as CORE_PACKAGE} from '../../foundation/identity/providers.mjs';

/**
 * Locate the @astryxdesign/core package directory, or throw the same
 * ERR_CORE_NOT_FOUND envelope the flat command threw. Shared by every hook leaf.
 * @param {string} cwd
 * @returns {string | null} Absolute path to the core package directory; null
 *   in a run whose base is not Core, which has no Core hooks.
 */
export function resolveCoreDir(cwd) {
  return coreDirOrThrow(coreContentDir, cwd);
}

/**
 * Resolve a single hook's authored doc by name, or throw ERR_UNKNOWN_HOOK with
 * fuzzy (levenshtein) suggestions. When the name matches a component,
 * template or docs topic exactly, folded or by its last segment, the
 * suggestions also hold the command that reads it: right after the
 * suggestions that match the name at its tier or a better one
 * (foundation/suggest/other-command.mjs withOtherCommand), the list keeping
 * its length. Shared by the detail and detail.params leaves, which both start
 * from a resolved hook doc.
 * @param {string | null} coreDir
 * @param {string} name
 * @param {{zh?: boolean, lang?: string|null, cwd?: string}} [opts]
 * @returns {Promise<import('./hook.type.mjs').HookDoc>}
 */
export async function resolveHookDoc(coreDir, name, opts = {}) {
  return (await resolveHook(coreDir, name, opts)).docs;
}

/**
 * {@link resolveHookDoc}, with the package that owns the hook: Core's hook
 * first, then a hook doc an installed integration documents under `name`.
 * @param {string | null} coreDir
 * @param {string} name
 * @param {{zh?: boolean, lang?: string|null, cwd?: string}} [opts]
 * @returns {Promise<{docs: import('./hook.type.mjs').HookDoc, package: string}>}
 */
export async function resolveHook(
  coreDir,
  name,
  {zh = false, lang = null, cwd = process.cwd()} = {},
) {
  // Core's exact or case-folded match, then an integration's, and only then
  // Core's near name, so a near name never hides an integration's hook.
  const exact = findHookDoc(coreDir, name, {fuzzy: false});
  const integrationHook = exact
    ? null
    : await findIntegrationHook(name, {zh, lang, cwd});
  if (integrationHook) return integrationHook;
  const docPath = exact ?? findHookDoc(coreDir, name);

  if (!docPath) {
    // Fuzzy search for suggestions
    const allNames = getAllHookNames(coreDir);
    const needle = name.toLowerCase();
    const suggestions = allNames
      .map(hookName => ({
        name: hookName,
        distance: levenshteinDistance(needle, hookName.toLowerCase()),
      }))
      .filter(m => m.distance <= 5)
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 5)
      .map(m => ({
        name: m.name,
        reason: `similar name (distance ${m.distance})`,
      }));

    throw new AstryxError(
      `No hook named "${name}"`,
      await withOtherCommandHint(name, suggestions, {coreDir, cwd}),
      ERROR_CODES.ERR_UNKNOWN_HOOK,
    );
  }

  return {
    docs: await loadDocs(docPath, {zh, lang, root: 'hooks'}),
    package: CORE_PROVIDER_ID,
  };
}

/**
 * The hook doc (`type: 'function'`) an installed integration documents under
 * `name`, matched as Core matches its hooks (exact, then with `use`, then
 * folding case), with the integration's package, or null. A doc that fails to
 * load is skipped, so a broken integration does not fail the read.
 * @param {string} name
 * @param {{zh: boolean, lang: string|null, cwd: string}} opts
 * @returns {Promise<{docs: import('./hook.type.mjs').HookDoc, package: string} | null>}
 */
async function findIntegrationHook(name, {zh, lang, cwd}) {
  let integrations;
  let discovery;
  try {
    const {mayHaveIntegrations} =
      await import('../../foundation/integrations/may-have-integrations.mjs');
    // Where no integration can load, the project's modules are not imported.
    if (!mayHaveIntegrations(cwd)) return null;
    const [{Project}, componentDiscovery] = await Promise.all([
      import('../../foundation/config/project.mjs'),
      import('../../foundation/discovery/component-discovery.mjs'),
    ]);
    discovery = componentDiscovery;
    integrations = (Project.lastLoaded(cwd) ?? (await Project.load(cwd)))
      .loadedIntegrations;
  } catch {
    return null;
  }
  const {candidates, withUse} = hookNameCandidates(name);
  const wanted = new Set([name.toLowerCase(), withUse.toLowerCase()]);
  for (const integration of integrations) {
    /** @type {string[]} */
    const docPaths = [];
    for (const candidate of candidates) {
      const found = discovery.findIntegrationComponentDoc(
        integration,
        candidate,
      );
      if (found) docPaths.push(found);
    }
    discovery.forEachIntegrationDoc(integration.components, (docPath, stem) => {
      if (wanted.has(stem.toLowerCase())) docPaths.push(docPath);
    });
    for (const docPath of new Set(docPaths)) {
      let docs;
      try {
        docs = await loadDocs(docPath, {zh, lang, root: 'hooks'});
      } catch {
        continue;
      }
      if (
        docs?.type === 'function' &&
        typeof docs.name === 'string' &&
        wanted.has(docs.name.toLowerCase())
      ) {
        return {docs, package: integration.name};
      }
    }
  }
  return null;
}

/**
 * The unknown-hook suggestions with the command that reads a component,
 * template or docs topic matching that name (exact, folded or last segment)
 * in them, the list keeping its length, in the place
 * foundation/suggest/other-command.mjs gives it. The suggestions stay as they
 * are when no such entry exists or the check fails. The hint's modules load
 * only on this path.
 * @param {string} name
 * @param {import('../../foundation/response/base').Suggestion[]} suggestions
 * @param {{coreDir: string | null, cwd: string}} context
 * @returns {Promise<import('../../foundation/response/base').Suggestion[] | undefined>}
 */
async function withOtherCommandHint(name, suggestions, {coreDir, cwd}) {
  try {
    const [{findOtherCommand, withOtherCommand}, {docsRoutesLazily}] =
      await Promise.all([
        import('../../foundation/suggest/other-command.mjs'),
        import('../docs/_entry-names-lazily.mjs'),
      ]);
    const hint = await findOtherCommand(name, {
      from: 'hook',
      cwd,
      coreDir,
      docsRoutes: docsRoutesLazily,
    });
    return withOtherCommand(suggestions, hint, name, {from: 'hook'});
  } catch {
    return suggestions;
  }
}
