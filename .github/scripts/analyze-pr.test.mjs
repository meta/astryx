// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file analyze-pr.test.mjs
 * Pins the shallow-clone recovery contract of analyze-pr.js. The pr-analysis
 * job runs analyze-pr.js with a `--depth=50` fetch; once a PR has been open
 * long enough for base to advance past that window, the three-dot diff
 * (base...head) fails with "no merge base" and — without this fix — the whole
 * job dies. The script must recover by deepening the clone and retrying the
 * three-dot diff, and it must record which diff mode it used so consumers
 * know whether the component list is exact or approximate.
 *
 * We build a synthetic repo: a branch point, 60 churn commits on main, and a
 * feature branch off the branch point that touches exactly one component.
 * A shallow single-branch clone of the feature (depth 5) has no merge base
 * with origin/main, reproducing the CI failure; running analyze-pr.js against
 * it must exit 0, name its recovery on stderr, and report the Core, Rich Text,
 * and Vega components the branch touched. Each run keeps its stderr, so an
 * expected failure's output stays out of the test run.
 *
 * The base and head size tests keep their fixtures under the checkout's
 * `node_modules/.cache`, not the system temporary directory: esbuild reads the listing of every
 * directory above a file it bundles, and a shared machine's temporary
 * directory can hold hundreds of thousands of entries.
 */

import {execFileSync, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {describe, it, expect} from 'vitest';
import {createRepository} from '../../scripts/lib/git-fixture.mjs';

const SCRIPTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const SCRIPT = path.join(SCRIPTS_DIR, 'analyze-pr.js');

/** Run a git command in a repo dir; return trimmed stdout. */
function git(dir, args) {
  return execFileSync('git', args, {cwd: dir, encoding: 'utf8'}).trim();
}

/** Run a git command that is allowed to fail; return {status, stdout, stderr}. */
function gitTry(dir, args) {
  try {
    // An explicit stdio keeps an expected failure's stderr out of the run.
    const stdout = execFileSync('git', args, {
      cwd: dir,
      encoding: 'utf8',
      stdio: 'pipe',
    });
    return {status: 0, stdout, stderr: ''};
  } catch (e) {
    return {status: e.status, stdout: e.stdout || '', stderr: e.stderr || ''};
  }
}

/** Write the record Main keeps for a built tree, as deploy.yml does. */
function mainRecord(root, output, env = process.env) {
  execFileSync(process.execPath, [SCRIPT, '--main-record', '--output', output], {
    cwd: root,
    encoding: 'utf8',
    env,
  });
  return JSON.parse(fs.readFileSync(output, 'utf8'));
}

/**
 * Build the synthetic repo and return the shallow clone dir:
 *   upstream/: branch point, 60 churn commits on main, feature off the point
 *             touching Core, Rich Text, and Vega components.
 *   clone/   : --depth=5 --single-branch of feature (no merge base with main).
 */
function buildFixture() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-analyze-'));
  const upstream = path.join(base, 'upstream');
  const clone = path.join(base, 'clone');

  const atBranchPoint = {
    'package.json': '{}',
    'packages/core/src/index.ts':
      "export {Card} from './Card';\nexport {Badge} from './Badge';\n",
    'packages/core/src/Badge/Badge.tsx': 'export function Badge() {}\n',
    'packages/core/src/Badge/Badge.doc.mjs':
      "export default {name: 'Badge'};\n",
    'packages/core/src/Badge/index.ts': "export {Badge} from './Badge';\n",
    'docs/specs/components/Badge/Badge.spec.md':
      '---\nschema_version: 3\n---\n',
    'packages/core/src/Card/Card.tsx': 'export function Card() {}\n',
    'packages/core/src/Card/Card.doc.mjs': "export default {name: 'Card'};\n",
    'packages/core/src/Card/index.ts': "export {Card} from './Card';\n",
    'packages/core/src/Button/index.ts': 'export {}\n',
    'packages/core/src/Line/index.ts': 'export {}\n',
    'packages/richtext/src/RichTextEditor.tsx':
      'export function RichTextEditor() {}\n',
    'packages/richtext/src/RichTextEditorAutoLinkPlugin.tsx':
      'export function RichTextEditorAutoLinkPlugin() {}\n',
    'packages/richtext/src/RichTextView.tsx':
      'export function RichTextView() {}\n',
    'packages/richtext/src/index.ts': [
      "export {RichTextEditor} from './RichTextEditor';",
      "export {RichTextEditorAutoLinkPlugin} from './RichTextEditorAutoLinkPlugin';",
      "export {RichTextView} from './RichTextView';",
      '',
    ].join('\n'),
    'packages/vega/src/VegaChart.tsx': 'export function VegaChart() {}\n',
    'packages/vega/src/index.ts': "export {VegaChart} from './VegaChart';\n",
    'packages/core/src/InteractiveRoleContext/internal.ts':
      'export const shared = true;\n',
    'packages/lab/src/Sankey/internal.ts': 'export const family = true;\n',
    'packages/themes/neutral/package.json': JSON.stringify({
      name: '@astryxdesign/theme-neutral',
      private: false,
    }),
    'packages/themes/neutral/src/theme.ts': 'export {}\n',
    'packages/themes/probe/package.json': JSON.stringify({
      name: '@astryxdesign/theme-probe',
      private: true,
    }),
    'packages/themes/probe/src/theme.ts': 'export {}\n',
  };
  const appended = (file, text) => ({[file]: atBranchPoint[file] + text});

  // 60 churn commits on main so the branch point is beyond any small depth.
  const churn = Array.from({length: 60}, (_, index) => {
    const lines = prefix =>
      Array.from({length: index + 1}, (__, n) => `${prefix}${n + 1}\n`).join(
        '',
      );
    return {
      ref: 'refs/heads/main',
      message: `churn ${index + 1}`,
      files: {
        'packages/core/src/Button/index.ts': `export {}\n${lines('b')}`,
        'packages/core/src/Line/index.ts': `export {}\n${lines('l')}`,
      },
    };
  });

  // Feature branch off the branch point, touching Core, Rich Text, and Vega.
  // Only Badge's knowledge record changes: no browser audit owns Badge.
  const feature = {
    ref: 'refs/heads/feature',
    parent: 'point',
    message: 'touch three component packages',
    files: {
      ...appended(
        'packages/core/src/Card/index.ts',
        'export const Card = {}\n',
      ),
      ...appended('docs/specs/components/Badge/Badge.spec.md', 'record text\n'),
      ...appended(
        'packages/richtext/src/RichTextEditor.tsx',
        'export const richTextChanged = true\n',
      ),
      ...appended(
        'packages/richtext/src/RichTextEditorAutoLinkPlugin.tsx',
        'export const autoLinkChanged = true\n',
      ),
      ...appended(
        'packages/richtext/src/RichTextView.tsx',
        'export const viewChanged = true\n',
      ),
      ...appended(
        'packages/vega/src/VegaChart.tsx',
        'export const vegaChanged = true\n',
      ),
      ...appended(
        'packages/core/src/InteractiveRoleContext/internal.ts',
        'export const sharedChanged = true\n',
      ),
      ...appended(
        'packages/lab/src/Sankey/internal.ts',
        'export const familyChanged = true\n',
      ),
      ...appended(
        'packages/themes/neutral/src/theme.ts',
        'export const changed = true\n',
      ),
      ...appended(
        'packages/themes/probe/src/theme.ts',
        'export const changed = true\n',
      ),
    },
  };

  // One import writes the whole history: three git launches with the clone.
  const {point: branchPoint} = createRepository(upstream, [
    {
      ref: 'refs/heads/main',
      name: 'point',
      message: 'branch point',
      files: atBranchPoint,
    },
    ...churn,
    feature,
  ]);

  // Shallow single-branch clone of the feature branch.
  git(null, [
    'clone',
    '-q',
    '--depth=5',
    '--single-branch',
    '--branch=feature',
    `file://${upstream}`,
    clone,
  ]);

  return {base, clone, branchPoint};
}

