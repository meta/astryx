// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The helpers and the test project that the experimental-isolation
 *   suites share (spec:AST-017 FR27, spec:AST-084 FR0): the CLI runner, the
 *   golden folder `__golden__/no-icon-set/`, the skeleton and leak checks, and
 *   one project with no icon set, made before and removed after the importing
 *   file's tests.
 *
 * @input The CLI under test (GOLDEN_CLI_BIN and GOLDEN_CLI_ROOT while
 *   regenerating the goldens)
 * @output The helpers, and `project`, set in the importing file's beforeAll
 * @position test-utils — shared by experimental-isolation.test.mjs and
 *   experimental-isolation-icon-sets.test.mjs
 */

import {afterAll, beforeAll} from 'vitest';
import {spawnSync} from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {CLI_ROOT} from '../foundation/fs/paths.mjs';
import {runCli} from './run-cli.mjs';

/**
 * The only docs that may set `searchable: true` (spec:AST-017 FR27, the
 * shareable-page exception): search returns them while they are
 * experimental.
 */
export const SHAREABLE_PAGE_GUIDES = new Set([
  'cli/experimental/share-a-page',
  'cli/experimental/export-pages',
]);

export const REPO_ROOT = path.resolve(CLI_ROOT, '..', '..');
// Goldens come from the CLI without the feature: point these at a checkout of
// main to rewrite them (`GOLDEN_CLI_BIN=<main>/packages/cli/clients/cli/bin/
// astryx.mjs GOLDEN_CLI_ROOT=<main>/packages/cli vitest run
// packages/cli/test/experimental-isolation.test.mjs --update`).
export const CLI_BIN =
  process.env.GOLDEN_CLI_BIN ??
  path.join(CLI_ROOT, 'clients', 'cli', 'bin', 'astryx.mjs');
export const GOLDEN_REPO = process.env.GOLDEN_CLI_ROOT
  ? path.resolve(process.env.GOLDEN_CLI_ROOT, '..', '..')
  : REPO_ROOT;
export const GOLDEN = path.join(CLI_ROOT, 'test', '__golden__', 'no-icon-set');
/** Words an experimental surface's text uses; a stable doc that gains one leaks. */
export const LEAK_WORDS =
  /\bexperimental\b|\bicon[- ]?sets?\b|\bicon[- ]definitions?\b|\bicon[- ]meanings?\b/iu;
/** Writing the goldens from main's CLI, not checking this branch's. */
export const REGENERATING = Boolean(process.env.GOLDEN_CLI_ROOT);
/**
 * The release of the CLI that answers, read from its package.json: each exact
 * mention becomes `<version>`, so a release bump rewrites no golden.
 */
export const CLI_VERSION = JSON.parse(
  fs.readFileSync(
    path.join(process.env.GOLDEN_CLI_ROOT ?? CLI_ROOT, 'package.json'),
    'utf8',
  ),
).version;
/**
 * The version alone, bare or after `v`: no letter, digit, dot, or hyphen
 * around it, so `0.7.40`, `10.7.4`, and a prerelease never match.
 */
export const VERSION_PATTERN = new RegExp(
  `(?<![\\w.-])(v?)${CLI_VERSION.replaceAll('.', '\\.')}(?![\\w-]|\\.\\w)`,
  'gu',
);
/**
 * Every command that prints the integration-issue nudge to stderr (spec:AST-084
 * FR0), with an invocation that reaches it: in text mode, after the command
 * succeeds. Run in this order, in one project (the theme writers build on one
 * another; `upgrade` is a dry run).
 */
