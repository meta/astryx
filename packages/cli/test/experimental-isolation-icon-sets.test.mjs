// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Experimental isolation (spec:AST-017 FR27, spec:AST-084 FR0), the
 *   icon-set suites: an installed icon-set package turns icon features on,
 *   and with a set installed and configured, search's results and count
 *   equal those of the same search in the project without icon sets, and its
 *   shown results match the goldens under `__golden__/no-icon-set/`. experimental-isolation.test.mjs holds the suites with no icon
 *   set and the full notes on updating the goldens; the two files are split so
 *   a merge precheck can run them side by side.
 */

import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {CLI_ROOT} from '../foundation/fs/paths.mjs';
import {startCliSequence} from '../test-utils/run-cli-sequence.mjs';
import {writeIconSetProject} from '../test-utils/icon-set-fixture.mjs';
import {fillTemplatePlaceholders} from '../foundation/discovery/template-placeholders.mjs';
import {
  GOLDEN,
  REGENERATING,
  NUDGE_COMMANDS,
  PROJECTS_ROOT,
  project,
  CLI_ENV,
  astryx,
  placeholders,
  withoutComputerChecks,
  skeleton,
  asGolden,
  textShape,
  searchArgs,
  searchInvocations,
  searchGolden,
} from '../test-utils/experimental-isolation-shared.mjs';

// Only while main lacks the feature: main's CLI refuses
// `experimental.iconSet`, so regenerating from main skips these, which
// compare with the goldens the project without icon sets wrote. Once the
// feature is on main, `vitest run
// packages/cli/test/experimental-isolation.test.mjs
// packages/cli/test/experimental-isolation-icon-sets.test.mjs --update` in a
// branch runs them too.
describe.skipIf(REGENERATING)(
  "with an icon set installed and configured, search's results are unchanged",
  () => {
    const queries = [
      'delete',
      'close',
      'trash can',
      'experimental',
      'icon set',
    ];
    /** @type {string} */
    let root;
    /** @type {string} */
    let withSet;
    /**
     * Each search's result from the process that runs them, by its arguments.
     * @type {Map<string, Promise<import('../test-utils/run-cli-sequence.mjs').CliResult>>}
     */
    const searches = new Map();
    let stopSearches = () => {};
    beforeAll(() => {
      root = fs.mkdtempSync(
        path.join(PROJECTS_ROOT, '.astryx-icon-set-search-'),
      );
      withSet = writeIconSetProject(root, {
        config: {experimental: {iconSet: 'glyphs'}},
      });
      fs.mkdirSync(path.join(withSet, 'node_modules', '.bin'), {
        recursive: true,
      });
      fs.writeFileSync(
        path.join(withSet, 'node_modules', '.bin', 'astryx'),
        '',
      );
      // One new process runs every search here, so nothing this process read
      // for the project without icon sets can answer for this one. The
      // searches share that process, so the CLI reads the catalog once.
      const invocations = queries.flatMap(searchInvocations);
      const sequence = startCliSequence(withSet, invocations, CLI_ENV);
      invocations.forEach((args, index) =>
        searches.set(args.join(' '), sequence.results[index]),
      );
      stopSearches = sequence.stop;
    });
    afterAll(() => {
      stopSearches();
      fs.rmSync(root, {recursive: true, force: true});
    });

    /**
     * A search's result from the process that runs the searches.
     * @param {string[]} args
     * @param {string} cwd
     */
    async function search(args, cwd) {
      const result = await searches.get(args.join(' '));
      if (!result) throw new Error(`No search runs \`${args.join(' ')}\`.`);
      return {
        status: result.status,
        stdout: placeholders(result.stdout, cwd),
        stderr: placeholders(result.stderr, cwd),
      };
    }

    it('the set is loaded', () => {
      const list = JSON.parse(
        astryx(['experimental', 'icon', '--list', '--json'], withSet).stdout,
      );
      expect(list.data.projectSet).toBe('@acme/glyphs/glyphs');
    });

    // Icon words: the results and their count stay as without icon sets.
    // Only an icon ask that an installed icon answers appends `icons`
    // (spec:AST-084 FR11), and no icon in this set answers these queries.
    it.each(queries)(
      'search %s equals the output without icon sets, text and JSON',
      async query => {
        const slug = query.replace(/\s+/g, '-');
        const withoutSets = await searchGolden(query, project);
        const answer = await searchGolden(query, withSet, search);
        expect(answer).toEqual(withoutSets);
        const {json, text} = answer;
        await expect(json).toMatchFileSnapshot(
          path.join(GOLDEN, `search-${slug}.json`),
        );
        await expect(text).toMatchFileSnapshot(
          path.join(GOLDEN, `search-${slug}.txt`),
        );
      },
    );

    it('a search in that process prints what the bin prints', async () => {
      const args = searchArgs('close', true);
      const bin = astryx(args, withSet);
      const inProcess = await search(args, withSet);
      expect({status: inProcess.status, stdout: inProcess.stdout}).toEqual({
        status: bin.status,
        stdout: bin.stdout,
      });
    });

    it('search --type icon stays an unknown type', () => {
      const res = astryx(
        ['search', 'trash', '--type', 'icon', '--json'],
        withSet,
      );
      expect(res.status).toBe(1);
      expect(JSON.parse(res.stdout).code).toBe('ERR_INVALID_ARGUMENT');
    });
  },
);

