// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The lookup commands' shared hint: when `astryx component`, `hook`,
 * `template` or `docs` finds no entry for a name, and the name matches an
 * entry another of those commands reads, the not-found error suggests that
 * command (`astryx hook useHotkeys`). A name matches at one of seven tiers,
 * best first: exact (the whole name, any case), folded (without spaces and
 * hyphens, a hook with or without `use`), last segment (of a path name, exact
 * or folded; for a docs miss, also a Core component or hook that the typed
 * name's last path segment names, as typed or with its words singular), near
 * hook (a `use…` name a slip or two from a hook's name, or one whose every
 * word the hook's name carries), hook keyword (two or more words that are a
 * keyword one hook's doc declares), hook stem (a run of the typed words that
 * is a hook's name without its first word, the verb: `TopLayer` names
 * `useLayer`), and word cover (every word of the name); word cover gives no
 * hint. The near hook tier gives one when a component or
 * template lookup misses and no better tier matches; the hook keyword tier
 * only for a component lookup, the one lookup that knows its suggestions'
 * declared keywords; and the hook stem tier only for a component lookup too,
 * since a template's or doc's name is a page or topic, not a thing a hook
 * acts on. A better tier wins; inside a tier,
 * commands win in {@link LOOKUP_COMMANDS} order, and docs routes with the
 * fewest segments first, then in tree order. The hint goes right after the
 * command's own suggestions that match at its tier or a better one (an own suggestion that
 * declares the name as a keyword or synonym matches at the folded tier), and the list never
 * grows: the last suggestion drops, and a hint that would come last is left
 * out.
 *
 * @input  the name the lookup did not find, the command that looked, and the
 *   project's Core folder, integrations, templates and docs routes
 * @output one `{name, reason}` suggestion or null, and the suggestion list
 *   with that hint in it
 * @position foundation/suggest: called by the not-found path of the
 *   component, hook, template and docs adapters
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  coreFilesNaming,
  foldEntryName,
  integrationsDocsSpelling,
  integrationsFilesNaming,
} from '../discovery/entry-name-files.mjs';
import {BUILTIN_DOCS_DIR, rootNamespaceName} from '../discovery/name-roots.mjs';
import {
  hasNameLine,
  keptTreeSummary,
  keptTreeSummaryAsync,
} from '../fs/kept-tree.mjs';
import {listDirEntries, pathExists} from '../fs/listing-cache.mjs';
import {findCoreDir} from '../fs/paths.mjs';
import {mayHaveIntegrations} from '../integrations/may-have-integrations.mjs';
import {compareText} from '../text/compare-text.mjs';
import {
  closeNameScore,
  containsRun,
  nameWords,
  synonymMatches,
} from '../text/suggest-order.mjs';
import {
  hintNameIndex,
  nameIndexKept,
  templateFilesNaming,
} from './name-index.mjs';

/** The code that makes the kept integration component names. */
const NAMES_CODE = [
  fileURLToPath(import.meta.url),
  fileURLToPath(
    new URL('../discovery/component-discovery.mjs', import.meta.url),
  ),
  fileURLToPath(new URL('../discovery/module-exports.mjs', import.meta.url)),
  fileURLToPath(new URL('../discovery/entry-name-files.mjs', import.meta.url)),
];

/**
 * @typedef {'component' | 'hook' | 'template' | 'docs'} LookupCommand
 * @typedef {{components?: string[], hooks?: string[], templates?: string[], docs?: string[]}} LookupNames
 * @typedef {import('../response/base').Suggestion} Suggestion
 * @typedef {{name: string, reason: string}} Hint
 * @typedef {{hint: Hint, tier: number, stem?: string}} Found a hint and the
 *   tier its entry matches the typed name at; for the hook stem tier, also
 *   the folded stem the typed words carry
 */

/** The lookup commands, in the order the hint prefers them. */
export const LOOKUP_COMMANDS = /** @type {const} */ ([
  'component',
  'hook',
  'template',
  'docs',
]);

/** The field of {@link LookupNames} that holds each command's entries. */
const LISTED = /** @type {const} */ ({
  component: 'components',
  hook: 'hooks',
  template: 'templates',
  docs: 'docs',
});

/** What an entry of each command is, as the hint's reason names it. */
const ENTRY_KIND = {
  component: 'a component',
  hook: 'a hook',
  template: 'a template',
  docs: 'a docs topic',
};

/**
 * How closely a name matches what a reader typed, best first. A name is an
 * entry's full id: a component, hook or template id, or a docs route.
 */