describe('analyze-pr shallow-clone recovery', () => {
  // Analysis bundles every package's build to find reverse dependents
  // across packages, which takes this five-package fixture past the default
  // 30 s on a loaded runner.
  it('recovers the three-dot diff and reports Core, Rich Text, and Vega owners', () => {
    const {base, clone} = buildFixture();
    try {
      // Precondition: the clone really has no merge base (the CI failure).
      const mb = gitTry(clone, ['merge-base', 'HEAD', 'origin/main']);
      expect(mb.status).not.toBe(0);

      const run = spawnSync(
        process.execPath,
        [SCRIPT, '--base', 'origin/main', '--head', 'HEAD', '--output', 'analysis.json'],
        {cwd: clone, encoding: 'utf8'},
      );
      expect(run.status, run.stderr).toBe(0);
      const {stdout} = run;
      // The recovery names itself on stderr, where CI shows it as a warning.
      expect(run.stderr).toContain(
        '::warning::three-dot diff origin/main...HEAD failed - attempting to deepen the clone and retry',
      );
      const analysis = JSON.parse(
        fs.readFileSync(path.join(clone, 'analysis.json'), 'utf8'),
      );

      expect(stdout).toContain('diff mode: three-dot');
      expect(analysis.diffMode).toBe('three-dot');
      expect(analysis.modifiedComponents).toEqual([
        'Card',
        'RichTextEditor',
        'RichTextEditorAutoLinkPlugin',
        'RichTextView',
        'VegaChart',
      ]);
      expect(analysis.modifiedComponentOwners).toEqual([
        'core/Card',
        'richtext/RichTextEditor',
        'richtext/RichTextEditorAutoLinkPlugin',
        'richtext/RichTextView',
        'vega/VegaChart',
      ]);
      expect(analysis.modifiedComponentOwners).not.toContain('core/Badge');
      expect(analysis.unresolvedComponentSources).not.toContain('core/Badge');
      expect(analysis.modifiedComponentOwners).not.toContain('core/InteractiveRoleContext');
      expect(analysis.modifiedComponentOwners).not.toContain('lab/Sankey');
      expect(analysis.forceFullComponentAudits).toBe(true);
      expect(analysis.unresolvedComponentSources).toEqual(
        expect.arrayContaining(['core/InteractiveRoleContext', 'lab/Sankey']),
      );
      expect(analysis.changedPackages).toEqual([
        '@astryxdesign/core',
        '@astryxdesign/lab',
        '@astryxdesign/richtext',
        '@astryxdesign/vega',
      ]);
      expect(analysis.changedStableThemes).toEqual(['neutral']);
    } finally {
      fs.rmSync(base, {recursive: true, force: true});
    }
  }, 60_000);
});

describe('analyze-pr with the exact merge base', () => {
  it('diffs from a merge base fetched alone, without fetching more history', () => {
    const {base, branchPoint} = buildFixture();
    try {
      // As build-storybook does when the merge base is beyond the head's
      // history: fetch that one commit, then lose the remote, so any further
      // fetch fails.
      // The head's history stops at its tip, so it does not hold the merge
      // base: the case where three-dot fails.
      const head = path.join(base, 'head-only');
      git(null, [
        'clone',
        '-q',
        '--depth=1',
        '--single-branch',
        '--branch=feature',
        `file://${path.join(base, 'upstream')}`,
        head,
      ]);
      git(head, [
        '-c',
        'protocol.version=2',
        'fetch',
        '-q',
        '--depth=1',
        'origin',
        branchPoint,
      ]);
      git(head, ['remote', 'set-url', 'origin', 'file:///nonexistent']);
      expect(gitTry(head, ['merge-base', 'HEAD', branchPoint]).status).not.toBe(
        0,
      );

      const run = spawnSync(
        process.execPath,
        [
          SCRIPT,
          '--base',
          branchPoint,
          '--head',
          'HEAD',
          '--exact-base',
          '--output',
          'analysis.json',
        ],
        {cwd: head, encoding: 'utf8'},
      );
      expect(run.status, run.stderr).toBe(0);
      expect(run.stderr).not.toContain('::warning::');
      const analysis = JSON.parse(
        fs.readFileSync(path.join(head, 'analysis.json'), 'utf8'),
      );
      expect(analysis.diffMode).toBe('three-dot');
      expect(analysis.modifiedComponentOwners).toEqual([
        'core/Card',
        'richtext/RichTextEditor',
        'richtext/RichTextEditorAutoLinkPlugin',
        'richtext/RichTextView',
        'vega/VegaChart',
      ]);
    } finally {
      fs.rmSync(base, {recursive: true, force: true});
    }
  }, 60_000);
});

