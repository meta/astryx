// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Swatch tags in docs, read end to end through a project: every read
 * shows a tag as the token's color in the tag's mode, a read with
 * `{swatches: true}` keeps it as written at every depth and through a token
 * reference, literal places show it as written, search finds the value, and
 * the checks report a problem tag at each severity.
 *
 * The expected colors are the neutral theme's values as the Astryx design
 * guidance lists them, written by hand.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import {afterEach, beforeEach, describe, expect, it} from 'vitest';
import {docs} from './docs.mjs';
import {search} from '../search/search.mjs';
import {codeTerms} from '../search/_doc-text.mjs';
import {gatherDocs} from '../search/_gather-docs.mjs';
import {runCli} from '../../test-utils/run-cli.mjs';
import {REPO_ROOT} from '../../test-utils/repo-root.mjs';
import {findDocCommands} from '../../foundation/discovery/runner-commands.mjs';
import {addCliDocRoot} from '../../foundation/discovery/name-roots.mjs';
import {
  SWATCH_TAGS_CLI,
  swatchTagsCliProblem,
} from '../../foundation/integrations/cli-requirement.mjs';

const SLOW = 60_000;

const PRIMARY_LIGHT = '{@swatch --color-text-primary light}';
const BORDER_DARK = '{@swatch --color-border dark}';
const GRAY_DARK = '{@swatch --color-data-gray-1 dark}';

/** A guide with a tag in each place a tag renders and each literal place. */
const SWATCHES = {
  type: 'generic',
  name: 'swatch-guide',
  title: `Swatches ${PRIMARY_LIGHT}`,
  description: `Colors ${PRIMARY_LIGHT}.`,
  sections: [
    {
      id: 'colors',
      title: 'Colors',
      content: [
        {type: 'prose', text: `Text is ${PRIMARY_LIGHT} on light.`},
        {type: 'heading', level: 3, text: `Heading ${PRIMARY_LIGHT}`},
        {type: 'list', style: 'unordered', items: [`Lines ${BORDER_DARK}`]},
        {
          type: 'table',
          headers: ['Element', 'Dark mode'],
          rows: [
            ['Grid lines', BORDER_DARK],
            ['Bars', `${GRAY_DARK} Fill, ${BORDER_DARK} outline`],
          ],
        },
        {
          type: 'prose',
          text: 'Write `{@swatch --color-border light}` or {@@swatch --color-border light}.',
        },
        {type: 'code', lang: 'tsx', code: `const tag = '${PRIMARY_LIGHT}';`},
      ],
    },
  ],
};

/** SWATCHES' section as a default read shows it, written by hand. */
const SWATCHES_AS_VALUES = [
  {type: 'prose', text: 'Text is #000000 on light.'},
  {type: 'heading', level: 3, text: `Heading ${PRIMARY_LIGHT}`},
  {type: 'list', style: 'unordered', items: ['Lines #FFFFFF1A']},
  {
    type: 'table',
    headers: ['Element', 'Dark mode'],
    rows: [
      ['Grid lines', '#FFFFFF1A'],
      ['Bars', '#F2F4F6 Fill, #FFFFFF1A outline'],
    ],
  },
  {
    type: 'prose',
    text: 'Write `{@swatch --color-border light}` or {@swatch --color-border light}.',
  },
  {type: 'code', lang: 'tsx', code: `const tag = '${PRIMARY_LIGHT}';`},
];

/** SWATCHES' section as a read with `{swatches: true}` shows it. */
const SWATCHES_KEPT = [
  {type: 'prose', text: `Text is ${PRIMARY_LIGHT} on light.`},
  {type: 'heading', level: 3, text: `Heading ${PRIMARY_LIGHT}`},
  {type: 'list', style: 'unordered', items: [`Lines ${BORDER_DARK}`]},
  {
    type: 'table',
    headers: ['Element', 'Dark mode'],
    rows: [
      ['Grid lines', BORDER_DARK],
      ['Bars', `${GRAY_DARK} Fill, ${BORDER_DARK} outline`],
    ],
  },
  {
    type: 'prose',
    text: 'Write `{@swatch --color-border light}` or {@@swatch --color-border light}.',
  },
  {type: 'code', lang: 'tsx', code: `const tag = '${PRIMARY_LIGHT}';`},
];