export const MATCH_TIER = /** @type {const} */ ({
  /** The whole name, in any case. */
  exact: 0,
  /** The whole name without spaces and hyphens, and a hook without `use`. */
  folded: 1,
  /**
   * Only the last segment of a path name, as exact or folded; or, for a docs
   * miss, a name the typed last path segment folds to, as typed or with its
   * words singular ({@link tailForms}).
   */
  segment: 2,
  /**
   * A hook a `use…` name nearly spells: one or two slips, or every typed
   * word (suggest-order.mjs closeNameScore).
   */
  near: 3,
  /**
   * A hook whose doc declares a keyword with exactly the typed words, two or
   * more.
   */
  keyword: 4,
  /**
   * A hook whose name without its first word (the verb) is a run of the
   * typed words, and the longest such run.
   */
  stem: 5,
  /** A name that carries every typed word. */
  words: 6,
  /** None of the above. */
  none: 7,
});

/** The lookups whose misses can get a near hook hint. */
const NEAR_HOOK_FROM = new Set(['component', 'template']);

/** A name shaped like a hook's: `use` and then a capital or a digit. */
const HOOK_SHAPED = /^use[A-Z0-9]/;

/**
 * The tier at which `name`, an entry of `command`, matches `typed`, by the
 * name alone ({@link MATCH_TIER}): exact, folded or segment.
 * @param {LookupCommand} command
 * @param {string} name
 * @param {string} typed
 * @param {string[]} [tail] the folded names the typed last segment may mean
 * @returns {number}
 */
function nameTier(command, name, typed, tail = []) {
  const lower = typed.toLowerCase();
  const wanted = foldEntryName(typed);
  /** @param {string} spelling */
  const folds = spelling => {
    const folded = foldEntryName(spelling);
    return (
      folded === wanted || (command === 'hook' && folded === `use${wanted}`)
    );
  };
  if (name.toLowerCase() === lower) return MATCH_TIER.exact;
  if (folds(name)) return MATCH_TIER.folded;
  const at = name.lastIndexOf('/');
  if (at !== -1) {
    const last = name.slice(at + 1);
    if (last.toLowerCase() === lower || folds(last)) return MATCH_TIER.segment;
  }
  if (
    (command === 'component' || command === 'hook') &&
    tail.includes(foldEntryName(name))
  ) {
    return MATCH_TIER.segment;
  }
  return MATCH_TIER.none;
}

/**
 * Whether `match`, an entry of `command`, beats `best`: a better tier, or,
 * for docs routes in one tier, fewer path segments.
 * @param {LookupCommand} command
 * @param {{name: string, tier: number}} match
 * @param {{name: string, tier: number} | null} best
 * @returns {boolean}
 */
function beats(command, match, best) {
  if (!best) return match.tier < MATCH_TIER.words;
  if (match.tier !== best.tier) return match.tier < best.tier;
  return (
    command === 'docs' &&
    match.name.split('/').length < best.name.split('/').length
  );
}

/**
 * The entry of `command` that `typed` names at the best tier, or null when
 * none matches by name. Inside a tier, the docs route with the fewest
 * segments wins, since it is closest to the root of the docs tree; then the
 * first entry in catalog order.
 * @param {LookupCommand} command
 * @param {string[] | undefined} names
 * @param {string} typed
 * @param {string[]} [tail]
 * @returns {{name: string, tier: number} | null}
 */
function bestMatch(command, names, typed, tail = []) {
  /** @type {{name: string, tier: number} | null} */
  let best = null;
  for (const name of names ?? []) {
    const match = {name, tier: nameTier(command, name, typed, tail)};
    if (beats(command, match, best)) best = match;
    if (match.tier === MATCH_TIER.exact) break;
  }
  return best;
}

/**
 * The folded names a typed name's last path segment may mean: as typed, with
 * its words singular, and with a final `s` or `es` dropped
 * (`components/Tabs` may mean Tab, `widgets/Switches` Switch).
 * @param {string} typed
 * @returns {string[]}
 */
export function tailForms(typed) {
  const last = typed.slice(typed.lastIndexOf('/') + 1);
  const folded = foldEntryName(last);
  const forms = [folded, nameWords(folded).join(''), nameWords(last).join('')];
  if (folded.endsWith('s') && !folded.endsWith('ss')) {
    forms.push(folded.slice(0, -1));
  }
  if (folded.endsWith('es')) forms.push(folded.slice(0, -2));
  return [...new Set(forms)].filter(Boolean);
}