export const NUDGE_COMMANDS = [
  {name: 'component', args: ['component', 'Button']},
  {name: 'discover', args: ['discover']},
  {name: 'search', args: ['search', 'close']},
  {name: 'template', args: ['template', 'settings-dialog']},
  {name: 'theme list', args: ['theme', 'list']},
  {name: 'theme eject', args: ['theme', 'eject', 'stone']},
  {name: 'theme add', args: ['theme', 'add', 'stone']},
  {name: 'theme use', args: ['theme', 'use', 'stone']},
  {name: 'theme remove', args: ['theme', 'remove', 'matcha']},
  {name: 'upgrade', args: ['upgrade', '--from', '0.7.0']},
];
/** A call of the nudge or of a wrapper around it. */
export const NUDGE_CALL =
  /(?<!function )\b(?:warnOnIntegrationIssues|warnOnThemeIntegrationIssues|warnIntegrationIssues)\(/gu;
/**
 * Where NUDGE_CALL appears, by file, and how often: the commands above and
 * the two wrappers (theme.mjs and upgrade's adapter each call the nudge once).
 */
export const NUDGE_CALLERS = {
  // component
  'clients/cli/commands/component.mjs': 1,
  // discover
  'clients/cli/commands/discover.mjs': 1,
  // search
  'clients/cli/commands/search.mjs': 1,
  // template
  'clients/cli/commands/template.mjs': 1,
  // the wrapper, then theme list, add, remove, use, eject
  'clients/cli/commands/theme.mjs': 6,
  // upgrade: the wrapper, and its one call
  'api/upgrade/_adapter.mjs': 1,
  'api/upgrade/run/run.mjs': 1,
};
/**
 * Every source file that reads an integration's icon-set root (`.iconSets`)
 * or runs icon-set discovery or checks, and why a project where the icon
 * feature gate is off never sees what it reads (spec:AST-084 FR0, FR17).
 * A new reader fails the test below until it is listed with its gate.
 */
export const ICON_SET_READERS = {
  // The gate itself.
  'foundation/integrations/icon-features.mjs':
    'the icon feature gate: whether a loaded integration names a root; it reads no set',
  // Readers that hold the gate.
  'foundation/config/project.mjs':
    'iconSets() reads no set with the gate off; integration issues strip the root with it off',
  'api/integration/validate-integration.mjs':
    'an installed package is checked only with the gate on; the package being authored always',
  'api/upgrade/run/run.mjs':
    'passes the gate to the nudge, which strips the root with it off',
  'api/discover/_adapter.mjs':
    'reads installed sets only with the gate on, and strips the root before collecting identities',
  // Readers behind a gated reader.
  'api/docs/_entry-names.mjs':
    "whether a loaded integration names a root, so the docs tree may hold more than the CLI's own; it reads the sets only through project.iconSets()",
  'foundation/suggest/name-index.mjs':
    "a loaded integration's root, as part of the key its kept docs routes (api/docs/_entry-names.mjs) are kept under; it reads no set",
  'api/doctor/doctor.mjs': 'project.iconSets()',
  'api/template/_adapter.mjs': 'project.iconSets()',
  'api/search/_adapter.mjs':
    "search's icon section: with the gate on, the set directory names for the ask test, then project.iconSets() only for an icon ask",
  'foundation/doc-compiler/inputs.mjs': 'project.iconSets()',
  'foundation/discovery/icon-set-discovery.mjs':
    'discovery itself: called by the gated readers',
  'foundation/discovery/icon-set-checks.mjs':
    'the checks: called by validate-integration',
  'foundation/discovery/integration-doc-files.mjs':
    'the loaded root validate-integration resolved, so only with its gate',
  'foundation/integrations/contribution-inventory.mjs':
    'the package being authored (verify, pack-check, writers), or the root a gated caller passes',
  'foundation/integrations/validate-contributions.mjs':
    'the root of the integration a gated caller passes',
  'foundation/integrations/integrations.mjs':
    'resolves the root on the loaded integration; every reader of it is listed here',
  'foundation/integrations/manifest-writer.mjs':
    'writes the root of the package being authored',
  // The experimental commands and the authoring output.
  'api/icon/_adapter.mjs': 'astryx experimental icon',
  'api/icon/_authoring.mjs': 'astryx experimental icon new-set and friends',
  'foundation/discovery/icon-set-writer.mjs':
    'astryx experimental icon writers',
  'clients/cli/commands/experimental/icon.mjs': 'astryx experimental icon',
  'clients/cli/commands/integration.mjs':
    'integration verify, for the package being authored',
  'clients/cli/commands/doctor.mjs':
    "prints validate's iconSets, which validate fills only with the gate on",
  'api/discover/discover.mjs':
    "passes the gate to the catalog view, and keeps search's discover line off icon sets without it; it reads a source's catalog, never an installed root",
  'api/discover/_catalog-view.mjs':
    "marks a catalog entry's iconSets experimental; it reads a source's catalog, never an installed root",
  'clients/cli/commands/discover.mjs':
    "prints the Available entries' iconSets, which come from a source's catalog, never an installed root",
};
/** A read of an icon-set root, or a run of icon-set discovery or checks. */
export const ICON_SET_READ =
  /\.iconSets\b|\b(?:discoverIntegrationIconSets|discoverIconSetDirectory|iconSetIssues|iconSetCoverage)\(/u;
/** Where test projects go: inside the checkout whose CLI answers. */
export const PROJECTS_ROOT = REGENERATING ? GOLDEN_REPO : REPO_ROOT;

/** @type {string} */
export let project;

/** The environment the CLI runs in. */
export const CLI_ENV = {
  ...process.env,
  NO_COLOR: '1',
  FORCE_COLOR: '0',
  COLUMNS: '100',
};

/**
 * Run the CLI in the project; machine paths and the CLI's release version
 * become placeholders.
 * @param {string[]} args
 */
export function astryx(args, cwd = project) {
  const result = spawnSync(process.execPath, [CLI_BIN, ...args], {
    cwd,
    encoding: 'utf8',
    env: CLI_ENV,
  });
  // A golden is main's own answer, never one main handed to this checkout.
  if (REGENERATING && /handed over from CLI/u.test(result.stderr)) {
    throw new Error(
      `main's CLI handed \`astryx ${args.join(' ')}\` over to another CLI: ${result.stderr.trim()}`,
    );
  }
  return {
    status: result.status,
    stdout: placeholders(result.stdout, cwd),
    stderr: placeholders(result.stderr, cwd),
  };
}

/**
 * CLI output with machine paths and the CLI's release version as placeholders.
 * @param {string} text
 * @param {string} cwd the folder the CLI ran in
 */
export function placeholders(text, cwd) {
  return text
    .split(cwd)
    .join('<project>')
    .split(REPO_ROOT)
    .join('<repo>')
    .split(GOLDEN_REPO)
    .join('<repo>')
    .replace(VERSION_PATTERN, '$1<version>');
}

/** Doctor checks that read the computer, not the project. */
export const COMPUTER_CHECKS = new Set([
  'newest-release',
  'cli-on-path',
  'computer-integrations',
]);

/**
 * The checks that report only on a computer in a given state: a folder an
 * earlier CLI left in this user's cache. Whether one appears says nothing
 * about the project, so the golden leaves it out.
 */
export const COMPUTER_STATE_CHECKS = new Set(['old-transpile-cache']);

/**
 * A doctor JSON report with the computer's checks reduced to their ids, the
 * checks only some computers report left out, and the summary counting only
 * the project's: those checks answer from this machine's cache and search
 * path, which no golden can hold.
 * @param {string} stdout
 */
export function withoutComputerChecks(stdout) {
  const report = JSON.parse(stdout);
  const summary = {pass: 0, warn: 0, fail: 0, info: 0};
  report.data.checks = report.data.checks.filter(
    (/** @type {any} */ check) => !COMPUTER_STATE_CHECKS.has(check.id),
  );
  report.data.checks = report.data.checks.map((/** @type {any} */ check) => {
    if (COMPUTER_CHECKS.has(check.id)) return {id: check.id};
    summary[/** @type {keyof typeof summary} */ (check.status)] += 1;
    // A message is prose; its counts are what icon sets could change. The
    // Node version is the machine's, not the project's.
    return {
      ...check,
      message: numbersIn(
        check.id === 'node-version'
          ? check.message.replace(/v\d+\.\d+\.\d+/u, 'v<node>')
          : check.message,
      ),
    };
  });
  report.data.summary = summary;
  const shaped = skeleton(report);
  report.data.checks.forEach(
    (/** @type {any} */ check, /** @type {number} */ at) => {
      if (check.message != null) shaped.data.checks[at].message = check.message;
    },
  );
  return asGolden(shaped);
}

/*
 * The goldens hold what icon sets could change, not main's prose: an edit to a
 * stable doc's title, summary, description, or snippet, or to a command's
 * description, rewrites no golden. Each golden keeps identities (ids, routes,
 * names, kinds, packages, commands), structure (which fields, sections,
 * children, and results there are, in order), counts, and the leak fields:
 * every `stability`, and every sentence that names `experimental`, an icon
 * set, or an icon definition.
 */

/** String fields kept as they are: identities, never prose. */
export const IDENTITY_KEYS = new Set([
  'apiVersion',
  'type',
  'package',
  'id',
  'key',
  'route',
  'name',
  'topic',
  'kind',
  'domain',
  'import',
  'command',
  'parent',
  'stability',
  'slot',
  'template',
  'outputDir',
  'fileName',
  'status',
  'code',
  'flag',
  'version',
  'query',
  'cli',
  'core',
  'copy',
  'severity',
  'file',
  'installCommand',
  'lang',
]);
/** Fields whose strings are a list of identities. */
export const IDENTITY_LIST_KEYS = new Set([
  'components',
  'missingPackages',
  'jsonSupported',
  'choices',
  'iconSets',
]);
/** Numbers derived from prose (a match in a title scores higher). */
export const PROSE_NUMBER_KEYS = new Set(['score']);
/** What a prose string becomes. */
export const TEXT = '<text>';

/**
 * A JSON value with its prose replaced by {@link TEXT}: every string outside
 * {@link IDENTITY_KEYS} and {@link IDENTITY_LIST_KEYS}, and every number in
 * {@link PROSE_NUMBER_KEYS}. Keys, arrays, and their order stay.
 * @param {any} value
 * @param {string} [key]
 * @returns {any}
 */
export function skeleton(value, key) {
  if (typeof value === 'string') {
    return key != null && IDENTITY_KEYS.has(key) ? value : TEXT;
  }
  if (typeof value === 'number') {
    return key != null && PROSE_NUMBER_KEYS.has(key) ? TEXT : value;
  }
  if (Array.isArray(value)) {
    return value.map(each =>
      typeof each === 'string' && key != null && IDENTITY_LIST_KEYS.has(key)
        ? each
        : skeleton(each, typeof each === 'string' ? undefined : key),
    );
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([field, each]) => [
        field,
        skeleton(each, field),
      ]),
    );
  }
  return value;
}