describe('analyze-pr component ownership', () => {
  it('resolves a folder whose doc names the components it is built from', () => {
    const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-analyze-owner-'));
    const write = (file, content) => {
      fs.mkdirSync(path.dirname(path.join(repo, file)), {recursive: true});
      fs.writeFileSync(path.join(repo, file), content);
    };
    try {
      write('package.json', '{}');
      write(
        'packages/core/src/index.ts',
        [
          "export {Label} from './Label';",
          "export {Tokenizer} from './Tokenizer';",
          "export {Chat, ChatComposer} from './Chat';",
          '',
        ].join('\n'),
      );
      write('packages/core/src/Label/index.ts', "export {Label} from './Label';\n");
      write('packages/core/src/Label/Label.tsx', 'export function Label() {}\n');
      write('packages/core/src/Label/Label.doc.mjs', "export const docs = {\n  name: 'Label',\n};\n");
      write('packages/core/src/Tokenizer/index.ts', "export {Tokenizer} from './Tokenizer';\n");
      write('packages/core/src/Tokenizer/Tokenizer.tsx', 'export function Tokenizer() {}\n');
      // Anatomy names the Label the Tokenizer renders; Label is implemented
      // in its own folder, so it must not make this folder a family.
      write(
        'packages/core/src/Tokenizer/Tokenizer.doc.mjs',
        "export const docs = {\n  name: 'Tokenizer',\n  anatomy: [{name: 'Label'}],\n};\n",
      );
      // A real family: two public components implemented in one folder.
      write(
        'packages/core/src/Chat/index.ts',
        "export {Chat} from './Chat';\nexport {ChatComposer} from './ChatComposer';\n",
      );
      write('packages/core/src/Chat/Chat.tsx', 'export function Chat() {}\n');
      write('packages/core/src/Chat/ChatComposer.tsx', 'export function ChatComposer() {}\n');
      write('packages/core/src/Chat/Chat.doc.mjs', "export const docs = {\n  name: 'Chat',\n};\n");
      write(
        'packages/core/src/Chat/ChatComposer.doc.mjs',
        "export const docs = {\n  name: 'ChatComposer',\n};\n",
      );
      git(repo, ['init', '-q', '-b', 'main']);
      git(repo, ['config', 'user.email', 'test@test.co']);
      git(repo, ['config', 'user.name', 'Test']);
      git(repo, ['add', '-A']);
      git(repo, ['commit', '-qm', 'base']);
      git(repo, ['checkout', '-q', '-b', 'feature']);
      fs.appendFileSync(path.join(repo, 'packages/core/src/Tokenizer/Tokenizer.tsx'), 'export const changed = true;\n');
      fs.appendFileSync(path.join(repo, 'packages/core/src/Chat/ChatComposer.tsx'), 'export const changed = true;\n');
      git(repo, ['commit', '-qam', 'touch Tokenizer and Chat']);

      execFileSync(
        process.execPath,
        [SCRIPT, '--base', 'main', '--head', 'HEAD', '--output', 'analysis.json'],
        {cwd: repo, encoding: 'utf8'},
      );
      const analysis = JSON.parse(fs.readFileSync(path.join(repo, 'analysis.json'), 'utf8'));

      // A family folder's components are reverse dependents of its change:
      // visual and RTL audit them, PR accessibility (changed components with
      // stories of their own) does not.
      expect(analysis.modifiedComponentOwners).toEqual(['core/Tokenizer']);
      // One set of folders: visual reads the folder, RTL every component the
      // folder implements.
      expect(analysis.dependentComponentFolders).toEqual(['core/Chat']);
      expect(analysis.dependentComponentOwners).toEqual(['core/Chat', 'core/ChatComposer']);
      // The changed family folder stays listed, so PR accessibility expands
      // it to its members (spec:AST-030 FR12, DEC-5), and visual gets it.
      expect(analysis.unresolvedComponentSources).toEqual(['core/Chat']);
      // Its change was decided by the folder, so it asks for no full audit.
      expect(analysis.forceFullComponentAudits).toBe(false);
    } finally {
      fs.rmSync(repo, {recursive: true, force: true});
    }
  });
});