/**
 * The hint that names `name`, an entry of `command`, for `from`, at `tier`.
 * Without `from` (a word that is no command), the reason names the entry's
 * kind alone.
 * @param {LookupCommand} command
 * @param {string} name
 * @param {LookupCommand | undefined} from
 * @param {number} tier
 * @returns {Found}
 */
export function hintFor(command, name, from, tier) {
  return {
    hint: {
      name: `astryx ${command} ${name}`,
      reason: from
        ? `${ENTRY_KIND[command]}, not ${ENTRY_KIND[from]}`
        : ENTRY_KIND[command],
    },
    tier,
  };
}

/**
 * The command, other than `from`, that reads the entry `typed` names among
 * `entries`, with the tier it matches at, or null. The entry must match by
 * name: exact, folded, or by the last segment of a path id
 * ({@link MATCH_TIER}). A better tier wins. Inside a tier, a component wins
 * over a hook, a hook over a template, and a template over a docs topic;
 * among docs routes, the one with the fewest segments wins.
 * @param {string} typed
 * @param {LookupNames} entries
 * @param {LookupCommand} from the command that did not find `typed`
 * @returns {Found | null}
 */
export function otherCommand(typed, entries, from) {
  if (foldEntryName(typed) === '') return null;
  /** @type {Found | null} */
  let best = null;
  for (const command of LOOKUP_COMMANDS) {
    if (command === from) continue;
    const match = bestMatch(command, entries[LISTED[command]], typed);
    if (match && match.tier < (best?.tier ?? MATCH_TIER.words)) {
      best = hintFor(command, match.name, from, match.tier);
    }
  }
  return best;
}

/**
 * The suggestion list with the hint in it. The hint goes right after the
 * last suggestion that matches `typed` at the hint's tier or a better one
 * ({@link MATCH_TIER}), so it goes first when no suggestion does. The list
 * never grows: the last suggestion drops, and a hint that would come last is
 * left out. The hint is the only suggestion when `alone` holds or when the
 * list is empty, since then no suggestion shares a word with the name. A
 * suggestion also matches at the folded tier when one of its `keywordsOf`
 * folds to the typed name ({@link foldEntryName}): a name the suggestion
 * declares is as good as its own name without spaces and hyphens. For a
 * near hook or hook keyword hint, a suggestion also matches as well when one
 * of its names is a near name or carries every typed word, and, for a hook
 * keyword hint, when one of its `keywordsOf` has exactly the typed words.
 * For a hook stem hint, a suggestion matches as well when its folded name
 * carries the folded stem. The first `pinned` suggestions always stay ahead
 * of the hint.
 * @template {Suggestion} T
 * @param {T[] | undefined} suggestions
 * @param {Found | null} found
 * @param {string} typed the name the lookup did not find
 * @param {{
 *   from: LookupCommand,
 *   alone?: boolean,
 *   namesOf?: (suggestion: T) => Array<string | undefined>,
 *   keywordsOf?: (suggestion: T) => string[],
 *   pinned?: number,
 * }} options `namesOf` gives the names the command matched a suggestion by;
 *   by default its name. `keywordsOf` gives the keywords the suggestion's doc
 *   declares and the synonyms its search card lists; by default none
 * @returns {Array<T | Hint> | undefined}
 */
export function withOtherCommand(
  suggestions,
  found,
  typed,
  {
    from,
    alone = false,
    namesOf = suggestion => [suggestion.name],
    keywordsOf = () => [],
    pinned = 0,
  },
) {
  if (!found) return suggestions;
  if (alone || !suggestions || suggestions.length === 0) return [found.hint];
  const byHook =
    found.tier >= MATCH_TIER.near && found.tier <= MATCH_TIER.keyword;
  const stem = found.tier === MATCH_TIER.stem ? (found.stem ?? '') : null;
  const wanted = foldEntryName(typed);
  /** @param {T} suggestion */
  const declares = suggestion =>
    found.tier >= MATCH_TIER.folded &&
    keywordsOf(suggestion).some(keyword => foldEntryName(keyword) === wanted);
  /** @param {T} suggestion */
  const matchesAsWell = suggestion =>
    declares(suggestion) ||
    (stem !== null &&
      namesOf(suggestion).some(
        name => name && foldEntryName(name).includes(stem),
      )) ||
    namesOf(suggestion).some(
      name =>
        name &&
        (nameTier(from, name, typed) <= found.tier ||
          (byHook && closeNameScore(typed, name) > 0)),
    ) ||
    (found.tier === MATCH_TIER.keyword &&
      synonymMatches(typed, {own: {synonyms: keywordsOf(suggestion)}}).size >
        0);
  let at = Math.min(pinned, suggestions.length);
  suggestions.forEach((suggestion, index) => {
    if (matchesAsWell(suggestion)) at = Math.max(at, index + 1);
  });
  return [
    ...suggestions.slice(0, at),
    found.hint,
    ...suggestions.slice(at),
  ].slice(0, suggestions.length);
}