/**
 * Every sentence in a value that names an experimental surface, sorted.
 * @param {any} value
 * @returns {string[]}
 */
export function leakMentions(value) {
  /** @type {Set<string>} */
  const found = new Set();
  /** @param {any} each */
  const visit = each => {
    if (typeof each === 'string') {
      for (const sentence of each.split(/(?<=[.!?])\s+/u)) {
        if (LEAK_WORDS.test(sentence)) found.add(sentence.trim());
      }
    } else if (Array.isArray(each)) {
      each.forEach(visit);
    } else if (each && typeof each === 'object') {
      Object.values(each).forEach(visit);
    }
  };
  visit(value);
  return [...found].sort();
}

/** @param {any} value */
export const asGolden = value => `${JSON.stringify(value, null, 2)}\n`;

/**
 * Text output with its prose dropped: a line matching one of `keep` stays;
 * a two-column row (`name   description`) keeps its first column and the
 * column it sets; a line that wraps a row's description is dropped; any
 * other run of lines becomes one {@link TEXT}.
 * @param {string} text
 * @param {RegExp[]} [keep]
 */
export function textShape(text, keep = []) {
  /** @type {string[]} */
  const out = [];
  for (const line of text.split('\n')) {
    if (line.trim() === '') {
      out.push('');
    } else if (keep.some(pattern => pattern.test(line))) {
      out.push(line);
    } else if (/^\s{8,}\S/u.test(line)) {
      continue;
    } else {
      const row = /^(\s*\S(?:.*?\S)?)( {2,})\S/u.exec(line);
      const shaped = row ? `${row[1]}${row[2]}${TEXT}` : TEXT;
      // A paragraph's lines are one prose run, however it wraps.
      if (shaped !== TEXT || out.at(-1) !== TEXT) out.push(shaped);
    }
  }
  return out.join('\n');
}

