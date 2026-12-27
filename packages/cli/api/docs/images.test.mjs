// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Images in the docs the CLI ships: an image block, and the image of a
 * do or dont item. A default read returns every image as its text; a read
 * with `{images: true}` returns the images with site paths, at any depth. A
 * translation replaces only an image's text, and is checked again as it
 * reads. A token reference brings the images of the section it includes. An
 * integration's own doc authors no image.
 *
 * Only a doc under the CLI's own docs folder may hold an image. These tests
 * name a package's docs folder as one the CLI ships (`addCliDocRoot`), so the
 * reads can be driven end to end through a project, as other docs tests drive
 * them.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import {afterEach, beforeEach, describe, expect, it} from 'vitest';
import {docs} from './docs.mjs';
import {search} from '../search/search.mjs';
import {runCli} from '../../test-utils/run-cli.mjs';
import {REPO_ROOT} from '../../test-utils/repo-root.mjs';
import {addCliDocRoot} from '../../foundation/discovery/name-roots.mjs';

const SLOW = 60_000;

/** A topic with every form of image. */
const PICTURES = {
  type: 'generic',
  name: 'pics-guide',
  title: 'Pictures',
  description: 'A guide with pictures.',
  sections: [
    {
      id: 'chart',
      title: 'Read the chart',
      content: [
        {type: 'prose', text: 'A bar chart compares values.'},
        {
          type: 'image',
          src: 'pics-guide/bars@2x.png',
          darkSrc: 'pics-guide/bars@2x.dark.png',
          alt: 'Four bars rise from left to right.',
          caption: 'Read it with {@link @astryxdesign/cli:command:doctor}.',
        },
        {type: 'image', src: 'pics-guide/rule.png', decorative: true},
      ],
    },
    {
      id: 'guidance',
      title: 'Guidance',
      content: [
        {
          type: 'list',
          style: 'do',
          items: [
            'Start the axis at zero.',
            {
              text: 'Label each bar.',
              image: {
                src: 'pics-guide/label-do.png',
                alt: 'Each bar has a label.',
              },
            },
          ],
        },
        {
          type: 'list',
          style: 'dont',
          items: [
            {
              text: 'Rely on color alone.',
              image: {
                src: 'pics-guide/color-dont.png',
                alt: 'Only color tells the bars apart.',
              },
            },
            {
              text: 'Add a frame.',
              image: {src: 'pics-guide/frame-dont.png', decorative: true},
            },
          ],
        },
      ],
    },
  ],
};

/** The default read's text for PICTURES' sections, written by hand. */
const PICTURES_AS_TEXT = {
  chart: [
    {type: 'prose', text: 'A bar chart compares values.'},
    {type: 'prose', text: 'Image: Four bars rise from left to right.'},
    {type: 'prose', text: 'Read it with `astryx docs cli/commands/doctor`.'},
  ],
  guidance: [
    {
      type: 'list',
      style: 'do',
      items: [
        'Start the axis at zero.',
        'Label each bar. (Image: Each bar has a label.)',
      ],
    },
    {
      type: 'list',
      style: 'dont',
      items: [
        'Rely on color alone. (Image: Only color tells the bars apart.)',
        'Add a frame.',
      ],
    },
  ],
};

/** @type {string} */
let tmpDir;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(REPO_ROOT, '.astryx-images-test-'));
});

afterEach(() => {
  fs.rmSync(tmpDir, {recursive: true, force: true});
});

/**
 * A consumer project configuring packages that ship docs.
 * @param {Record<string, Record<string, object | string>>} packages package
 *   name -> doc file name -> doc, or a module's source text
 * @returns {Record<string, string>} package name -> its folder
 */
function scaffold(packages) {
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
        peerDependencies: {'@astryxdesign/cli': '>=0.7.0'},
      }),
    );
    fs.writeFileSync(
      path.join(dir, 'astryx.integration.mjs'),
      "export default {docs: './docs'};\n",
    );
    // A package under the @cli-stand-in scope stands in for the CLI's docs.
    if (name.startsWith('@cli-stand-in/'))
      addCliDocRoot(path.join(dir, 'docs'));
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

/**
 * @param {any} section
 * @returns {any[]}
 */
const contentOf = section => section.content;