/**
 * {@link otherCommand} over the names the project's catalogs hold. The
 * project's name index (./name-index.mjs), made from file names and doc
 * text, says first which catalogs can hold the name; a catalog is asked only
 * then, only for the names that fold to it, and only until a catalog before
 * it has an exact match. So a name no file carries reads no doc and loads no
 * discovery, except the hook discovery that the near hook, hook keyword and
 * hook stem tiers read when a component or template lookup misses. The docs catalog is every route of the docs tree, from
 * `docsRoutes`, which the docs lookup owns; the index keeps them where it is
 * kept, and they are worked out only when the name's last segment can end a
 * route. A check that fails gives no hint.
 * @param {unknown} typed
 * @param {{
 *   from?: LookupCommand,
 *   cwd?: string,
 *   coreDir?: string | null,
 *   integrations?: import('../integrations/integrations.mjs').LoadedIntegration[],
 *   docsRoutes?: import('./name-index.mjs').DocsRoutes,
 *   tail?: string[],
 * }} context `from` is the lookup command that did not find the name; without
 *   it, every lookup command is asked. `coreDir` and `integrations` are the
 *   ones the lookup found, if any. `docsRoutes` works out every route
 *   `astryx docs` reads in the project with these integrations; without it,
 *   no docs route is a hint. `tail` holds the folded names a component or
 *   hook may have for the typed last path segment to name it ({@link tailForms})
 * @returns {Promise<Found | null>}
 */
export async function findOtherCommand(
  typed,
  {
    from,
    cwd = process.cwd(),
    coreDir: knownCoreDir,
    integrations: known,
    docsRoutes,
    tail = [],
  },
) {
  if (typeof typed !== 'string') return null;
  const wanted = foldEntryName(typed);
  if (wanted === '') return null;
  // A name with a `/` can be only an integration template's full id or a
  // docs route, or, through `tail`, name a component or hook by its last part.
  const isPath = typed.includes('/');
  /** @type {import('../integrations/integrations.mjs').LoadedIntegration[] | undefined} */
  let loaded = known;
  const integrationsOnce = async () =>
    (loaded ??= await projectIntegrations(cwd));
  /** @param {string} name */
  const isWantedWhole = name => foldEntryName(name) === wanted;
  /** @param {string} name */
  const isWanted = name =>
    isWantedWhole(name) || tail.includes(foldEntryName(name));
  /** @param {string} name */
  const isWantedHook = name =>
    isWanted(name) || foldEntryName(name) === `use${wanted}`;

  /** @type {string | null} */
  let coreDir = null;
  /** @type {import('./name-index.mjs').NameIndex | undefined} */
  let index;
  const indexOnce = async () =>
    (index ??= await hintNameIndex(cwd, coreDir, await integrationsOnce()));
  /** @type {ReturnType<typeof coreFilesNaming> | {component: boolean, hook: boolean, componentTops?: undefined, hookTops?: undefined}} */
  let inCore = {component: false, hook: false};
  try {
    coreDir = knownCoreDir ?? findCoreDir(cwd);
    if (coreDir && (!isPath || tail.length > 0)) {
      const core = /** @type {string | string[]} */ ((await indexOnce()).core);
      const named = [wanted, ...tail].map(name => coreFilesNaming(core, name));
      inCore = {
        component: named.some(one => one.component),
        hook: named.some(one => one.hook),
        componentTops: new Set(named.flatMap(one => [...one.componentTops])),
        hookTops: new Set(named.flatMap(one => [...one.hookTops])),
      };
    }
  } catch {
    inCore = {component: true, hook: true};
  }

  /** @type {Array<[LookupCommand, () => Promise<LookupNames>]>} */
  const catalogs = [
    [
      'component',
      async () => ({
        components:
          coreDir && inCore.component
            ? coreComponentNames(
                await componentDiscovery(),
                coreDir,
                isWanted,
                inCore.componentTops,
              )
            : [],
      }),
    ],
    [
      'component',
      async () => ({
        // `tail` reaches Core components only.
        components: isPath
          ? []
          : await integrationComponentNames(
              await integrationsOnce(),
              (await indexOnce()).components,
              wanted,
              isWantedWhole,
            ),
      }),
    ],
    [
      'hook',
      async () => ({
        hooks:
          coreDir && inCore.hook
            ? (await import('../discovery/hook-discovery.mjs')).getAllHookNames(
                coreDir,
                isWantedHook,
                inCore.hookTops,
              )
            : [],
      }),
    ],
    [
      'template',
      async () => ({
        templates: await templateNames(
          await integrationsOnce(),
          (await indexOnce()).templates,
          wanted,
        ),
      }),
    ],
    [
      'docs',
      async () => {
        const docsDirs = (await integrationsOnce()).map(
          integration => integration?.docs,
        );
        const names = await indexOnce();
        if (!isPath) {
          const roots = await rootDocNames(docsDirs, names, wanted, isWanted);
          if (roots.length > 0) return {docs: roots};
        }
        const segment = foldEntryName(typed.slice(typed.lastIndexOf('/') + 1));
        if (!docsRoutes || !docNamed(docsDirs, names, segment)) {
          return {docs: []};
        }
        // The routes are kept with the index once a miss asks for them, so
        // an index read back with them already answers; where no index is
        // kept, they are worked out now.
        const routed =
          names.routes == null && nameIndexKept()
            ? await hintNameIndex(
                cwd,
                coreDir,
                await integrationsOnce(),
                docsRoutes,
              )
            : names;
        return {
          docs:
            routed.routes ?? (await docsRoutes(cwd, await integrationsOnce())),
        };
      },
    ],
  ];
  /** @type {Found | null} */
  let best = null;
  for (const [command, load] of catalogs) {
    if (
      command === from ||
      (isPath &&
        tail.length === 0 &&
        command !== 'template' &&
        command !== 'docs')
    ) {
      continue;
    }
    let entries;
    try {
      entries = await load();
    } catch {
      continue;
    }
    const match = bestMatch(command, entries[LISTED[command]], typed, tail);
    if (match && match.tier < (best?.tier ?? MATCH_TIER.words)) {
      best = hintFor(command, match.name, from, match.tier);
      if (match.tier === MATCH_TIER.exact) break;
    }
  }
  if (!best && coreDir && !isPath && from != null && NEAR_HOOK_FROM.has(from)) {
    try {
      const found = hookByMeaning(typed, await coreHookKeywords(coreDir), {
        keywords: from === 'component',
        stems: from === 'component',
      });
      if (found) {
        best = hintFor('hook', found.name, from, found.tier);
        if (found.stem) best.stem = found.stem;
      }
    } catch {
      // A check that fails gives no hint.
    }
  }
  return best;
}