/**
 * One CLI run for a golden. Outside regeneration it runs in this process, as
 * the docs topics do. So the runs share one read of the catalog, and no run
 * starts a new process.
 * @param {string[]} args
 * @param {string} cwd
 */
export async function cliRun(args, cwd) {
  if (REGENERATING) return astryx(args, cwd);
  const result = await runCli(args, cwd);
  return {
    status: result.status,
    stdout: placeholders(result.stdout, cwd),
    stderr: placeholders(result.stderr, cwd),
  };
}

/**
 * What a search's match count becomes in a golden. The count grows whenever
 * a stable doc gains a query's word, so a golden cannot hold it. Each test
 * checks it instead: against the search's whole match list, and, with an
 * icon set, against the same search with no icon set. The shown results stay
 * in the golden, so a doc that enters a query's first 20 results still
 * changes that query's golden.
 */
export const COUNT = '<count>';

/** A `--limit` above any catalog's size: the whole match list in one read. */
export const ALL_RESULTS = '100000';

/**
 * The arguments of `astryx search <query>`, for JSON or for text.
 * @param {string} query
 * @param {boolean} json
 * @param {string} [limit] the `--limit` value; omit for the default
 */
export function searchArgs(query, json, limit) {
  return [
    'search',
    ...query.split(' '),
    ...(limit ? ['--limit', limit] : []),
    ...(json ? ['--json'] : []),
  ];
}