describe('a default read', () => {
  it(
    'returns each image as its text, in the released block kinds',
    async () => {
      scaffold({'@cli-stand-in/pics': {'pics-guide.doc.mjs': PICTURES}});
      const doc = await read('pics-guide', undefined);
      expect(doc.sections.map(contentOf)).toEqual([
        PICTURES_AS_TEXT.chart,
        PICTURES_AS_TEXT.guidance,
      ]);
      const kinds = doc.sections.flatMap(contentOf).map(block => block.type);
      expect(kinds).not.toContain('image');
      const items = doc.sections
        .flatMap(contentOf)
        .filter(block => block.type === 'list')
        .flatMap(block => block.items);
      expect(items.every(item => typeof item === 'string')).toBe(true);
    },
    SLOW,
  );

  it(
    'returns a section read the same way',
    async () => {
      scaffold({'@cli-stand-in/pics': {'pics-guide.doc.mjs': PICTURES}});
      expect((await read('pics-guide', 'guidance')).content).toEqual(
        PICTURES_AS_TEXT.guidance,
      );
      expect(
        (await read('pics-guide', 'guidance', {images: false})).content,
      ).toEqual(PICTURES_AS_TEXT.guidance);
    },
    SLOW,
  );

  it(
    'prints the text in a terminal read',
    async () => {
      scaffold({'@cli-stand-in/pics': {'pics-guide.doc.mjs': PICTURES}});
      const {status, stdout} = await runCli(
        ['docs', 'pics-guide', '--full'],
        tmpDir,
      );
      expect(status).toBe(0);
      expect(stdout).toContain(
        'A bar chart compares values.\n\nImage: Four bars rise from left to right.\n\nRead it with `',
      );
      expect(stdout).toContain(
        '+ Start the axis at zero.\n+ Label each bar. (Image: Each bar has a label.)',
      );
      expect(stdout).toContain(
        'x Rely on color alone. (Image: Only color tells the bars apart.)\nx Add a frame.',
      );
      expect(stdout).not.toContain('pics-guide/');
    },
    SLOW,
  );
});

describe('a read with images: true', () => {
  it(
    'keeps every image, each path a site path, and links the caption',
    async () => {
      scaffold({'@cli-stand-in/pics': {'pics-guide.doc.mjs': PICTURES}});
      const doc = await read('pics-guide', undefined, {images: true});
      const [chart, guidance] = doc.sections.map(contentOf);
      expect(chart[1]).toEqual({
        type: 'image',
        src: '/docs-images/pics-guide/bars@2x.png',
        darkSrc: '/docs-images/pics-guide/bars@2x.dark.png',
        alt: 'Four bars rise from left to right.',
        caption: 'Read it with `astryx docs cli/commands/doctor`.',
      });
      expect(chart[2]).toEqual({
        type: 'image',
        src: '/docs-images/pics-guide/rule.png',
        decorative: true,
      });
      expect(guidance[0].items).toEqual([
        'Start the axis at zero.',
        {
          text: 'Label each bar.',
          image: {
            src: '/docs-images/pics-guide/label-do.png',
            alt: 'Each bar has a label.',
          },
        },
      ]);
      expect(guidance[1].items[1]).toEqual({
        text: 'Add a frame.',
        image: {
          src: '/docs-images/pics-guide/frame-dont.png',
          decorative: true,
        },
      });
      const section = await read('pics-guide', 'chart', {images: true});
      expect(section.content).toEqual(chart);
    },
    SLOW,
  );
});

describe('search', () => {
  it(
    'finds a section by a word only an image’s alt holds',
    async () => {
      const pictures = structuredClone(PICTURES);
      pictures.sections[1].content[0].items[1].image.alt =
        'Each bar wears a zebracorn label.';
      scaffold({'@cli-stand-in/pics': {'pics-guide.doc.mjs': pictures}});
      const found = await search('zebracorn', {cwd: tmpDir, type: 'doc'});
      expect(JSON.stringify(found)).toContain('pics-guide');
    },
    SLOW,
  );
});