describe('analyze-pr Storybook pages', () => {
  const {storybookLink} = createRequire(import.meta.url)('./lib/pr-status.js');

  /**
   * Run analyze-pr on a fixture where Chart, ChartTooltip, Core Button and
   * Switcher, and Lab ChartBar, Schedule and PageControl change, and return
   * each one's stories flag and Storybook link. `extraStories` adds story
   * entries: a path maps to a title, or to `{symlinkTo}` for a story that
   * cannot be read.
   */
  function storyPages(extraStories = {}) {
    const repo = fs.mkdtempSync(
      path.join(os.tmpdir(), 'astryx-analyze-stories-'),
    );
    const write = (file, content) => {
      fs.mkdirSync(path.dirname(path.join(repo, file)), {recursive: true});
      fs.writeFileSync(path.join(repo, file), content);
    };
    const story = title =>
      `export default {\n  title: '${title}',\n  tags: ['autodocs'],\n};\nexport const Default = {};\n`;
    const stories = {
      // The Charts pages live in a nested folder. A top-level Lab page has
      // the same file name as the Charts Chart page.
      'Chart.stories.tsx': 'Lab/Chart',
      'charts/Chart.stories.tsx': 'Charts/Chart',
      'charts/Tooltip.stories.tsx': 'Charts/Chrome/Tooltip',
      'Button.stories.tsx': 'Core/Button',
      'ButtonA11y.stories.tsx': 'A11y/Button',
      // A Lab file name without the Chart prefix documents no Lab ChartBar.
      'Bar.stories.tsx': 'Lab/Bar',
      // A data row's title comes before the meta's.
      'Schedule.stories.tsx': [
        "const events = [{title: 'Company all hands'}];",
        "const meta = {title: 'Lab/Schedule', tags: ['autodocs']};",
        'export default meta;',
        'export const Monthly = {};',
      ].join('\n'),
      // No autodocs tag: Storybook builds no docs page, only the stories.
      'PageControl.stories.tsx': [
        "export default {title: 'Lab/PageControl'};",
        'export const ManyPages = {};',
        'export const Default = {};',
      ].join('\n'),
      // The meta's own id, not its title's, names the page.
      'Switcher.stories.tsx': [
        'export default {',
        "  title: 'Core/Switcher (deprecated)',",
        "  id: 'core-switcher',",
        "  tags: ['autodocs'],",
        '};',
        'export const Default = {};',
      ].join('\n'),
      ...extraStories,
    };
    const nested = [
      ['core', 'Button'],
      ['core', 'Switcher'],
      ['lab', 'ChartBar'],
      ['lab', 'Schedule'],
      ['lab', 'PageControl'],
    ];
    const changed = [
      'packages/charts/src/Chart.tsx',
      'packages/charts/src/ChartTooltip.tsx',
      ...nested.map(([pkg, name]) => `packages/${pkg}/src/${name}/${name}.tsx`),
    ];
    try {
      write('package.json', '{}');
      write(
        'packages/charts/src/index.ts',
        "export {Chart} from './Chart';\nexport {ChartTooltip} from './ChartTooltip';\n",
      );
      for (const pkg of ['core', 'lab']) {
        write(
          `packages/${pkg}/src/index.ts`,
          nested
            .filter(([owner]) => owner === pkg)
            .map(([, name]) => `export {${name}} from './${name}';\n`)
            .join(''),
        );
      }
      for (const [pkg, name] of nested) {
        const dir = `packages/${pkg}/src`;
        write(
          `${dir}/${name}/index.ts`,
          `export {${name}} from './${name}';\n`,
        );
        write(
          `${dir}/${name}/${name}.doc.mjs`,
          `export const docs = {\n  name: '${name}',\n};\n`,
        );
      }
      for (const file of changed) {
        write(file, `export function ${path.basename(file, '.tsx')}() {}\n`);
      }
      for (const [file, entry] of Object.entries(stories)) {
        const target = path.join(repo, 'apps/storybook/stories', file);
        if (typeof entry === 'string') {
          write(
            path.relative(repo, target),
            entry.includes('\n') ? entry : story(entry),
          );
        } else {
          fs.mkdirSync(path.dirname(target), {recursive: true});
          fs.symlinkSync(entry.symlinkTo, target);
        }
      }
      git(repo, ['init', '-q', '-b', 'main']);
      git(repo, ['config', 'user.email', 'test@test.co']);
      git(repo, ['config', 'user.name', 'Test']);
      git(repo, ['add', '-A']);
      git(repo, ['commit', '-qm', 'base']);
      git(repo, ['checkout', '-q', '-b', 'feature']);
      for (const file of changed) {
        fs.appendFileSync(
          path.join(repo, file),
          'export const changed = true;\n',
        );
      }
      git(repo, ['commit', '-qam', 'touch the components']);

      const run = spawnSync(
        process.execPath,
        [
          SCRIPT,
          '--base',
          'main',
          '--head',
          'HEAD',
          '--output',
          'analysis.json',
        ],
        {cwd: repo, encoding: 'utf8'},
      );
      expect(run.status, run.stderr).toBe(0);
      const {componentStats, storyPages} = JSON.parse(
        fs.readFileSync(path.join(repo, 'analysis.json'), 'utf8'),
      );
      const keys = [
        'charts/Chart',
        'charts/ChartTooltip',
        ...nested.map(([pkg, name]) => `${pkg}/${name}`),
      ];
      const pages = Object.fromEntries(
        keys.map(key => {
          const name = key.slice(key.indexOf('/') + 1);
          return [
            name,
            {
              hasStories: componentStats[name].hasStories,
              link: storybookLink('https://preview.test', {
                storyPage: storyPages[key],
              }),
            },
          ];
        }),
      );
      return {pages, stderr: run.stderr};
    } finally {
      fs.rmSync(repo, {recursive: true, force: true});
    }
  }

  const page = storyPath => ({
    hasStories: true,
    link: `https://preview.test/storybook/?path=/${storyPath}`,
  });
  const docs = id => page(`docs/${id}--docs`);
  const expectedPages = {
    Chart: docs('charts-chart'),
    ChartTooltip: docs('charts-chrome-tooltip'),
    Button: docs('core-button'),
    Switcher: docs('core-switcher'),
    ChartBar: {hasStories: false, link: null},
    Schedule: docs('lab-schedule'),
    // Its first story, as Storybook names it.
    PageControl: page('story/lab-pagecontrol--many-pages'),
  };

  it("links each changed component to a page Storybook builds: the meta's docs page, or its first story", () => {
    expect(storyPages().pages).toEqual(expectedPages);
  });

  it('keeps every other link when one story cannot be read', () => {
    const {pages, stderr} = storyPages({
      'Unreadable.stories.tsx': {symlinkTo: 'missing-target.tsx'},
    });
    expect(pages).toEqual(expectedPages);
    expect(stderr).toContain('cannot read story Unreadable.stories.tsx');
  });
});

// Where a reach fixture and analyze-pr's own scratch files live. Not
// os.tmpdir(): every analyze-pr run here bundles with esbuild, which reads the
// listing of each directory above the files it bundles, and a shared
// machine's temporary directory (hundreds of thousands of entries) made each
// build read it, several times per test, which a loaded machine stretched
// past the test's time.
const FIXTURE_ROOT = path.join(SCRIPTS_DIR, '../../node_modules/.cache/analyze-pr-test');

/** A fixture repository and analyze-pr's scratch directory under FIXTURE_ROOT. */
function fixtureBox(name) {
  fs.mkdirSync(FIXTURE_ROOT, {recursive: true});
  const box = fs.mkdtempSync(path.join(FIXTURE_ROOT, `${name}-`));
  const repo = path.join(box, 'repo');
  const scratch = path.join(box, 'tmp');
  fs.mkdirSync(repo);
  fs.mkdirSync(scratch);
  return {box, repo, env: {...process.env, TMPDIR: scratch}};
}