/** The code that makes the kept hook keywords. */
const HOOK_KEYWORDS_CODE = [
  fileURLToPath(import.meta.url),
  fileURLToPath(new URL('../discovery/hook-discovery.mjs', import.meta.url)),
];

/**
 * Each Core hook with the keywords its doc declares, as
 * hook-discovery.mjs discoverHookKeywords reads them: a summary kept while
 * every folder of Core's `src` the hook lookup can list, every doc it read
 * and every path it probed are unchanged, so a warm miss reads no hook doc.
 * @param {string} coreDir
 * @returns {Promise<Array<{name: string, keywords: string[]}>>}
 */
export async function coreHookKeywords(coreDir) {
  const {HOOK_SKIP_DIRS, discoverHookKeywords} =
    await import('../discovery/hook-discovery.mjs');
  return keptTreeSummaryAsync(
    {
      kind: 'core-hook-keywords',
      roots: [path.join(coreDir, 'src')],
      code: HOOK_KEYWORDS_CODE,
      skip: name => HOOK_SKIP_DIRS.has(name),
      recorded: true,
      // A stored value that is not such a list is read again.
      accept: value =>
        Array.isArray(value) &&
        value.every(
          hook =>
            hook !== null &&
            typeof hook === 'object' &&
            typeof hook.name === 'string' &&
            Array.isArray(hook.keywords) &&
            hook.keywords.every(
              (/** @type {unknown} */ keyword) => typeof keyword === 'string',
            ),
        ),
    },
    async () => discoverHookKeywords(coreDir),
  );
}

/**
 * The hook a name that is no entry most likely means, with its tier, or
 * null. A `use…` name means the one hook it nearly spells: the closest near
 * name, or the closest name with every typed word (suggest-order.mjs
 * closeNameScore). With `keywords`, any other name of two or more words
 * means the one hook whose doc declares a keyword with exactly those words
 * (suggest-order.mjs synonymMatches); one word names a topic many hooks
 * share, not a hook. A tie, or a keyword more than one hook declares, means
 * no hook. With `stems`, a name that means no hook so far means the hook
 * whose name without its first word, the verb, is the longest run of the
 * typed words ({@link hookByStem}).
 * @param {string} typed
 * @param {Array<{name: string, keywords: string[]}>} hooks
 * @param {{keywords?: boolean, stems?: boolean}} [options]
 * @returns {{name: string, tier: number, stem?: string} | null}
 */