/** A root namespace, a nested one inside it, and a guide in each. */
const TREE = {
  'pics.doc.mjs': {
    type: 'namespace',
    name: 'pics',
    title: 'Pictures',
    summary: 'Guides with pictures.',
    slots: {
      items: {title: 'Items', accepts: {kinds: ['generic', 'namespace']}},
    },
  },
  'pics-nested.doc.mjs': {
    type: 'namespace',
    name: 'pics-nested',
    title: 'Nested pictures',
    summary: 'A nested namespace.',
    placement: {parent: 'namespace:pics', slot: 'items'},
    slots: {guides: {title: 'Guides', accepts: {kinds: ['generic']}}},
  },
  'pics-guide.doc.mjs': {
    ...PICTURES,
    placement: {parent: 'namespace:pics', slot: 'items', order: 1},
  },
  'pics-deep.doc.mjs': {
    ...PICTURES,
    name: 'pics-deep',
    title: 'Deep pictures',
    sections: PICTURES.sections.map(section => ({
      ...section,
      content: section.content.map(block =>
        JSON.parse(
          JSON.stringify(block).replaceAll('pics-guide/', 'pics-deep/'),
        ),
      ),
    })),
    placement: {parent: 'namespace:pics-nested', slot: 'guides'},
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
    'returns its guides’ images as text by default, at every depth',
    async () => {
      scaffold({'@cli-stand-in/pics': TREE});
      const node = await read('pics', undefined, {
        depth: 'all',
        detail: 'full',
      });
      const sections = sectionsBelow(node);
      expect(sections).toHaveLength(4);
      expect(sections.map(contentOf)).toEqual([
        PICTURES_AS_TEXT.chart,
        PICTURES_AS_TEXT.guidance,
        PICTURES_AS_TEXT.chart,
        PICTURES_AS_TEXT.guidance,
      ]);
    },
    SLOW,
  );

  it(
    'keeps them with images: true, in the root and the nested namespace',
    async () => {
      scaffold({'@cli-stand-in/pics': TREE});
      const node = await read('pics', undefined, {
        depth: 'all',
        detail: 'full',
        images: true,
      });
      const srcs = sectionsBelow(node)
        .flatMap(contentOf)
        .filter(block => block.type === 'image')
        .map(block => block.src);
      expect(srcs).toEqual([
        '/docs-images/pics-guide/bars@2x.png',
        '/docs-images/pics-guide/rule.png',
        '/docs-images/pics-deep/bars@2x.png',
        '/docs-images/pics-deep/rule.png',
      ]);
      const nested = await read('pics/pics-nested', undefined, {
        depth: 'all',
        detail: 'full',
        images: true,
      });
      expect(
        sectionsBelow(nested)
          .flatMap(contentOf)
          .filter(block => block.type === 'image')
          .map(block => block.src),
      ).toEqual([
        '/docs-images/pics-deep/bars@2x.png',
        '/docs-images/pics-deep/rule.png',
      ]);
    },
    SLOW,
  );
});

/**
 * A translation module's source.
 * @param {object} translation
 */
const zh = translation =>
  `export const docsZh = ${JSON.stringify(translation, null, 2)};\n`;