/** @type {string} */
let tmpDir;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(REPO_ROOT, '.astryx-swatches-test-'));
});

afterEach(() => {
  fs.rmSync(tmpDir, {recursive: true, force: true});
});

/**
 * A consumer project configuring packages that ship docs.
 * @param {Record<string, Record<string, object | string>>} packages package
 *   name -> doc file name -> doc, or a module's source text
 * @param {string} [cliRange] each package's @astryxdesign/cli peer range
 * @returns {Record<string, string>} package name -> its folder
 */
function scaffold(packages, cliRange = `>=${SWATCH_TAGS_CLI}`) {
  fs.writeFileSync(path.join(tmpDir, 'package.json'), '{"name": "consumer"}\n');
  fs.writeFileSync(
    path.join(tmpDir, 'astryx.config.mjs'),
    `export default {integrations: ${JSON.stringify(Object.keys(packages))}};\n`,
  );
  /** @type {Record<string, string>} */
  const dirs = {};
  for (const [name, files] of Object.entries(packages)) {
    const dir = path.join(tmpDir, 'node_modules', ...name.split('/'));
    dirs[name] = dir;
    fs.mkdirSync(path.join(dir, 'docs'), {recursive: true});
    fs.writeFileSync(
      path.join(dir, 'package.json'),
      JSON.stringify({
        name,
        version: '1.0.0',
        peerDependencies: {'@astryxdesign/cli': cliRange},
      }),
    );
    fs.writeFileSync(
      path.join(dir, 'astryx.integration.mjs'),
      "export default {docs: './docs'};\n",
    );
    // A package under the @cli-stand-in scope stands in for the CLI's docs,
    // the only docs that may hold images.
    if (name.startsWith('@cli-stand-in/')) {
      addCliDocRoot(path.join(dir, 'docs'));
    }
    for (const [file, doc] of Object.entries(files)) {
      fs.writeFileSync(
        path.join(dir, 'docs', file),
        typeof doc === 'string'
          ? doc
          : `export const docs = ${JSON.stringify(doc, null, 2)};\n`,
      );
    }
  }
  return dirs;
}

/**
 * @param {string} topic
 * @param {string | undefined} section
 * @param {object} [options]
 * @returns {Promise<any>}
 */
async function read(topic, section, options = {}) {
  return (
    await docs(topic, section, /** @type {any} */ ({cwd: tmpDir, ...options}))
  ).data;
}

describe('a default read', () => {
  it(
    'shows each tag as its value, and literal places as written',
    async () => {
      scaffold({'@acme/kit': {'swatch-guide.doc.mjs': SWATCHES}});
      const doc = await read('swatch-guide', undefined);
      expect(doc.sections[0].content).toEqual(SWATCHES_AS_VALUES);
      expect(doc.title).toBe(SWATCHES.title);
      expect(doc.description).toBe(SWATCHES.description);
      expect((await read('swatch-guide', 'colors')).content).toEqual(
        SWATCHES_AS_VALUES,
      );
      expect(
        (await read('swatch-guide', 'colors', {swatches: false})).content,
      ).toEqual(SWATCHES_AS_VALUES);
    },
    SLOW,
  );

  it(
    'prints the values in a terminal read and in --json',
    async () => {
      scaffold({'@acme/kit': {'swatch-guide.doc.mjs': SWATCHES}});
      const text = await runCli(['docs', 'swatch-guide', '--full'], tmpDir);
      expect(text.status).toBe(0);
      expect(text.stdout).toContain('Text is #000000 on light.');
      expect(text.stdout).toContain('#F2F4F6 Fill, #FFFFFF1A outline');
      expect(text.stdout).not.toContain('{@swatch --color-data-gray-1');
      const json = await runCli(['docs', 'swatch-guide', '--json'], tmpDir);
      expect(json.status).toBe(0);
      expect(JSON.parse(json.stdout).data.sections[0].content).toEqual(
        SWATCHES_AS_VALUES,
      );
    },
    SLOW,
  );
});