describe('analyze-pr base and head sizes', () => {
  it('sizes a component whose bundle reaches a changed shared module', () => {
    const {box, repo, env} = fixtureBox('reach');
    const analyze = (...flags) =>
      execFileSync(
        process.execPath,
        [SCRIPT, '--base', 'main', '--head', 'HEAD', '--output', 'analysis.json', ...flags],
        {cwd: repo, encoding: 'utf8', env},
      );
    const write = (file, content) => {
      fs.mkdirSync(path.dirname(path.join(repo, file)), {recursive: true});
      fs.writeFileSync(path.join(repo, file), content);
    };
    try {
      write('package.json', '{}');
      write('.gitignore', 'dist/\n*.json.out\nanalysis.json\n');
      write('packages/core/package.json', '{"type": "module"}\n');
      write('packages/core/src/index.ts', "export {Card} from './Card';\nexport {Badge} from './Badge';\n");
      write('packages/core/src/Card/index.ts', "export {Card} from './Card';\n");
      write('packages/core/src/Card/Card.tsx', "import {useHold} from '../hooks/useHold';\nexport function Card() { return useHold(); }\n");
      write('packages/core/src/Card/Card.doc.mjs', "export const docs = {\n  name: 'Card',\n};\n");
      write('packages/core/src/Badge/index.ts', "export {Badge} from './Badge';\n");
      write('packages/core/src/Badge/Badge.tsx', 'export function Badge() {}\n');
      write('packages/core/src/Badge/Badge.doc.mjs', "export const docs = {\n  name: 'Badge',\n};\n");
      write('packages/core/src/hooks/useHold.ts', 'export function useHold() { return 1; }\n');
      write('apps/storybook/stories/Card.stories.tsx', "export default {title: 'Core/Card', tags: ['autodocs']};\nexport const Default = {};\n");
      git(repo, ['init', '-q', '-b', 'main']);
      git(repo, ['config', 'user.email', 'test@test.co']);
      git(repo, ['config', 'user.name', 'Test']);
      git(repo, ['add', '-A']);
      git(repo, ['commit', '-qm', 'base']);
      git(repo, ['checkout', '-q', '-b', 'feature']);
      write('packages/core/src/hooks/useHold.ts', 'export function useHold() { return 2; }\n');
      git(repo, ['commit', '-qam', 'touch the shared hook only']);
      write('packages/core/dist/Card/Card.js', "import {useHold} from '../hooks/useHold.js';\nexport function Card() { return useHold(); }\n");
      write('packages/core/dist/Badge/Badge.js', 'export function Badge() { return 0; }\n');
      write('packages/core/dist/hooks/useHold.js', 'export function useHold() { return 2; }\n');
      write('packages/core/dist/index.js', "export {Card} from './Card/Card.js';\nexport {Badge} from './Badge/Badge.js';\n");

      analyze();
      const analysis = JSON.parse(fs.readFileSync(path.join(repo, 'analysis.json'), 'utf8'));
      expect(Object.keys(analysis.componentSizes)).toEqual(['core/Card']);
      // The shared hook's reverse dependent is audited, not the whole roster.
      // A reverse dependent, kept apart from the changed owners: visual and
      // RTL audits run it, PR accessibility stays with changed owners.
      expect(analysis.modifiedComponentOwners).toEqual([]);
      expect(analysis.dependentComponentOwners).toEqual(['core/Card']);
      // The report lists the reached Card by its size, so it gets Card's
      // Storybook page, though Card's own folder did not change.
      expect(analysis.componentStats).toEqual({});
      expect(analysis.storyPages).toEqual({'core/Card': 'docs/core-card--docs'});
      // The shared folder stays listed (PR accessibility finds no component
      // documented in it); its reach decided it, so no full audit.
      expect(analysis.unresolvedComponentSources).toEqual(['core/hooks']);
      expect(analysis.forceFullComponentAudits).toBe(false);

      // A change to shared infrastructure asks for full audits whatever it
      // reaches.
      analyze('--force-full');
      const forced = JSON.parse(fs.readFileSync(path.join(repo, 'analysis.json'), 'utf8'));
      expect(forced.forceFullComponentAudits).toBe(true);

      // A module no component bundle holds changes no component: it adds no
      // owner and asks for no full audit.
      write('packages/core/src/hooks/useOrphan.ts', 'export function useOrphan() { return 1; }\n');
      git(repo, ['add', '-A']);
      git(repo, ['commit', '-qm', 'add a module nothing imports']);
      write('packages/core/dist/hooks/useOrphan.js', 'export function useOrphan() { return 1; }\n');
      analyze();
      const orphan = JSON.parse(fs.readFileSync(path.join(repo, 'analysis.json'), 'utf8'));
      expect(orphan.dependentComponentOwners).toEqual(['core/Card']);
      expect(orphan.forceFullComponentAudits).toBe(false);

      // Without a build to read reach from, a shared module stays unresolved:
      // full audits.
      fs.rmSync(path.join(repo, 'packages/core/dist'), {recursive: true});
      analyze();
      const unbuilt = JSON.parse(fs.readFileSync(path.join(repo, 'analysis.json'), 'utf8'));
      expect(unbuilt.unresolvedComponentSources).toEqual(['core/hooks']);
      expect(unbuilt.forceFullComponentAudits).toBe(true);
    } finally {
      fs.rmSync(box, {recursive: true, force: true});
    }
  });

  it('adds the components of another package whose bundle reaches a changed Core module', () => {
    const {box, repo, env} = fixtureBox('crossreach');
    const write = (file, content) => {
      fs.mkdirSync(path.dirname(path.join(repo, file)), {recursive: true});
      fs.writeFileSync(path.join(repo, file), content);
    };
    try {
      write('package.json', '{}');
      write('.gitignore', 'dist/\n*.json.out\nanalysis.json\n');
      write('packages/core/package.json', '{"type": "module"}\n');
      write('packages/core/src/index.ts', "export {Card} from './Card';\n");
      write('packages/core/src/Card/index.ts', "export {Card} from './Card';\n");
      write('packages/core/src/Card/Card.tsx', "import {useHold} from '../hooks/useHold';\nexport function Card() { return useHold(); }\n");
      write('packages/core/src/Card/Card.doc.mjs', "export const docs = {\n  name: 'Card',\n};\n");
      write('packages/core/src/hooks/useHold.ts', 'export function useHold() { return 1; }\n');
      write('packages/lab/package.json', '{"type": "module"}\n');
      write('packages/lab/src/index.ts', "export {Sketch} from './Sketch';\nexport {Plain} from './Plain';\n");
      write('packages/lab/src/Sketch/index.ts', "export {Sketch} from './Sketch';\n");
      write('packages/lab/src/Sketch/Sketch.tsx', "import {useHold} from '@astryxdesign/core';\nexport function Sketch() { return useHold(); }\n");
      write('packages/lab/src/Sketch/Sketch.doc.mjs', "export const docs = {\n  name: 'Sketch',\n};\n");
      write('packages/lab/src/Plain/index.ts', "export {Plain} from './Plain';\n");
      write('packages/lab/src/Plain/Plain.tsx', 'export function Plain() {}\n');
      write('packages/lab/src/Plain/Plain.doc.mjs', "export const docs = {\n  name: 'Plain',\n};\n");
      git(repo, ['init', '-q', '-b', 'main']);
      git(repo, ['config', 'user.email', 'test@test.co']);
      git(repo, ['config', 'user.name', 'Test']);
      git(repo, ['add', '-A']);
      git(repo, ['commit', '-qm', 'base']);
      git(repo, ['checkout', '-q', '-b', 'feature']);
      write('packages/core/src/hooks/useHold.ts', 'export function useHold() { return 2; }\n');
      git(repo, ['commit', '-qam', 'touch the Core hook']);
      write('packages/core/dist/Card/Card.js', "import {useHold} from '../hooks/useHold.js';\nexport function Card() { return useHold(); }\n");
      write('packages/core/dist/hooks/useHold.js', 'export function useHold() { return 2; }\n');
      write('packages/core/dist/index.js', "export {Card} from './Card/Card.js';\n");
      // Lab's build imports Core's build, as the package does.
      write('packages/lab/dist/Sketch/Sketch.js', "import {useHold} from '../../../core/dist/hooks/useHold.js';\nexport function Sketch() { return useHold(); }\n");
      write('packages/lab/dist/Plain/Plain.js', 'export function Plain() { return 0; }\n');
      write('packages/lab/dist/index.js', "export {Sketch} from './Sketch/Sketch.js';\nexport {Plain} from './Plain/Plain.js';\n");

      execFileSync(
        process.execPath,
        [SCRIPT, '--base', 'main', '--head', 'HEAD', '--output', 'analysis.json'],
        {cwd: repo, encoding: 'utf8', env},
      );
      const analysis = JSON.parse(fs.readFileSync(path.join(repo, 'analysis.json'), 'utf8'));
      // RTL and visual follow the Core change into Lab, as the full audit the
      // base ran did; Lab's untouched Plain stays out.
      expect(analysis.dependentComponentOwners).toEqual(['core/Card', 'lab/Sketch']);
      expect(analysis.forceFullComponentAudits).toBe(false);
    } finally {
      fs.rmSync(box, {recursive: true, force: true});
    }
  });

  it('decides reach from the merge base record when only the base is built', () => {
    const {box, repo, env} = fixtureBox('basereach');
    const baseRoot = path.join(repo, '.size-base');
    const write = (root, file, content) => {
      fs.mkdirSync(path.dirname(path.join(root, file)), {recursive: true});
      fs.writeFileSync(path.join(root, file), content);
    };
    try {
      write(repo, 'package.json', '{}');
      write(repo, '.gitignore', 'dist/\n.size-base/\nbase.json\n');
      write(repo, 'packages/core/package.json', '{"type": "module"}\n');
      write(repo, 'packages/core/src/index.ts', "export {Card} from './Card';\nexport {Badge} from './Badge';\n");
      write(repo, 'packages/core/src/Card/index.ts', "export {Card} from './Card';\n");
      write(repo, 'packages/core/src/Card/Card.tsx', "import {useHold} from '../hooks/useHold';\nexport function Card() { return useHold(); }\n");
      write(repo, 'packages/core/src/Card/Card.doc.mjs', "export const docs = {\n  name: 'Card',\n};\n");
      write(repo, 'packages/core/src/Badge/index.ts', "export {Badge} from './Badge';\n");
      write(repo, 'packages/core/src/Badge/Badge.tsx', 'export function Badge() {}\n');
      write(repo, 'packages/core/src/Badge/Badge.doc.mjs', "export const docs = {\n  name: 'Badge',\n};\n");
      write(repo, 'packages/core/src/hooks/useHold.ts', 'export function useHold() { return 1; }\n');
      git(repo, ['init', '-q', '-b', 'main']);
      git(repo, ['config', 'user.email', 'test@test.co']);
      git(repo, ['config', 'user.name', 'Test']);
      git(repo, ['add', '-A']);
      git(repo, ['commit', '-qm', 'base']);
      git(repo, ['worktree', 'add', '-q', '--detach', baseRoot, 'HEAD']);
      git(repo, ['checkout', '-q', '-b', 'feature']);
      write(repo, 'packages/core/src/hooks/useHold.ts', 'export function useHold() { return 2; }\n');
      git(repo, ['commit', '-qam', 'touch the shared hook only']);
      // Only the merge base is built, as on main, which keeps its record.
      write(baseRoot, 'packages/core/dist/Card/Card.js', "import {useHold} from '../hooks/useHold.js';\nexport function Card() { return useHold(); }\n");
      write(baseRoot, 'packages/core/dist/Badge/Badge.js', 'export function Badge() { return 0; }\n');
      write(baseRoot, 'packages/core/dist/hooks/useHold.js', 'export function useHold() { return 1; }\n');
      write(baseRoot, 'packages/core/dist/index.js', "export {Card} from './Card/Card.js';\nexport {Badge} from './Badge/Badge.js';\n");

      mainRecord(baseRoot, path.join(repo, 'record.json.out'), env);
      execFileSync(
        process.execPath,
        [SCRIPT, '--base', 'main', '--head', 'HEAD', '--base-record', 'record.json.out', '--output', 'base.json'],
        {cwd: repo, encoding: 'utf8', env},
      );
      const base = JSON.parse(fs.readFileSync(path.join(repo, 'base.json'), 'utf8'));
      // Badge's bundle never reached the hook, so it stays out.
      expect(Object.keys(base.baseComponentSizes)).toEqual(['core/Card']);
      expect(base.baseComponentSizes['core/Card'].importGzipBytes).toBeGreaterThan(0);
    } finally {
      fs.rmSync(box, {recursive: true, force: true});
    }
  });

  it('measures the merge base through its own defining module when the pull request renames it', () => {
    const {box, repo, env} = fixtureBox('rename');
    const baseRoot = path.join(repo, '.size-base');
    const write = (root, file, content) => {
      fs.mkdirSync(path.dirname(path.join(root, file)), {recursive: true});
      fs.writeFileSync(path.join(root, file), content);
    };
    try {
      write(repo, 'package.json', '{}');
      write(repo, '.gitignore', 'dist/\n.size-base/\nbase.json\n');
      write(repo, 'packages/core/package.json', '{"type": "module"}\n');
      write(repo, 'packages/core/src/index.ts', "export {Card} from './Card';\n");
      write(repo, 'packages/core/src/Card/index.ts', "export {Card} from './Card';\n");
      write(repo, 'packages/core/src/Card/Card.tsx', 'export function Card() {}\n');
      write(repo, 'packages/core/src/Card/Card.doc.mjs', "export const docs = {\n  name: 'Card',\n};\n");
      git(repo, ['init', '-q', '-b', 'main']);
      git(repo, ['config', 'user.email', 'test@test.co']);
      git(repo, ['config', 'user.name', 'Test']);
      git(repo, ['add', '-A']);
      git(repo, ['commit', '-qm', 'base']);
      git(repo, ['worktree', 'add', '-q', '--detach', baseRoot, 'HEAD']);
      git(repo, ['checkout', '-q', '-b', 'feature']);
      git(repo, ['mv', 'packages/core/src/Card/Card.tsx', 'packages/core/src/Card/CardView.tsx']);
      write(repo, 'packages/core/src/Card/index.ts', "export {Card} from './CardView';\n");
      git(repo, ['commit', '-qam', 'rename the defining module']);
      // Only the merge base is built; its package entry does not export Card,
      // so a figure proves the defining module was measured.
      write(baseRoot, 'packages/core/dist/Card/Card.js', 'export function Card() { return 1; }\n');
      write(baseRoot, 'packages/core/dist/index.js', 'export const other = 1;\n');

      mainRecord(baseRoot, path.join(repo, 'record.json.out'), env);
      execFileSync(
        process.execPath,
        [SCRIPT, '--base', 'main', '--head', 'HEAD', '--base-record', 'record.json.out', '--output', 'base.json'],
        {cwd: repo, encoding: 'utf8', env},
      );
      const base = JSON.parse(fs.readFileSync(path.join(repo, 'base.json'), 'utf8'));
      expect(base.baseComponentSizes['core/Card'].importGzipBytes).toBeGreaterThan(0);
    } finally {
      fs.rmSync(box, {recursive: true, force: true});
    }
  });

  it('measures ESM entries by module type and reads base sizes from the merge base record', () => {
    const {box, repo, env} = fixtureBox('size');
    const baseRoot = path.join(repo, '.size-base');
    const write = (root, file, content) => {
      fs.mkdirSync(path.dirname(path.join(root, file)), {recursive: true});
      fs.writeFileSync(path.join(root, file), content);
    };
    try {
      write(repo, 'package.json', '{}');
      write(repo, '.gitignore', 'dist/\n.size-base/\n*.json.out\n');
      write(repo, 'packages/core/package.json', '{"type": "module"}\n');
      write(
        repo,
        'packages/core/src/index.ts',
        "export {Card} from './Card';\nexport {Chat, ChatComposer} from './Chat';\n",
      );
      write(
        repo,
        'packages/core/src/Chat/index.ts',
        "export {Chat} from './Chat';\nexport {ChatComposer} from './ChatComposer';\n",
      );
      write(repo, 'packages/core/src/Chat/Chat.tsx', 'export function Chat() {}\n');
      write(repo, 'packages/core/src/Chat/ChatComposer.tsx', 'export function ChatComposer() {}\n');
      write(repo, 'packages/core/src/Chat/Chat.doc.mjs', "export const docs = {\n  name: 'Chat',\n};\n");
      write(
        repo,
        'packages/core/src/Chat/ChatComposer.doc.mjs',
        "export const docs = {\n  name: 'ChatComposer',\n};\n",
      );
      write(
        repo,
        'packages/core/src/Card/index.ts',
        "export {Card} from './Card';\n",
      );
      write(
        repo,
        'packages/core/src/Card/Card.tsx',
        'export function Card() {}\n',
      );
      write(
        repo,
        'packages/core/src/Card/Card.doc.mjs',
        "export const docs = {\n  name: 'Card',\n};\n",
      );
      git(repo, ['init', '-q', '-b', 'main']);
      git(repo, ['config', 'user.email', 'test@test.co']);
      git(repo, ['config', 'user.name', 'Test']);
      git(repo, ['add', '-A']);
      git(repo, ['commit', '-qm', 'base']);
      git(repo, ['worktree', 'add', '-q', '--detach', baseRoot, 'HEAD']);
      git(repo, ['checkout', '-q', '-b', 'feature']);
      fs.appendFileSync(
        path.join(repo, 'packages/core/src/Card/Card.tsx'),
        'export const changed = true;\n',
      );
      fs.appendFileSync(
        path.join(repo, 'packages/core/src/Chat/ChatComposer.tsx'),
        'export const changed = true;\n',
      );
      git(repo, ['commit', '-qam', 'touch Card and the Chat family']);

      // Babel writes ES modules as `.js` in a "type": "module" package.
      write(baseRoot, 'packages/core/dist/Card/index.js', 'x'.repeat(100));
      write(
        baseRoot,
        'packages/core/dist/index.js',
        'export const base = 1;\n'.repeat(10),
      );
      write(repo, 'packages/core/dist/Card/index.js', 'x'.repeat(160));
      write(baseRoot, 'packages/core/dist/Card/Card.js', 'export function Card() {}\n');
      write(
        repo,
        'packages/core/dist/Card/Card.js',
        'export function Card() { return "a longer head body"; }\nexport const changed = true;\n',
      );
      write(baseRoot, 'packages/core/dist/Chat/Chat.js', 'export function Chat() {}\n');
      write(repo, 'packages/core/dist/Chat/Chat.js', 'export function Chat() {}\n');
      write(
        repo,
        'packages/core/dist/Chat/ChatComposer.js',
        'export function ChatComposer() { return "new"; }\n',
      );
      write(
        repo,
        'packages/core/dist/index.js',
        'export const head = 2;\n'.repeat(40),
      );

      mainRecord(baseRoot, path.join(repo, 'record.json.out'), env);
      execFileSync(
        process.execPath,
        [
          SCRIPT,
          '--base',
          'main',
          '--head',
          'HEAD',
          '--base-record',
          'record.json.out',
          '--output',
          'analysis.json',
        ],
        {cwd: repo, encoding: 'utf8', env},
      );
      const analysis = JSON.parse(
        fs.readFileSync(path.join(repo, 'analysis.json'), 'utf8'),
      );
      expect(analysis.componentStats.Card.esmBytes).toBe(160);
      expect(analysis.componentStats.Card.cjsBytes).toBeNull();
      expect(analysis.baseComponentStats.Card.esmBytes).toBe(100);
      // Every public component in a changed folder is sized, family folders
      // included, at head and at the merge base.
      expect(Object.keys(analysis.componentSizes).sort()).toEqual([
        'core/Card',
        'core/Chat',
        'core/ChatComposer',
      ]);
      expect(analysis.componentSizes['core/Card'].importGzipBytes).toBeGreaterThan(
        analysis.baseComponentSizes['core/Card'].importGzipBytes,
      );
      expect(analysis.componentSizes['core/ChatComposer'].importGzipBytes).toBeGreaterThan(0);
      expect(analysis.baseComponentSizes['core/ChatComposer'].importGzipBytes).toBeNull();
      const [headBundle] = analysis.bundlePackages;
      const [baseBundle] = analysis.baseBundlePackages;
      expect(headBundle.package).toBe('@astryxdesign/core');
      expect(baseBundle.package).toBe('@astryxdesign/core');
      expect(headBundle.gzipBytes).toBeGreaterThan(0);
      expect(baseBundle.gzipBytes).toBeGreaterThan(0);

      expect(analysis.baseSha).toBe(git(repo, ['rev-parse', 'main']));
      expect(analysis.baseComponentSizes['core/Chat'].importGzipBytes).toBeGreaterThan(0);

      // Without a readable record, Before stays empty rather than failing.
      const withoutRecordRun = spawnSync(
        process.execPath,
        [SCRIPT, '--base', 'main', '--head', 'HEAD', '--base-record', 'missing.json.out', '--output', 'analysis.json'],
        {cwd: repo, encoding: 'utf8', env},
      );
      expect(withoutRecordRun.status, withoutRecordRun.stderr).toBe(0);
      expect(withoutRecordRun.stderr).toContain(
        "::warning::could not read the merge base's size record: ENOENT",
      );
      const withoutRecord = JSON.parse(fs.readFileSync(path.join(repo, 'analysis.json'), 'utf8'));
      expect(withoutRecord.baseComponentSizes).toBeUndefined();
      expect(withoutRecord.componentSizes['core/Card'].importGzipBytes).toBeGreaterThan(0);
    } finally {
      fs.rmSync(box, {recursive: true, force: true});
    }
  });
});