/**
 * Every search that {@link searchGolden} runs for a query, in its order.
 * @param {string} query
 */
export function searchInvocations(query) {
  return [
    searchArgs(query, true),
    searchArgs(query, false),
    searchArgs(query, true, ALL_RESULTS),
  ];
}

/**
 * The one stable addition FR18 makes: the field reference's `stability`
 * field, named by its value. Main has no such field; nothing else may be
 * added.
 * @param {any[]} results
 */
function withoutStableAddition(results) {
  return results.filter(result => !isStableAddition(result));
}

/**
 * Check that a search result is stable: it is not experimental, an icon, or
 * an icon definition.
 * @param {any} result
 */
function expectStableResult(result) {
  // The shareable-page guides are FR27's named search exception.
  if (SHAREABLE_PAGE_GUIDES.has(result.name)) return;
  expect(result).not.toHaveProperty('stability');
  expect(['icon', 'icon-set', 'icon-definition']).not.toContain(result.domain);
  expect(
    [result.name, result.command, result.route, result.parent].join(' '),
  ).not.toMatch(/experimental|icon-definitions|icon-sets?\b/u);
}

/**
 * `astryx search` as a golden: each shown result's identity and order, with
 * the sentences that name an experimental surface (the stable icons topic
 * names "the icon set" a theme swaps), and {@link COUNT} for the count.
 * Every match, shown or not, is checked: no match is experimental, an icon,
 * or an icon definition, and the count is the number of matches. `count`
 * returns the count, so a test can compare it with the same search in
 * another project.
 * @param {string} query
 * @param {string} cwd
 * @param {typeof cliRun} [run] how the CLI runs: in this process by default
 */