describe('a read with swatches: true', () => {
  it(
    'keeps each tag and each escaped tag as written',
    async () => {
      scaffold({'@acme/kit': {'swatch-guide.doc.mjs': SWATCHES}});
      expect(
        (await read('swatch-guide', undefined, {swatches: true})).sections[0]
          .content,
      ).toEqual(SWATCHES_KEPT);
      expect(
        (await read('swatch-guide', 'colors', {swatches: true})).content,
      ).toEqual(SWATCHES_KEPT);
    },
    SLOW,
  );
});

/**
 * A translation module's source.
 * @param {string} name the export, docsZh or docsDense
 * @param {object} translation
 */
const overlay = (name, translation) =>
  `export const ${name} = ${JSON.stringify(translation, null, 2)};\n`;

describe('a translation', () => {
  it(
    'renders its own tags in a --zh and a --dense read',
    async () => {
      scaffold({
        '@acme/kit': {
          'swatch-guide.doc.mjs': SWATCHES,
          'swatch-guide.doc.zh.mjs': overlay('docsZh', {
            sections: [
              {
                section: 'Colors',
                title: '颜色',
                content: [{type: 'prose', text: `文字 ${PRIMARY_LIGHT}`}],
              },
            ],
          }),
          'swatch-guide.doc.dense.mjs': overlay('docsDense', {
            sections: [
              {
                section: 'Colors',
                content: [{type: 'prose', text: `Text ${BORDER_DARK}`}],
              },
            ],
          }),
        },
      });
      const zh = await read('swatch-guide', 'colors', {zh: true});
      expect(zh.content[0].text).toBe('文字 #000000');
      const dense = await read('swatch-guide', 'colors', {dense: true});
      expect(dense.content[0].text).toBe('Text #FFFFFF1A');
    },
    SLOW,
  );
});

/** A root namespace, a nested one inside it, and a guide in each. */
const TREE = {
  'swatches.doc.mjs': {
    type: 'namespace',
    name: 'swatches',
    title: 'Swatches',
    summary: 'Guides with swatches.',
    slots: {
      items: {title: 'Items', accepts: {kinds: ['generic', 'namespace']}},
    },
  },
  'swatches-nested.doc.mjs': {
    type: 'namespace',
    name: 'swatches-nested',
    title: 'Nested swatches',
    summary: 'A nested namespace.',
    placement: {parent: 'namespace:swatches', slot: 'items'},
    slots: {guides: {title: 'Guides', accepts: {kinds: ['generic']}}},
  },
  'swatch-guide.doc.mjs': {
    ...SWATCHES,
    placement: {parent: 'namespace:swatches', slot: 'items', order: 1},
  },
  'swatch-deep.doc.mjs': {
    ...SWATCHES,
    name: 'swatch-deep',
    title: 'Deep swatches',
    placement: {parent: 'namespace:swatches-nested', slot: 'guides'},
  },
};

/**
 * Every section a depth read returns, at any depth.
 * @param {any} node
 * @returns {any[]}
 */
function sectionsBelow(node) {
  /** @type {any[]} */
  const out = [];
  for (const slot of node.slots ?? []) {
    for (const child of slot.children) {
      out.push(...(child.sections ?? []), ...sectionsBelow(child));
    }
  }
  return out;
}

describe('a depth read of a namespace', () => {
  it(
    'shows values by default and keeps tags with swatches: true, at every depth',
    async () => {
      scaffold({'@acme/kit': TREE});
      const shown = await read('swatches', undefined, {
        depth: 'all',
        detail: 'full',
      });
      expect(sectionsBelow(shown).map(section => section.content)).toEqual([
        SWATCHES_AS_VALUES,
        SWATCHES_AS_VALUES,
      ]);
      const kept = await read('swatches', undefined, {
        depth: 'all',
        detail: 'full',
        swatches: true,
      });
      expect(sectionsBelow(kept).map(section => section.content)).toEqual([
        SWATCHES_KEPT,
        SWATCHES_KEPT,
      ]);
      const nested = await read('swatches/swatches-nested', undefined, {
        depth: 'all',
        detail: 'full',
        swatches: true,
      });
      expect(sectionsBelow(nested).map(section => section.content)).toEqual([
        SWATCHES_KEPT,
      ]);
    },
    SLOW,
  );
});