// An oracle over this repository: every Core component a story can own is one
// of the components its folder's affected set hands RTL, found here by
// reading the barrels independently of analyze-pr (spec:AST-030 FR13).
describe('analyze-pr folder membership oracle', () => {
  const require = createRequire(import.meta.url);
  const {folderComponents} = require('./analyze-pr.js');
  const {
    COMPONENT_PACKAGES,
    nestedPackageComponentNames,
  } = require('../../scripts/component-packages.cjs');
  const repoRoot = path.resolve(SCRIPTS_DIR, '../..');
  const core = COMPONENT_PACKAGES.find(pkg => pkg.name === 'core');
  const src = path.join(repoRoot, core.src);
  const canonical = new Set(nestedPackageComponentNames(repoRoot, core));

  // The names a module exports, following its re-exports within its folder.
  const exportedNames = (file, folder, seen = new Set()) => {
    if (seen.has(file) || !fs.existsSync(file)) return [];
    seen.add(file);
    const text = fs.readFileSync(file, 'utf8');
    const names = [];
    for (const [, list, from] of text.matchAll(
      /export\s*\{([^}]*)\}\s*(?:from\s*['"]([^'"]+)['"])?/g,
    )) {
      // A re-export from another folder belongs to that folder.
      if (
        from != null &&
        !path.resolve(path.dirname(file), from).startsWith(folder + path.sep)
      )
        continue;
      for (const part of list.split(',')) {
        const name = part
          .replace(/^\s*type\s+/, '')
          .split(/\s+as\s+/)
          .pop()
          ?.trim();
        if (name) names.push(name);
      }
    }
    for (const [, name] of text.matchAll(
      /export\s+(?:declare\s+)?(?:function|const|class)\s+([A-Z]\w*)/g,
    )) {
      names.push(name);
    }
    for (const [, target] of text.matchAll(
      /export\s*\*\s*from\s*['"](\.[^'"]+)['"]/g,
    )) {
      const base = path
        .resolve(path.dirname(file), target)
        .replace(/\.js$/, '');
      if (!base.startsWith(folder + path.sep)) continue;
      const next = ['.ts', '.tsx', '/index.ts', '/index.tsx']
        .map(ext => base + ext)
        .find(fs.existsSync);
      if (next) names.push(...exportedNames(next, folder, seen));
    }
    return names;
  };
  // Every Core folder with a barrel of its own, whether the package barrel
  // names it directly or reaches it through another folder (Code via
  // CodeBlock).
  const folders = fs
    .readdirSync(src, {withFileTypes: true})
    .filter(
      entry =>
        entry.isDirectory() &&
        fs.existsSync(path.join(src, entry.name, 'index.ts')),
    )
    .map(entry => entry.name);

  it('finds Core folders to check', () => {
    expect(folders.length).toBeGreaterThan(50);
  });

  it('hands RTL every canonical component each Core folder exports, family members included', () => {
    const missing = [];
    for (const folder of folders) {
      const expected = exportedNames(
        path.join(src, folder, 'index.ts'),
        path.join(src, folder),
      ).filter(name => canonical.has(name));
      const actual = new Set(folderComponents(core, folder, repoRoot));
      for (const name of expected)
        if (!actual.has(name)) missing.push(`${folder}/${name}`);
    }
    expect(missing).toEqual([]);
  });

  it('places every canonical Core component in some folder', () => {
    const placed = new Set(
      folders.flatMap(folder => folderComponents(core, folder, repoRoot)),
    );
    expect([...canonical].filter(name => !placed.has(name))).toEqual([]);
  });

  it('lists the members CodeBunny found skipped (FieldLabel in Field, DrawerHeader in Drawer)', () => {
    const owners = folders.flatMap(folder =>
      folderComponents(core, folder, repoRoot),
    );
    for (const name of ['FieldLabel', 'DrawerHeader', 'AvatarStatusDot']) {
      if (canonical.has(name)) expect(owners).toContain(name);
    }
  });
});