describe('a translation', () => {
  it(
    'replaces only an image’s text, by index, and keeps every path',
    async () => {
      scaffold({
        '@cli-stand-in/pics': {
          'pics-guide.doc.mjs': PICTURES,
          'pics-guide.doc.zh.mjs': zh({
            description: '带图的指南。',
            sections: [
              {
                section: 'Read the chart',
                title: '读图',
                content: [
                  null,
                  {
                    type: 'image',
                    alt: '四根柱子从左到右升高。',
                    caption: '图注。',
                    src: 'pics-guide/other.png',
                  },
                ],
              },
              {
                section: 'Guidance',
                title: '指南',
                content: [
                  {
                    type: 'list',
                    items: [
                      '从零开始。',
                      {text: '给每根柱子加标签。', alt: '每根柱子都有标签。'},
                    ],
                  },
                  {type: 'list', items: [null, '加框。']},
                ],
              },
            ],
          }),
        },
      });
      const doc = await read('pics-guide', undefined, {zh: true, images: true});
      const [chart, guidance] = doc.sections.map(contentOf);
      expect(chart[1]).toEqual({
        type: 'image',
        src: '/docs-images/pics-guide/bars@2x.png',
        darkSrc: '/docs-images/pics-guide/bars@2x.dark.png',
        alt: '四根柱子从左到右升高。',
        caption: '图注。',
      });
      expect(guidance[0].items).toEqual([
        '从零开始。',
        {
          text: '给每根柱子加标签。',
          image: {
            src: '/docs-images/pics-guide/label-do.png',
            alt: '每根柱子都有标签。',
          },
        },
      ]);
      // Item 1 is null, so it keeps the base item; item 2 keeps its decorative image.
      expect(guidance[1].items).toEqual([
        {
          text: 'Rely on color alone.',
          image: {
            src: '/docs-images/pics-guide/color-dont.png',
            alt: 'Only color tells the bars apart.',
          },
        },
        {
          text: '加框。',
          image: {
            src: '/docs-images/pics-guide/frame-dont.png',
            decorative: true,
          },
        },
      ]);
      const english = await read('pics-guide', undefined, {images: true});
      expect(english.sections[0].content[1].alt).toBe(
        'Four bars rise from left to right.',
      );
    },
    SLOW,
  );

  /**
   * @param {object[]} content the Guidance or chart overlay entries
   * @param {string} section
   */
  const failingTranslation = async (content, section) => {
    scaffold({
      '@cli-stand-in/pics': {
        'pics-guide.doc.mjs': PICTURES,
        'pics-guide.doc.zh.mjs': zh({
          description: '带图的指南。',
          sections: [{section, title: '译', content}],
        }),
      },
    });
    return docs(
      'pics-guide',
      undefined,
      /** @type {any} */ ({cwd: tmpDir, zh: true}),
    );
  };

  it(
    'fails when it gives alt to a decorative image block',
    async () => {
      await expect(
        failingTranslation(
          [null, null, {type: 'image', alt: '线。'}],
          'Read the chart',
        ),
      ).rejects.toThrow(/decorative, so it has no alt to translate/);
    },
    SLOW,
  );

  it(
    'fails when it gives alt to a decorative item image or a string item',
    async () => {
      await expect(
        failingTranslation(
          [null, {type: 'list', items: [null, {text: '框。', alt: '框。'}]}],
          'Guidance',
        ),
      ).rejects.toThrow(/items\[1\]\.alt: the item's image is decorative/);
      await expect(
        failingTranslation(
          [{type: 'list', items: [{text: '从零。', alt: '零。'}]}],
          'Guidance',
        ),
      ).rejects.toThrow(/items\[0\]\.alt: the item carries no image/);
    },
    SLOW,
  );

  it(
    'fails when a translated alt is blank or holds a token',
    async () => {
      await expect(
        failingTranslation(
          [null, {type: 'image', alt: '   '}],
          'Read the chart',
        ),
      ).rejects.toThrow(/alt: expected a non-empty string/);
      await expect(
        failingTranslation(
          [
            {
              type: 'list',
              items: [null, {text: '标签。', alt: '见 {@link command:doctor}'}],
            },
          ],
          'Guidance',
        ),
      ).rejects.toThrow(/holds a \{@link\} target or a doc token/);
    },
    SLOW,
  );
});

/** A topic whose section is a token reference to PICTURES' sections. */
const INCLUDES = {
  type: 'generic',
  name: 'pics-includes',
  title: 'Included pictures',
  description: 'Includes a section with pictures.',
  sections: [
    {
      id: 'included',
      title: 'Included',
      content: [
        {type: 'token-ref', topic: 'pics-guide', section: 'chart'},
        {type: 'token-ref', topic: 'pics-guide', section: 'guidance'},
      ],
    },
  ],
};

describe('a token reference to a section with images', () => {
  it(
    'brings the images, as text by default and as images with images: true',
    async () => {
      scaffold({
        '@cli-stand-in/pics': {
          'pics-guide.doc.mjs': PICTURES,
          'pics-includes.doc.mjs': INCLUDES,
        },
      });
      expect((await read('pics-includes', 'included')).content).toEqual([
        PICTURES_AS_TEXT.chart[0],
        PICTURES_AS_TEXT.chart[1],
        // A caption that a token reference includes reads as the target's own text.
        {type: 'prose', text: expect.stringContaining('Read it with')},
        ...PICTURES_AS_TEXT.guidance,
      ]);
      const kept = (await read('pics-includes', 'included', {images: true}))
        .content;
      expect(
        kept.filter(block => block.type === 'image').map(b => b.src),
      ).toEqual([
        '/docs-images/pics-guide/bars@2x.png',
        '/docs-images/pics-guide/rule.png',
      ]);
      expect(
        kept.find(block => block.style === 'dont').items[0].image.src,
      ).toBe('/docs-images/pics-guide/color-dont.png');
    },
    SLOW,
  );

  it(
    'from an integration’s doc reads as the including package’s own, and passes its checks',
    async () => {
      const dirs = scaffold({
        '@cli-stand-in/pics': {'pics-guide.doc.mjs': PICTURES},
        '@acme/kit': {'pics-includes.doc.mjs': INCLUDES},
      });
      expect((await read('pics-includes', 'included')).content).toEqual([
        PICTURES_AS_TEXT.chart[0],
        PICTURES_AS_TEXT.chart[1],
        {type: 'prose', text: expect.stringContaining('Read it with')},
        ...PICTURES_AS_TEXT.guidance,
      ]);
      const kept = (await read('pics-includes', 'included', {images: true}))
        .content;
      expect(kept.filter(block => block.type === 'image')).toHaveLength(2);
      const doctor = await runCli(
        ['doctor', 'integration', 'docs', '@acme/kit'],
        tmpDir,
      );
      expect(doctor.stdout + doctor.stderr).not.toContain(
        'image_in_integration_doc',
      );
      expect(doctor.status).toBe(0);
      expect(dirs['@acme/kit']).toBeTruthy();
    },
    SLOW,
  );
});

describe('a mistake in an image of a doc the CLI ships', () => {
  /** @param {any} block a block to put in a copy of PICTURES' first section */
  const withBlock = block => ({
    ...PICTURES,
    sections: [{id: 'chart', title: 'Read the chart', content: [block]}],
  });

  for (const [mistake, block, message] of /** @type {const} */ ([
    [
      'an image with no alt',
      {type: 'image', src: 'pics-guide/bars.png'},
      '.alt: required; describe what the picture shows',
    ],
    [
      'an image with alt and decorative',
      {
        type: 'image',
        src: 'pics-guide/bars.png',
        alt: 'Bars.',
        decorative: true,
      },
      'sets both alt and decorative',
    ],
    [
      'an object item in an ordered list',
      {
        type: 'list',
        style: 'ordered',
        items: [{text: 'Step.', image: {src: 'pics-guide/a.png', alt: 'A.'}}],
      },
      'only an item of a do or dont list may carry an image; an item of an ordered list is a string',
    ],
  ])) {
    it(
      `names ${mistake} and its fix, not the schema's "Invalid input"`,
      async () => {
        scaffold({
          '@cli-stand-in/pics': {'pics-guide.doc.mjs': withBlock(block)},
        });
        const doctor = await runCli(
          ['doctor', 'integration', 'docs', '@cli-stand-in/pics'],
          tmpDir,
        );
        const output = doctor.stdout + doctor.stderr;
        expect(output).toContain(message);
        expect(output).not.toContain('Invalid input');
        expect(doctor.status).not.toBe(0);
      },
      SLOW,
    );
  }
});

describe('a mistake in another block of a doc the CLI ships', () => {
  for (const [mistake, block, message] of /** @type {const} */ ([
    [
      'a prose block whose text is not a string',
      {type: 'prose', text: 3},
      'content.0.text: Invalid input: expected string, received number',
    ],
    [
      'a list with an unknown style',
      {type: 'list', style: 'numbered', items: ['One.']},
      "content.0.style: Invalid discriminator value. Expected 'ordered' | 'unordered' | 'do' | 'dont'",
    ],
    [
      'a list item that is a number',
      {type: 'list', style: 'ordered', items: [3]},
      'items[0]: expected a string',
    ],
    [
      'a list item that is an empty string',
      {type: 'list', style: 'do', items: ['']},
      'items[0]: expected a non-empty string',
    ],
  ])) {
    it(
      `names the field and the value expected for ${mistake}`,
      async () => {
        scaffold({
          '@cli-stand-in/pics': {
            'pics-guide.doc.mjs': {
              ...PICTURES,
              sections: [
                {id: 'chart', title: 'Read the chart', content: [block]},
              ],
            },
          },
        });
        const doctor = await runCli(
          ['doctor', 'integration', 'docs', '@cli-stand-in/pics'],
          tmpDir,
        );
        expect(doctor.stdout + doctor.stderr).toContain(message);
        expect(doctor.status).not.toBe(0);
      },
      SLOW,
    );
  }
});

describe('an unstamped guide', () => {
  // A guide written before docs carried `type` (most of the CLI's tree).
  const {type: _stamp, ...UNSTAMPED} = PICTURES;

  it(
    'the CLI ships reads each image as text, and keeps it with images: true',
    async () => {
      scaffold({'@cli-stand-in/pics': {'pics-guide.doc.mjs': UNSTAMPED}});
      const doc = await read('pics-guide', undefined);
      expect(doc.sections.map(contentOf)).toEqual([
        PICTURES_AS_TEXT.chart,
        PICTURES_AS_TEXT.guidance,
      ]);
      const chart = await read('pics-guide', 'chart', {images: true});
      expect(chart.content[1]).toMatchObject({
        type: 'image',
        src: '/docs-images/pics-guide/bars@2x.png',
        alt: 'Four bars rise from left to right.',
      });
    },
    SLOW,
  );

  it(
    'an integration ships still authors no image',
    async () => {
      scaffold({
        '@acme/kit': {'acme-guide.doc.mjs': {...UNSTAMPED, name: 'acme-guide'}},
      });
      const doctor = await runCli(
        ['doctor', 'integration', 'docs', '@acme/kit'],
        tmpDir,
      );
      expect(doctor.stdout + doctor.stderr).toContain(
        'image_in_integration_doc',
      );
      expect(doctor.status).not.toBe(0);
    },
    SLOW,
  );
});

describe("an integration doc's translation with an object list item", () => {
  it(
    'reads in that language as it did before images, with no image to lower',
    async () => {
      scaffold({
        '@acme/kit': {
          'acme-steps.doc.mjs': {
            type: 'generic',
            name: 'acme-steps',
            title: 'Steps',
            description: 'Some steps.',
            sections: [
              {
                id: 'steps',
                title: 'Steps',
                content: [{type: 'list', style: 'do', items: ['One.', 'Two.']}],
              },
            ],
          },
          'acme-steps.doc.zh.mjs': zh({
            description: '一些步骤。',
            sections: [
              {
                section: 'Steps',
                title: '步骤',
                content: [{type: 'list', items: [{text: '一。'}, '二。']}],
              },
            ],
          }),
        },
      });
      for (const images of [false, true]) {
        const doc = await read('acme-steps', undefined, {zh: true, images});
        expect(doc.sections[0].content[0].items).toEqual([
          {text: '一。'},
          '二。',
        ]);
      }
    },
    SLOW,
  );
});

describe('a translation that writes a picture the base doc does not have', () => {
  /** A translation whose Do list entry carries its own picture. */
  const withPicture = zh({
    description: '一些步骤。',
    sections: [
      {
        section: 'Steps',
        title: '步骤',
        content: [
          {
            type: 'list',
            items: [
              {text: '一。', image: {src: 'steps/one.png', alt: '一。'}},
              '二。',
            ],
          },
        ],
      },
    ],
  });
  const STEPS = {
    type: 'generic',
    name: 'steps',
    title: 'Steps',
    description: 'Some steps.',
    sections: [
      {
        id: 'steps',
        title: 'Steps',
        content: [{type: 'list', style: 'do', items: ['One.', 'Two.']}],
      },
    ],
  };

  for (const [where, pkg] of /** @type {const} */ ([
    ['a CLI doc', '@cli-stand-in/steps'],
    ['an integration doc', '@acme/steps'],
  ])) {
    it(
      `shows no picture in ${where}: the entry reads as its text`,
      async () => {
        scaffold({
          [pkg]: {'steps.doc.mjs': STEPS, 'steps.doc.zh.mjs': withPicture},
        });
        for (const images of [false, true]) {
          const doc = await read('steps', undefined, {zh: true, images});
          expect(doc.sections[0].content[0].items).toEqual(['一。', '二。']);
        }
      },
      SLOW,
    );
  }
});

describe("a CLI doc's translation with an object list item", () => {
  it(
    'reads the item as its text, by default and with images: true',
    async () => {
      scaffold({
        '@cli-stand-in/steps': {
          'steps.doc.mjs': {
            type: 'generic',
            name: 'steps',
            title: 'Steps',
            description: 'Some steps.',
            sections: [
              {
                id: 'steps',
                title: 'Steps',
                content: [{type: 'list', style: 'do', items: ['One.', 'Two.']}],
              },
            ],
          },
          'steps.doc.zh.mjs': zh({
            description: '一些步骤。',
            sections: [
              {
                section: 'Steps',
                title: '步骤',
                content: [{type: 'list', items: [{text: '一。'}, '二。']}],
              },
            ],
          }),
        },
      });
      for (const images of [false, true]) {
        const doc = await read('steps', undefined, {zh: true, images});
        expect(doc.sections[0].content[0].items).toEqual(['一。', '二。']);
      }
    },
    SLOW,
  );

  for (const [length, items] of /** @type {const} */ ([
    ['shorter', ['一。']],
    ['longer', ['一。', '二。', '三。']],
  ])) {
    it(
      `fails that language's read when its list is ${length} than the base`,
      async () => {
        scaffold({
          '@cli-stand-in/steps': {
            'steps.doc.mjs': {
              type: 'generic',
              name: 'steps',
              title: 'Steps',
              description: 'Some steps.',
              sections: [
                {
                  id: 'steps',
                  title: 'Steps',
                  content: [
                    {type: 'list', style: 'ordered', items: ['One.', 'Two.']},
                  ],
                },
              ],
            },
            'steps.doc.zh.mjs': zh({
              description: '一些步骤。',
              sections: [
                {
                  section: 'Steps',
                  title: '步骤',
                  content: [{type: 'list', items}],
                },
              ],
            }),
          },
        });
        await expect(read('steps', undefined, {zh: true})).rejects.toThrow(
          `items: the translation has ${items.length} items and the list has 2`,
        );
      },
      SLOW,
    );
  }

  it(
    'keeps the base items a shorter entry leaves out over a list with a picture',
    async () => {
      scaffold({
        '@cli-stand-in/pics': {
          'pics-guide.doc.mjs': PICTURES,
          'pics-guide.doc.zh.mjs': zh({
            description: '带图的指南。',
            sections: [
              {
                section: 'Guidance',
                title: '指南',
                content: [{type: 'list', items: ['从零开始。']}],
              },
            ],
          }),
        },
      });
      const doc = await read('pics-guide', undefined, {zh: true, images: true});
      const base = await read('pics-guide', undefined, {images: true});
      const [items, baseItems] = [doc, base].map(
        d => d.sections[1].content[0].items,
      );
      expect(items[0]).toBe('从零开始。');
      expect(items.slice(1)).toEqual(baseItems.slice(1));
    },
    SLOW,
  );

  it(
    'keeps the base item where an entry is null or blank',
    async () => {
      scaffold({
        '@cli-stand-in/steps': {
          'steps.doc.mjs': {
            type: 'generic',
            name: 'steps',
            title: 'Steps',
            description: 'Some steps.',
            sections: [
              {
                id: 'steps',
                title: 'Steps',
                content: [
                  {
                    type: 'list',
                    style: 'ordered',
                    items: ['One.', 'Two.', 'Three.'],
                  },
                ],
              },
            ],
          },
          'steps.doc.zh.mjs': zh({
            description: '一些步骤。',
            sections: [
              {
                section: 'Steps',
                title: '步骤',
                content: [{type: 'list', items: ['一。', null, '  ']}],
              },
            ],
          }),
        },
      });
      for (const images of [false, true]) {
        const doc = await read('steps', undefined, {zh: true, images});
        expect(doc.sections[0].content[0].items).toEqual([
          '一。',
          'Two.',
          'Three.',
        ]);
      }
    },
    SLOW,
  );
});

describe('an integration doc that authors an image', () => {
  /** @param {object} doc */
  const kitWith = doc =>
    scaffold({'@acme/kit': {'acme-guide.doc.mjs': doc}})['@acme/kit'];

  const withBlock = {
    ...PICTURES,
    name: 'acme-guide',
    sections: [PICTURES.sections[0]],
  };
  const withItem = {
    ...PICTURES,
    name: 'acme-guide',
    sections: [PICTURES.sections[1]],
  };

  for (const [form, doc] of /** @type {const} */ ([
    ['an image block', withBlock],
    ['an item image', withItem],
  ])) {
    it(
      `fails doctor integration docs and integration check --strict for ${form}`,
      async () => {
        const dir = kitWith(doc);
        const doctor = await runCli(
          ['doctor', 'integration', 'docs', '@acme/kit'],
          tmpDir,
        );
        expect(doctor.stdout + doctor.stderr).toContain(
          'image_in_integration_doc',
        );
        expect(doctor.status).not.toBe(0);
        const check = await runCli(['integration', 'check', '--strict'], dir);
        expect(check.stdout + check.stderr).toContain(
          'image_in_integration_doc',
        );
        expect(check.status).not.toBe(0);
      },
      SLOW,
    );
  }
});