describe('a token reference to a section with tags', () => {
  it(
    'brings the tags, as values by default and as written with swatches: true',
    async () => {
      scaffold({
        '@acme/kit': {
          'swatch-guide.doc.mjs': SWATCHES,
          'swatch-includes.doc.mjs': {
            type: 'generic',
            name: 'swatch-includes',
            title: 'Includes',
            description: 'Includes the colors.',
            sections: [
              {
                id: 'included',
                title: 'Included',
                content: [
                  {type: 'token-ref', topic: 'swatch-guide', section: 'colors'},
                ],
              },
            ],
          },
        },
      });
      expect((await read('swatch-includes', 'included')).content).toEqual(
        SWATCHES_AS_VALUES,
      );
      expect(
        (await read('swatch-includes', 'included', {swatches: true})).content,
      ).toEqual(SWATCHES_KEPT);
    },
    SLOW,
  );
});

/**
 * A guide whose prose, list item, table cell, and table header each name
 * their own color.
 */
const SEARCHED = {
  type: 'generic',
  name: 'swatch-search',
  title: 'Searched swatches',
  description: 'A guide with one color in each place a tag renders.',
  sections: [
    {
      id: 'colors',
      title: 'Colors',
      content: [
        {type: 'prose', text: 'Fill {@swatch --color-data-yellow-1 light}.'},
        {
          type: 'list',
          style: 'unordered',
          items: ['Label {@swatch --color-data-neutral light}'],
        },
        {
          type: 'table',
          headers: ['Element', 'Over {@swatch --color-data-purple-2 light}'],
          rows: [['Bars', '{@swatch --color-data-gray-1 dark}']],
        },
      ],
    },
  ],
};

describe('search', () => {
  // Search reads `#F2F4F6` typed with its `#` the same way whether a doc
  // writes the value or a tag stands for it, so each query is the hex.
  for (const [place, query] of [
    ['prose', 'FDF6BA'],
    ['a list item', '8494A3'],
    ['a table cell', 'F2F4F6'],
    ['a table header', 'B3B0FE'],
  ]) {
    it(
      `finds a section by the value a tag in ${place} stands for`,
      async () => {
        scaffold({'@acme/kit': {'swatch-search.doc.mjs': SEARCHED}});
        const found = await search(query, {cwd: tmpDir, type: 'doc'});
        expect(JSON.stringify(found)).toContain('swatch-search');
      },
      SLOW,
    );
  }
});

/** A guide with one valid tag and one problem tag. */
const MISTAKE = {
  type: 'generic',
  name: 'swatch-mistake',
  title: 'Mistake',
  description: 'A guide with a problem tag.',
  sections: [
    {
      id: 'colors',
      title: 'Colors',
      content: [
        {
          type: 'prose',
          text: `Fine ${PRIMARY_LIGHT}, wrong {@swatch --color-text-primry light}.`,
        },
        {type: 'heading', level: 3, text: 'Literal {@swatch --nope dim}'},
      ],
    },
  ],
};

/** A translation of SWATCHES whose only tag is a problem tag. */
const MISTAKEN_ZH = overlay('docsZh', {
  sections: [
    {
      section: 'Colors',
      content: [
        {type: 'prose', text: '文字 {@swatch --color-text-primry light}'},
      ],
    },
  ],
});