describe('analyze-pr shallow-clone recovery output', () => {
  it("names git's failed three-dot diff once, in the warning's detail", () => {
    const {base, clone} = buildFixture();
    try {
      const run = spawnSync(
        process.execPath,
        [SCRIPT, '--base', 'origin/main', '--head', 'HEAD', '--output', 'analysis.json'],
        {cwd: clone, encoding: 'utf8'},
      );
      expect(run.status, run.stderr).toBe(0);
      const warning = run.stderr.indexOf(
        '::warning::three-dot diff origin/main...HEAD failed - attempting to deepen the clone and retry',
      );
      const fatal = "fatal: ambiguous argument 'origin/main...HEAD'";
      expect(warning, run.stderr).toBeGreaterThanOrEqual(0);
      expect(run.stderr.split(fatal).length - 1, run.stderr).toBe(1);
      expect(run.stderr.indexOf(fatal)).toBeGreaterThan(warning);
    } finally {
      fs.rmSync(base, {recursive: true, force: true});
    }
  }, 60_000);

  it("names git's failed two-dot diff once, in the error, when no step finds the base", () => {
    const {base, clone} = buildFixture();
    try {
      // No such branch upstream, so the deepen and the two-dot diff fail too.
      const run = spawnSync(
        process.execPath,
        [SCRIPT, '--base', 'origin/no-such-branch', '--head', 'HEAD', '--output', 'analysis.json'],
        {cwd: clone, encoding: 'utf8'},
      );
      expect(run.status, run.stderr).toBe(1);
      const error = run.stderr.indexOf(
        '::error::git diff origin/no-such-branch..HEAD failed',
      );
      const fatal = "fatal: ambiguous argument 'origin/no-such-branch..HEAD'";
      expect(error, run.stderr).toBeGreaterThanOrEqual(0);
      expect(run.stderr.split(fatal).length - 1, run.stderr).toBe(1);
      expect(run.stderr.indexOf(fatal)).toBeGreaterThan(error);
    } finally {
      fs.rmSync(base, {recursive: true, force: true});
    }
  }, 60_000);
});