// An installed icon-set package turns the icon feature gate on
// (spec:AST-084 FR0) with no `experimental.iconSet`: discover, doctor,
// `doctor integration validate`, and `docs icons` read the set. Copied
// templates follow a set only with `experimental.iconSet`, and search reads
// one only for an icon ask, whose icons follow its unchanged results. Main's CLI has no icon sets, so regenerating from main skips
// these.
describe.skipIf(REGENERATING)(
  'with an icon-set package installed and no experimental.iconSet, icon features are on',
  () => {
    /** @type {string} */
    let root;
    beforeAll(() => {
      root = fs.mkdtempSync(path.join(PROJECTS_ROOT, '.astryx-icon-set-pack-'));
    });
    afterAll(() => {
      fs.rmSync(root, {recursive: true, force: true});
    });

    /**
     * A project that loads an icon-set package, its set valid or not.
     * @param {string} name
     * @param {unknown} [data] the set's data file; omit for a valid one
     */
    function installed(name, data) {
      const dir = writeIconSetProject(path.join(root, name), {
        packages: [data === undefined ? {} : {data}],
        config: {integrations: ['@acme/glyphs']},
      });
      fs.mkdirSync(path.join(dir, 'node_modules', '.bin'), {recursive: true});
      fs.writeFileSync(path.join(dir, 'node_modules', '.bin', 'astryx'), '');
      return dir;
    }

    it('a template prints and copies as it always has without experimental.iconSet', () => {
      const cwd = installed('template');
      const page = fillTemplatePlaceholders(
        fs.readFileSync(
          path.join(
            CLI_ROOT,
            'assets',
            'templates',
            'pages',
            'settings-dialog',
            'page.tsx',
          ),
          'utf-8',
        ),
      ).source;
      const shown = JSON.parse(
        astryx(['template', 'settings-dialog', '--json'], cwd).stdout,
      );
      expect(shown.data).not.toHaveProperty('icons');
      expect(shown.data.source).toBe(page);
      const copied = JSON.parse(
        astryx(['template', 'settings-dialog', 'out', '--json'], cwd).stdout,
      );
      expect(copied.data).not.toHaveProperty('icons');
      expect(fs.readFileSync(path.join(cwd, 'out', 'page.tsx'), 'utf-8')).toBe(
        page,
      );
    });

    // The goldens keep the released JSON of these three reads covered: the
    // set and its package now show, and an unknown type keeps its error
    // fields and also lists `icon-set` among the types.
    it('discover lists the set, and --type icon-set lists its package', async () => {
      const cwd = installed('discover');
      const listed = astryx(['discover', '--json'], cwd);
      const glyphs = JSON.parse(listed.stdout).data.find(
        (/** @type {any} */ each) => each.package === '@acme/glyphs',
      );
      expect(glyphs.iconSets).toEqual(['glyphs']);
      await expect(listed.stdout).toMatchFileSnapshot(
        path.join(GOLDEN, 'discover.json'),
      );
      const typed = astryx(['discover', '--type', 'icon-set', '--json'], cwd);
      expect(typed.status).toBe(0);
      expect(
        JSON.parse(typed.stdout).data.map(
          (/** @type {any} */ each) => each.package,
        ),
      ).toEqual(['@acme/glyphs']);
      await expect(typed.stdout).toMatchFileSnapshot(
        path.join(GOLDEN, 'discover-type-icon-set.json'),
      );
      const unknown = astryx(['discover', '--type', 'bogus', '--json'], cwd);
      expect(unknown.status).toBe(1);
      await expect(unknown.stdout).toMatchFileSnapshot(
        path.join(GOLDEN, 'discover-type-bogus.json'),
      );
    });

    // A valid set draws no integration issue, so no command prints the
    // nudge. The theme writers have no dry run and print the nudge only
    // after they succeed, so they run in this block's own project: two
    // themes are forked and their built files stubbed, then added, used,
    // and removed. `upgrade` runs without `--apply`, a dry run, against the
    // repo's Core. Each command is its own test, in this order, since the
    // theme commands build on the ones before them.
    describe('a valid set: no command prints the integration-issue nudge', () => {
      /** @type {string} */
      let cwd;
      beforeAll(() => {
        cwd = installed('nudge');
        const pkgFile = path.join(cwd, 'package.json');
        const pkgJson = JSON.parse(fs.readFileSync(pkgFile, 'utf8'));
        pkgJson.dependencies['@astryxdesign/core'] = '*';
        fs.writeFileSync(pkgFile, JSON.stringify(pkgJson));
        fs.mkdirSync(path.join(cwd, 'src'));
        fs.mkdirSync(path.join(cwd, 'node_modules', '@astryxdesign'));
        fs.symlinkSync(
          path.join(PROJECTS_ROOT, 'packages', 'core'),
          path.join(cwd, 'node_modules', '@astryxdesign', 'core'),
          'dir',
        );
      });
      /** @type {Record<string, () => void>} */
      const setup = {
        'theme add': () => {
          // `theme eject` above forked stone; matcha is the second theme.
          expect(
            astryx(['theme', 'eject', 'matcha', '--json'], cwd).status,
          ).toBe(0);
          for (const slug of ['stone', 'matcha']) {
            const dir = path.join(cwd, 'src', 'themes', slug);
            fs.writeFileSync(
              path.join(dir, `${slug}.js`),
              `export const ${slug}Theme = {};\n`,
            );
            fs.writeFileSync(path.join(dir, `${slug}.css`), '\n');
          }
        },
        'theme use': () => {
          expect(astryx(['theme', 'add', 'matcha', '--json'], cwd).status).toBe(
            0,
          );
        },
      };
      for (const {name, args} of NUDGE_COMMANDS) {
        it(`astryx ${args.join(' ')}`, () => {
          setup[name]?.();
          const res = astryx(args, cwd);
          expect(res.status, `astryx ${args.join(' ')}: ${res.stderr}`).toBe(0);
          expect(res.stderr).not.toMatch(/integration issue/u);
        });
      }
    });

    it('doctor integration validate of the installed package checks its set', async () => {
      const cwd = installed('validate');
      const json = astryx(
        ['doctor', 'integration', 'validate', '@acme/glyphs', '--json'],
        cwd,
      );
      const text = astryx(
        ['doctor', 'integration', 'validate', '@acme/glyphs'],
        cwd,
      );
      const body = JSON.parse(json.stdout);
      expect(body.data.iconSets).toEqual([
        expect.objectContaining({set: 'glyphs'}),
      ]);
      // One exit code for both; the text golden holds it.
      expect(json.status).toBe(text.status);
      await expect(asGolden(skeleton(body))).toMatchFileSnapshot(
        path.join(GOLDEN, 'validate-installed-set.json'),
      );
      await expect(
        `exit ${text.status}\n${textShape(`${text.stdout}${text.stderr}`, [
          /^Validating integration: /u,
          /^Summary: /u,
          /^severity:|^code:/u,
        ])}`,
      ).toMatchFileSnapshot(path.join(GOLDEN, 'validate-installed-set.txt'));
    });

    // Doctor looks for Core's peers in the node_modules of a fixed number of
    // folders above the project, and that search can leave the checkout. So
    // the project installs each peer itself, from Core's own install.
    it('doctor reports an invalid installed set', async () => {
      const cwd = installed('doctor', '{nope');
      const core = path.join(PROJECTS_ROOT, 'packages', 'core');
      const {peerDependencies} = JSON.parse(
        fs.readFileSync(path.join(core, 'package.json'), 'utf8'),
      );
      for (const name of Object.keys(peerDependencies)) {
        const link = path.join(cwd, 'node_modules', ...name.split('/'));
        fs.mkdirSync(path.dirname(link), {recursive: true});
        fs.symlinkSync(
          fs.realpathSync(path.join(core, 'node_modules', ...name.split('/'))),
          link,
          'dir',
        );
      }
      const res = astryx(['doctor', '--json'], cwd);
      expect(res.stdout).toMatch(/Icon set \\"glyphs\\" in @acme\/glyphs/u);
      await expect(withoutComputerChecks(res.stdout)).toMatchFileSnapshot(
        path.join(GOLDEN, 'doctor-installed-set.json'),
      );
    });

    // Search's results and their count answer as the project without icon
    // sets does; no icon in this set answers these queries, so no `icons`
    // block follows them.
    it.each(['close', 'icon set', 'experimental'])(
      'search %s equals the output without icon sets, text and JSON',
      async query => {
        const cwd = installed(`search-${query.replace(/\s+/g, '-')}`);
        const slug = query.replace(/\s+/g, '-');
        const withoutSets = await searchGolden(query, project);
        const answer = await searchGolden(query, cwd);
        expect(answer).toEqual(withoutSets);
        const {json, text} = answer;
        await expect(json).toMatchFileSnapshot(
          path.join(GOLDEN, `search-${slug}.json`),
        );
        await expect(text).toMatchFileSnapshot(
          path.join(GOLDEN, `search-${slug}.txt`),
        );
      },
    );
  },
);