describe('a problem tag', () => {
  it(
    "in a translation that does not load leaves the base doc's link problems reported",
    async () => {
      scaffold({
        '@acme/kit': {
          'swatch-links.doc.mjs': {
            type: 'generic',
            name: 'swatch-links',
            title: 'Links',
            description: 'A guide with a broken link.',
            sections: [
              {
                id: 'colors',
                title: 'Colors',
                content: [{type: 'prose', text: 'See {@link nowhere-at-all}.'}],
              },
            ],
          },
          'swatch-links.doc.zh.mjs': 'export const docsZh = {;\n',
        },
      });
      const doctor = await runCli(
        ['doctor', 'integration', 'docs', '@acme/kit'],
        tmpDir,
      );
      expect(doctor.stdout + doctor.stderr).toContain('nowhere-at-all');
    },
    SLOW,
  );

  it(
    'in a translation warns in doctor and doctor integration docs, and is a doc_token note in integration check',
    async () => {
      const dirs = scaffold({
        '@acme/kit': {
          'swatch-guide.doc.mjs': SWATCHES,
          'swatch-guide.doc.zh.mjs': MISTAKEN_ZH,
        },
      });
      const doctor = await runCli(['doctor', '--json'], tmpDir);
      const warned = JSON.parse(doctor.stdout).data.checks.find(
        (/** @type {any} */ check) =>
          typeof check.message === 'string' &&
          check.message.includes('--color-text-primry'),
      );
      expect(warned?.status).toBe('warn');
      expect(warned.message).toContain('zh translation');
      const integration = await runCli(
        ['doctor', 'integration', 'docs', '@acme/kit'],
        tmpDir,
      );
      expect(integration.stdout + integration.stderr).toContain(
        '--color-text-primry',
      );
      const found = await findDocCommands({
        records: [
          {
            name: 'swatch-guide',
            path: path.join(dirs['@acme/kit'], 'docs', 'swatch-guide.doc.mjs'),
          },
        ],
      });
      const notes = found.filter(each => each.code === 'doc_token');
      expect(notes.map(each => each.command)).toEqual([
        '{@swatch --color-text-primry light}',
      ]);
      expect(notes[0].file).toMatch(/swatch-guide\.doc\.zh\.mjs$/);
    },
    SLOW,
  );

  it(
    'reads as written, and the project doctor warns without failing',
    async () => {
      scaffold({'@acme/kit': {'swatch-mistake.doc.mjs': MISTAKE}});
      expect((await read('swatch-mistake', 'colors')).content[0].text).toBe(
        'Fine #000000, wrong {@swatch --color-text-primry light}.',
      );
      const doctor = await runCli(['doctor', '--json'], tmpDir);
      const checks = JSON.parse(doctor.stdout).data.checks;
      const tree = checks.find(
        (/** @type {any} */ check) =>
          typeof check.message === 'string' &&
          check.message.includes('--color-text-primry'),
      );
      expect(tree?.status).toBe('warn');
      expect(tree.message).toContain('is not a color token');
      expect(tree.message).not.toContain('--nope');
    },
    SLOW,
  );

  it(
    'warns in doctor integration docs, and is a doc_token note in integration check',
    async () => {
      const dirs = scaffold({'@acme/kit': {'swatch-mistake.doc.mjs': MISTAKE}});
      const doctor = await runCli(
        ['doctor', 'integration', 'docs', '@acme/kit'],
        tmpDir,
      );
      expect(doctor.stdout + doctor.stderr).toContain('--color-text-primry');
      expect(doctor.status).toBe(0);
      const found = await findDocCommands({
        records: [
          {
            name: 'swatch-mistake',
            path: path.join(
              dirs['@acme/kit'],
              'docs',
              'swatch-mistake.doc.mjs',
            ),
          },
        ],
      });
      expect(
        found
          .filter(each => each.code === 'doc_token')
          .map(each => each.command),
      ).toEqual(['{@swatch --color-text-primry light}']);
    },
    SLOW,
  );
});

/** A guide whose section summaries start with a tag and an escaped tag. */
const SUMMARIES = {
  type: 'generic',
  name: 'swatch-summaries',
  title: 'Summaries',
  description: 'Section summaries with swatch tags.',
  sections: [
    {
      id: 'grid',
      title: 'Grid',
      content: [
        {type: 'prose', text: `Grid lines are ${BORDER_DARK} in dark mode.`},
      ],
    },
    {
      id: 'escape',
      title: 'Escape',
      content: [
        {
          type: 'prose',
          text: 'Write {@@swatch --color-border light} for a tag.',
        },
      ],
    },
  ],
};