export function hookByMeaning(
  typed,
  hooks,
  {keywords = true, stems = false} = {},
) {
  const found = hookBySpelling(typed, hooks, keywords);
  return found ?? (stems ? hookByStem(typed, hooks) : null);
}

/**
 * The hook a `use…` name nearly spells, or the one whose keyword has the
 * typed words ({@link hookByMeaning}), or null.
 * @param {string} typed
 * @param {Array<{name: string, keywords: string[]}>} hooks
 * @param {boolean} keywords
 * @returns {{name: string, tier: number} | null}
 */
function hookBySpelling(typed, hooks, keywords) {
  if (HOOK_SHAPED.test(typed)) {
    let best = 0;
    /** @type {string | null} */
    let name = null;
    for (const hook of hooks) {
      const score = closeNameScore(typed, hook.name);
      if (score > best) {
        best = score;
        name = hook.name;
      } else if (score === best) {
        name = null;
      }
    }
    return name ? {name, tier: MATCH_TIER.near} : null;
  }
  if (!keywords || nameWords(typed).length < 2) return null;
  const declared = synonymMatches(
    typed,
    Object.fromEntries(
      hooks.map(hook => [hook.name, {synonyms: hook.keywords}]),
    ),
  );
  return declared.size === 1
    ? {name: [...declared][0], tier: MATCH_TIER.keyword}
    : null;
}

/**
 * The hook whose stem is the longest run of the typed words, with its tier
 * and folded stem, or null. A hook's name is a verb and what it acts on
 * (`useLayer`, `createReorderable`), so its stem is its words without the
 * first. A tie in length means no hook.
 * @param {string} typed
 * @param {Array<{name: string}>} hooks
 * @returns {{name: string, tier: number, stem: string} | null}
 */
export function hookByStem(typed, hooks) {
  const words = nameWords(typed);
  let best = 0;
  /** @type {{name: string, tier: number, stem: string} | null} */
  let found = null;
  for (const hook of hooks) {
    const stem = nameWords(hook.name).slice(1);
    if (stem.length === 0 || stem.length < best || !containsRun(words, stem)) {
      continue;
    }
    if (stem.length === best) {
      found = null;
      continue;
    }
    best = stem.length;
    found = {
      name: hook.name,
      tier: MATCH_TIER.stem,
      stem: foldEntryName(hook.name).slice(nameWords(hook.name)[0].length),
    };
  }
  return found;
}

/**
 * The root routes of the docs tree whose names `isWanted` accepts, from file
 * names and doc text: the CLI's flat topics and root namespaces, the levels
 * that hold the flat topics, and each integration's topics and root
 * namespaces. Only a CLI tree file whose name `isWanted` accepts, and only an
 * integration doc whose text spells the name, is read. A doc the run's base
 * leaves out is no hint.
 * @param {Array<string | undefined>} docsDirs the integrations' docs folders
 * @param {import('./name-index.mjs').NameIndex} index
 * @param {string} wanted the folded name
 * @param {(name: string) => boolean} isWanted
 * @returns {Promise<string[]>}
 */
async function rootDocNames(docsDirs, index, wanted, isWanted) {
  const {coreOnlyDocNames} = await import('../bases/core-docs.mjs');
  const leftOut = await coreOnlyDocNames();
  /** @param {string} name */
  const served = name => isWanted(name) && !leftOut.has(name);
  // A level exists while a topic sits in it; an integration's topic keeps
  // its level on any base.
  const filled = new Set(
    index.docs
      .flat()
      .flatMap(({declared}) => (declared?.level ? [declared.level] : [])),
  );
  const builtin = [
    ...index.topics.filter(served),
    ...index.treeStems.filter(isWanted).flatMap(stem => {
      const name = rootNamespaceName(
        fs.readFileSync(
          path.join(BUILTIN_DOCS_DIR, 'tree', `${stem}.doc.mjs`),
          'utf8',
        ),
      );
      return name && served(name) ? [name] : [];
    }),
    ...index.levels.filter(
      level => served(level) || (isWanted(level) && filled.has(level)),
    ),
  ];
  if (builtin.length > 0) return builtin;
  // A topic or root namespace: a doc without `placement`.
  return declaredNames(
    docsDirs,
    index,
    wanted,
    declared => !declared.placed && isWanted(declared.name),
  );
}