export async function searchGolden(query, cwd, run = cliRun) {
  const [jsonArgs, textArgs, allArgs] = searchInvocations(query);
  const json = await run(jsonArgs, cwd);
  expect(json.status).toBe(0);
  const body = JSON.parse(json.stdout);
  const all = await run(allArgs, cwd);
  expect(all.status).toBe(0);
  const every = JSON.parse(all.stdout).data;
  // The whole match list: as many results as the count, the shown results
  // first, in the same order.
  expect(every.results).toHaveLength(every.matchCount);
  expect(body.data.matchCount).toBe(every.matchCount);
  expect(every.results.slice(0, body.data.results.length)).toEqual(
    body.data.results,
  );
  const matches = withoutStableAddition(every.results);
  matches.forEach(expectStableResult);
  const count = matches.length;
  body.data.results = withoutStableAddition(body.data.results);
  body.data.matchCount = COUNT;
  body.data.results = body.data.results.map((/** @type {any} */ result) => ({
    ...skeleton(result),
    mentions: leakMentions(result),
  }));
  const text = await run(textArgs, cwd);
  // The same addition left out of the text: its block, and its count.
  const blocks = text.stdout
    .split('\n\n')
    .filter(
      block =>
        !(
          /^name: +authoring\/field-reference$/mu.test(block) &&
          /^section: +authored-doc-graph-fields$/mu.test(block)
        ),
    );
  const heading = /^(Results for .*\()(\d+)((?: of (\d+))?\))$/mu;
  const [, , shown, , total] = heading.exec(text.stdout) ?? [];
  // The text states the count that the JSON states.
  expect(Number(total ?? shown)).toBe(every.matchCount);
  return {
    json: asGolden(body),
    // Each result's identity lines; descriptions are prose.
    text: blocks
      .join('\n\n')
      .replace(heading, (_, head, shownCount, tail, totalCount) =>
        totalCount
          ? `${head}${shownCount}${tail.replace(totalCount, COUNT)}`
          : `${head}${COUNT}${tail}`,
      )
      .split('\n')
      .filter(line =>
        /^(?:Results for |(?:name|section|domain|package|import|command|parent|route):\s)/u.test(
          line,
        ),
      )
      .join('\n'),
    count,
  };
}

/**
 * Is this search result FR18's one stable addition: the field reference's
 * section on the authored doc graph fields, which gains `stability`?
 * @param {any} result
 */
export function isStableAddition(result) {
  return (
    result.name === 'authoring/field-reference' &&
    result.section === 'authored-doc-graph-fields' &&
    !REGENERATING
  );
}

/**
 * The numbers a message states, in order, standing for the message: the
 * counts icon sets could change, without the prose around them.
 * @param {string} message
 */
export function numbersIn(message) {
  return `${TEXT} ${(message.match(/\d+(?:\.\d+)*/gu) ?? []).join(' ')}`.trim();
}

beforeAll(() => {
  // Inside the checkout whose CLI answers, so it finds that checkout's Core.
  project = fs.mkdtempSync(path.join(PROJECTS_ROOT, '.astryx-no-icon-set-'));
  fs.writeFileSync(
    path.join(project, 'package.json'),
    JSON.stringify({name: 'no-icon-set', version: '1.0.0'}),
  );
  fs.mkdirSync(path.join(project, 'node_modules', '.bin'), {recursive: true});
  fs.writeFileSync(path.join(project, 'node_modules', '.bin', 'astryx'), '');
});

afterAll(() => {
  fs.rmSync(project, {recursive: true, force: true});
});