describe('a section summary', () => {
  it(
    'shows a tag as its value in an --index read',
    async () => {
      scaffold({'@acme/kit': {'swatch-summaries.doc.mjs': SUMMARIES}});
      const index = await read('swatch-summaries', undefined, {index: true});
      expect(
        index.sections.map((/** @type {any} */ entry) => entry.summary),
      ).toEqual([
        'Grid lines are #FFFFFF1A in dark mode.',
        'Write {@swatch --color-border light} for a tag.',
      ]);
    },
    SLOW,
  );

  it(
    'keeps a tag as written in an --index read with swatches: true',
    async () => {
      scaffold({'@acme/kit': {'swatch-summaries.doc.mjs': SUMMARIES}});
      const index = await read('swatch-summaries', undefined, {
        index: true,
        swatches: true,
      });
      expect(
        index.sections.map((/** @type {any} */ entry) => entry.summary),
      ).toEqual([
        `Grid lines are ${BORDER_DARK} in dark mode.`,
        'Write {@@swatch --color-border light} for a tag.',
      ]);
    },
    SLOW,
  );

  it(
    'shows a tag as its value in a search hit',
    async () => {
      scaffold({'@acme/kit': {'swatch-summaries.doc.mjs': SUMMARIES}});
      const found = JSON.stringify(
        await search('grid lines', {cwd: tmpDir, type: 'doc'}),
      );
      expect(found).toContain('Grid lines are #FFFFFF1A in dark mode.');
      expect(found).not.toContain(BORDER_DARK);
    },
    SLOW,
  );
});

/** A guide whose code spans write escaped tags. */
const ESCAPES = {
  type: 'generic',
  name: 'swatch-escapes',
  title: 'Escapes',
  description: 'Code spans with escaped swatch tags.',
  sections: [
    {
      id: 'one',
      title: 'One',
      content: [{type: 'prose', text: 'Write `{@@swatch}` for a tag.'}],
    },
    {
      id: 'two',
      title: 'Two',
      content: [{type: 'prose', text: 'Write `{@@@swatch}` for an escape.'}],
    },
  ],
};

describe('a search keyword from a code span', () => {
  it(
    "shows a topic section's escaped tag with one @ fewer, as the code span does",
    async () => {
      scaffold({'@acme/kit': {'swatch-escapes.doc.mjs': ESCAPES}});
      const keywords = (await gatherDocs(tmpDir))
        .filter(each => each._topic === 'swatch-escapes' && each._section)
        .flatMap(each => each.keywords);
      expect(keywords).toContain('{@swatch}');
      expect(keywords).toContain('{@@swatch}');
      expect(keywords).not.toContain('{@@@swatch}');
    },
    SLOW,
  );

  it('keeps a code span as written: content a typed read already unescaped', () => {
    expect(
      codeTerms({content: [{type: 'prose', text: 'Write `{@@swatch}`.'}]}),
    ).toEqual(['{@@swatch}']);
  });
});

describe('a typed doc', () => {
  it(
    'shows an escaped tag with one @ fewer',
    async () => {
      scaffold({});
      const result = await runCli(['docs', 'cli/api/functions/docs'], tmpDir);
      expect(result.stdout).toContain('({@swatch <token> <mode>})');
      expect(result.stdout).not.toContain('{@@swatch');
    },
    SLOW,
  );

  it(
    'keeps an escaped tag as written with swatches: true',
    async () => {
      scaffold({});
      const shown = JSON.stringify(
        await read('cli/api/functions/docs', undefined),
      );
      expect(shown).toContain('({@swatch <token> <mode>})');
      expect(shown).not.toContain('{@@swatch');
      const kept = JSON.stringify(
        await read('cli/api/functions/docs', undefined, {swatches: true}),
      );
      expect(kept).toContain('({@@swatch <token> <mode>})');
    },
    SLOW,
  );
});