/**
 * Whether a node of the docs tree can have `segment` as its last route
 * segment, read from file names and doc text: a level the tree generates, a
 * doc the CLI ships, or an integration doc whose name is that segment. Every
 * node's segment is its doc's name as a route segment, so when none can, no
 * route ends in it and the tree is not built.
 * @param {Array<string | undefined>} docsDirs the integrations' docs folders
 * @param {import('./name-index.mjs').NameIndex} index
 * @param {string} segment a folded route segment
 * @returns {boolean}
 */
function docNamed(docsDirs, index, segment) {
  if (
    hasNameLine(index.segments, segment) ||
    hasNameLine(index.selfDocs, segment)
  ) {
    return true;
  }
  return (
    declaredNames(
      docsDirs,
      index,
      segment,
      declared => declared.segment === segment,
    ).length > 0
  );
}

/**
 * The names the integration docs whose text spells `wanted` declare, among
 * the declarations `keep` accepts, in the order the docs folders are walked.
 * The name each doc declares is the index's, so only a doc whose declaration
 * `keep` accepts is read, to check its text spells the name.
 * @param {Array<string | undefined>} docsDirs the integrations' docs folders
 * @param {import('./name-index.mjs').NameIndex} index
 * @param {string} wanted a folded name
 * @param {(declared: NonNullable<import('./name-index.mjs').DocEntry['declared']>) => boolean} keep
 * @returns {string[]}
 */
function declaredNames(docsDirs, index, wanted, keep) {
  /** @type {Map<string, string>} */
  const names = new Map();
  const files = integrationsDocsSpelling(
    docsDirs,
    index.docs,
    wanted,
    ({declared}, file) => {
      if (!declared || !keep(declared)) return false;
      names.set(file, declared.name);
      return true;
    },
  );
  return files.map(file => /** @type {string} */ (names.get(file)));
}

/**
 * Component discovery, loaded only when a file name or doc text can carry
 * the name.
 * @returns {Promise<typeof import('../discovery/component-discovery.mjs')>}
 */
function componentDiscovery() {
  return import('../discovery/component-discovery.mjs');
}

/** Folders under Core's `src` that never hold component docs. */
const NON_COMPONENT_DOC_DIRS = new Set([
  '__tests__',
  '__fixtures__',
  'fixtures',
  'node_modules',
]);

/**
 * A stem `astryx component` opens under that same name: a PascalCase name
 * without the `XDS` prefix the lookup strips. Hook and factory docs
 * (`useToast`, `createReorderable`) start lower case and stay with `astryx
 * hook`.
 */
const COMPONENT_DOC_STEM_RE = /^(?!XDS)[A-Z]/;

/**
 * The Core components `keep` accepts that the component lookup opens: each
 * one discovery lists, and each doc-only component under `tops` (a family
 * doc or a per-component doc without a same-stem `.tsx` source) whose own
 * file `findComponentReadme` resolves back to.
 * @param {typeof import('../discovery/component-discovery.mjs')} discovery
 * @param {string} coreDir
 * @param {(name: string) => boolean} keep
 * @param {Set<string> | undefined} tops
 * @returns {string[]}
 */
function coreComponentNames(discovery, coreDir, keep, tops) {
  const names = discovery.discoverComponentNamesWhere(coreDir, keep, tops);
  const seen = new Set(names);
  const srcDir = path.join(coreDir, 'src');
  const folders = (
    tops
      ? [...tops]
      : pathExists(srcDir)
        ? listDirEntries(srcDir)
            .filter(entry => entry.isDirectory())
            .map(entry => entry.name)
        : []
  ).sort(compareText);
  /** @type {string[]} */
  const opened = [];
  /** @param {string} dir */
  const walk = dir => {
    if (!pathExists(dir)) return;
    /** @type {fs.Dirent[]} */
    let entries;
    try {
      entries = listDirEntries(dir);
    } catch {
      return;
    }
    entries.sort((a, b) => compareText(a.name, b.name));
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!NON_COMPONENT_DOC_DIRS.has(entry.name)) walk(full);
      } else if (entry.name.endsWith('.doc.mjs')) {
        const stem = entry.name.slice(0, -'.doc.mjs'.length);
        if (
          !COMPONENT_DOC_STEM_RE.test(stem) ||
          seen.has(stem) ||
          !keep(stem)
        ) {
          continue;
        }
        if (discovery.findComponentReadme(coreDir, stem) === full) {
          seen.add(stem);
          opened.push(stem);
        }
      }
    }
  };
  for (const top of folders) {
    if (!top || top === 'hooks' || NON_COMPONENT_DOC_DIRS.has(top)) continue;
    walk(path.join(srcDir, top));
  }
  return [...names, ...opened];
}

/**
 * The integrations the project at `cwd` loads: those of the project this run
 * already loaded, else a fresh load. Where none can load, the project's
 * modules are not imported.
 * @param {string} cwd
 * @returns {Promise<import('../integrations/integrations.mjs').LoadedIntegration[]>}
 */
async function projectIntegrations(cwd) {
  if (!mayHaveIntegrations(cwd)) return [];
  const {Project} = await import('../config/project.mjs');
  return (Project.lastLoaded(cwd) ?? (await Project.load(cwd)))
    .loadedIntegrations;
}

/**
 * The names of the components `integration` lists, in discovery's order: a
 * summary kept while the integration's components folder, every file
 * discovery read and every path it probed are unchanged.
 * @param {import('../integrations/integrations.mjs').LoadedIntegration} integration
 * @param {typeof import('../discovery/component-discovery.mjs')} discovery
 * @returns {string[]}
 */
function integrationComponentList(
  integration,
  {discoverIntegrationComponents},
) {
  const componentsDir = integration.components;
  if (!componentsDir) return [];
  return keptTreeSummary(
    {
      kind: 'integration-component-list',
      roots: [componentsDir],
      code: NAMES_CODE,
      skip: name => name === 'node_modules' || name === '__tests__',
      key: [
        integration.name,
        integration.__packageDir ?? null,
        integration.__packageExports === undefined
          ? 'read'
          : JSON.stringify(integration.__packageExports),
      ],
      recorded: true,
    },
    () => discoverIntegrationComponents(integration).map(record => record.name),
  );
}

/**
 * The names `isWanted` accepts among the components the loaded integrations
 * list, in project order: the names `astryx component` reads, which answers
 * a component whose doc is not valid with ERR_INVALID_DOC. Only an
 * integration whose files can carry the name is read.
 * @param {import('../integrations/integrations.mjs').LoadedIntegration[]} integrations
 * @param {import('./name-index.mjs').NameIndex['components']} indexes the
 *   integrations' components folders' indexes
 * @param {string} wanted the folded name
 * @param {(name: string) => boolean} isWanted
 * @returns {Promise<string[]>}
 */
async function integrationComponentNames(
  integrations,
  indexes,
  wanted,
  isWanted,
) {
  const naming = integrationsFilesNaming(
    integrations.map(integration => integration.components),
    indexes,
    wanted,
  );
  /** @type {typeof import('../discovery/component-discovery.mjs') | undefined} */
  let discovery;
  for (const [at, integration] of integrations.entries()) {
    if (!naming[at]) continue;
    discovery ??= await componentDiscovery();
    const found = integrationComponentList(integration, discovery).filter(
      isWanted,
    );
    if (found.length > 0) return found;
  }
  return [];
}

/**
 * The template ids whose full id or last segment folds to `wanted`, among
 * those `astryx template <id>` reads: Core's, then each integration's. File
 * names say which ids can fold to `wanted`; integration discovery then reads
 * only those ids' docs, as it does for the template list, so a doc without
 * its source, or one that does not load, is no hint.
 * @param {import('../integrations/integrations.mjs').LoadedIntegration[]} integrations
 * @param {import('./name-index.mjs').NameIndex['templates']} ids the
 *   template ids' lines
 * @param {string} wanted the folded name
 * @returns {Promise<string[]>}
 */
async function templateNames(integrations, ids, wanted) {
  /** @param {string} name */
  const isWanted = name =>
    foldEntryName(name) === wanted ||
    foldEntryName(name.slice(name.lastIndexOf('/') + 1)) === wanted;
  const {pages, blocks, listed} = templateFilesNaming(ids, wanted);
  if (!pages && !blocks && !listed) return [];
  const {coreTemplateIds, listTemplates} =
    await import('../discovery/template-ids.mjs');
  const core = blocks
    ? coreTemplateIds(isWanted)
    : listTemplates().filter(isWanted);
  if (!listed) return core;
  const {discoverIntegrationTemplatesForOne} =
    await import('../discovery/template-adapter.mjs');
  const found = [...core];
  for (const integration of integrations) {
    const {templates} = await discoverIntegrationTemplatesForOne(
      integration,
      isWanted,
    );
    found.push(...templates.map(template => template.dirName));
  }
  return found;
}