/** A CLI doc with a tag in an image's caption and in an item's text. */
const PICTURED = {
  type: 'generic',
  name: 'swatch-pictured',
  title: 'Pictured',
  description: 'Swatch tags beside images.',
  sections: [
    {
      id: 'colors',
      title: 'Colors',
      content: [
        {
          type: 'image',
          src: 'swatch-pictured/grid.png',
          alt: 'Grid lines behind four bars.',
          caption: `Grid lines are ${BORDER_DARK}, bars {@swatch --color-data-categorical-blue light}.`,
        },
        {
          type: 'list',
          style: 'do',
          items: [
            {
              text: `Draw text in ${PRIMARY_LIGHT}.`,
              image: {
                src: 'swatch-pictured/text-do.png',
                alt: 'Dark text on a light page.',
              },
            },
          ],
        },
      ],
    },
  ],
};

describe('a tag beside an image', () => {
  it(
    "reads as its value in a caption and an item's text, with images read as text or kept",
    async () => {
      scaffold({'@cli-stand-in/kit': {'swatch-pictured.doc.mjs': PICTURED}});
      expect((await read('swatch-pictured', 'colors')).content).toEqual([
        {type: 'prose', text: 'Image: Grid lines behind four bars.'},
        {type: 'prose', text: 'Grid lines are #FFFFFF1A, bars #0171E3.'},
        {
          type: 'list',
          style: 'do',
          items: ['Draw text in #000000. (Image: Dark text on a light page.)'],
        },
      ]);
      const kept = (await read('swatch-pictured', 'colors', {images: true}))
        .content;
      expect(kept[0]).toMatchObject({
        type: 'image',
        caption: 'Grid lines are #FFFFFF1A, bars #0171E3.',
      });
      expect(kept[1].items[0]).toMatchObject({text: 'Draw text in #000000.'});
    },
    SLOW,
  );

  it(
    'keeps the images and the tags as written with images: true and swatches: true',
    async () => {
      scaffold({'@cli-stand-in/kit': {'swatch-pictured.doc.mjs': PICTURED}});
      const both = (
        await read('swatch-pictured', 'colors', {images: true, swatches: true})
      ).content;
      expect(both[0]).toMatchObject({
        type: 'image',
        alt: 'Grid lines behind four bars.',
        caption: PICTURED.sections[0].content[0].caption,
      });
      expect(both[1].items[0]).toMatchObject({
        text: `Draw text in ${PRIMARY_LIGHT}.`,
        image: {alt: 'Dark text on a light page.'},
      });
    },
    SLOW,
  );

  it(
    'is found by its value in a caption',
    async () => {
      scaffold({'@cli-stand-in/kit': {'swatch-pictured.doc.mjs': PICTURED}});
      const found = await search('0171E3', {cwd: tmpDir, type: 'doc'});
      expect(JSON.stringify(found)).toContain('swatch-pictured');
    },
    SLOW,
  );

  it(
    'in an alt fails to load',
    async () => {
      const content = structuredClone(PICTURED.sections[0].content);
      content[0].alt = `Grid lines in ${BORDER_DARK}.`;
      scaffold({
        '@cli-stand-in/kit': {
          'swatch-pictured.doc.mjs': {
            ...PICTURED,
            sections: [{...PICTURED.sections[0], content}],
          },
        },
      });
      const doctor = await runCli(
        ['doctor', 'integration', 'docs', '@cli-stand-in/kit'],
        tmpDir,
      );
      expect(doctor.stdout + doctor.stderr).toContain(
        '.alt: holds a {@link} target or a doc token',
      );
      expect(doctor.status).not.toBe(0);
      await expect(read('swatch-pictured', 'colors')).rejects.toThrow(
        /Unknown topic "swatch-pictured"/,
      );
    },
    SLOW,
  );
});

describe('the CLI an integration with tags needs', () => {
  it('names a peer range that admits a CLI before the one that renders tags', () => {
    expect(
      swatchTagsCliProblem({
        name: '@acme/kit',
        peerDependencies: {'@astryxdesign/cli': '>=0.7.4'},
      }),
    ).toContain('writes swatch tags');
    expect(
      swatchTagsCliProblem({
        name: '@acme/kit',
        peerDependencies: {'@astryxdesign/cli': `>=${SWATCH_TAGS_CLI}`},
      }),
    ).toBeNull();
  });
});
