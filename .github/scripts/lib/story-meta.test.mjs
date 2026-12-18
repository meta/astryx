// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file story-meta.test.mjs
 * Pins how a story file's source gives its Storybook meta, stories and page:
 * the meta's title, id and tags at the meta's own depth, with comments and
 * escaped quotes read as JavaScript reads them; the story exports in file
 * order with code samples and comments left out; the page Storybook builds;
 * and story ids equal to the ones Storybook's own CSF functions make for
 * every story in this repository. On this repository's story files the
 * title and id also equal what a11y-pr-contracts.mjs reads.
 */

import fs from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {describe, expect, it} from 'vitest';
import storyMetaLib from './story-meta.cjs';

const {storyExports, storyIdFor, storyIdOf, storyMetaFields, storyPage} =
  storyMetaLib;

const ROOT = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../..',
);
const STORIES = path.join(ROOT, 'apps/storybook/stories');

describe('storyMetaFields', () => {
  it("reads the meta's tags at its own depth, never a story's or an arg's", () => {
    expect(
      storyMetaFields(
        "const meta = {\n  title: 'Lab/Schedule',\n  args: {tags: ['x']},\n  tags: ['autodocs'],\n  parameters: {docs: {tags: ['y']}},\n};\nexport default meta;\nexport const Default = {tags: ['!autodocs']};\n",
      ),
    ).toEqual({
      title: 'Lab/Schedule',
      id: null,
      tags: ['autodocs'],
      dynamic: [],
    });
    expect(
      storyMetaFields("export default {title: 'Lab/PageControl'};\n"),
    ).toEqual({title: 'Lab/PageControl', id: null, tags: null, dynamic: []});
  });

  it("reads the meta's title, not a data row's above it", () => {
    expect(
      storyMetaFields(
        "const events = [{title: 'Company all hands'}];\nconst meta = {title: 'Lab/Schedule', id: 'lab-schedule'};\nexport default meta;\n",
      ),
    ).toEqual({
      title: 'Lab/Schedule',
      id: 'lab-schedule',
      tags: null,
      dynamic: [],
    });
  });
});

describe('comments and literals in the meta', () => {
  // A file with one story, so each case reads the meta's page.
  const page = lines =>
    storyPage([...lines, 'export const Default = {};'].join('\n'));

  it('reads no tag from a comment in the meta', () => {
    const text = [
      'export default {',
      "  title: 'Lab/Widget', // tags: ['autodocs']",
      '};',
      'export const Default = {};',
    ].join('\n');
    expect(storyMetaFields(text)).toEqual({
      title: 'Lab/Widget',
      id: null,
      tags: null,
      dynamic: [],
    });
    expect(storyPage(text)).toBe('story/lab-widget--default');
  });

  it('reads the title after a comment that holds a bracket or an apostrophe', () => {
    expect(
      page([
        'export default {',
        '  // }',
        "  // don't",
        "  title: 'Lab/Widget',",
        "  tags: ['autodocs'],",
        '};',
      ]),
    ).toBe('docs/lab-widget--docs');
  });

  it('finds the meta a commented-out export default does not name', () => {
    expect(
      page([
        "const fake = {title: 'Lab/Fake', tags: ['autodocs']};",
        "const meta = {title: 'Lab/Widget', tags: ['autodocs']};",
        '// export default fake;',
        '/* export default fake; */',
        'export default meta;',
      ]),
    ).toBe('docs/lab-widget--docs');
  });

  it('reads a title with an escaped quote whole, and the tags after it', () => {
    const text = [
      'export default {',
      "  title: 'Lab/Bob\\'s Widget',",
      "  tags: ['autodocs'],",
      '};',
      'export const Default = {};',
    ].join('\n');
    expect(storyMetaFields(text)).toEqual({
      title: "Lab/Bob's Widget",
      id: null,
      tags: ['autodocs'],
      dynamic: [],
    });
    expect(storyPage(text)).toBe('docs/lab-bob-s-widget--docs');
  });

  it('reads the meta after an apostrophe in JSX text', () => {
    expect(
      page([
        "const Note = () => <p>Don't worry</p>;",
        "export default {title: 'Lab/Widget', tags: ['autodocs']};",
      ]),
    ).toBe('docs/lab-widget--docs');
  });

  it('reads no title from a literal with an escape it does not evaluate', () => {
    for (const title of ["'Lab/\\u0043afe'", "'Lab/\\x43afe'", "'Lab/a\\nb'"])
      expect(
        storyPage(
          `export default {title: ${title}, tags: ['autodocs']};\nexport const Default = {};\n`,
        ),
        title,
      ).toBeNull();
    // An escaped backslash is its character: the `u` after it is plain text.
    expect(
      storyMetaFields("export default {title: 'Lab/a\\\\u0043'};\n").title,
    ).toBe('Lab/a\\u0043');
  });

  // A field that is present but not static: the reader cannot tell which
  // page Storybook builds, so the file gets none.
  const nonStatic = {
    title: [
      '`Lab/${name}`',
      'TITLE',
      "'Lab/\\u0043afe'",
      "'Lab/' + NAME",
      "'Lab/Widget'.replace('W', 'w')",
      "'Lab/Widget' ?? FALLBACK",
    ],
    id: [
      "'lab-\\u002Dwidget'",
      'WIDGET_ID',
      '`lab-${x}`',
      "'core-' + NAME",
      "'core-widget' + SUFFIX",
      "'lab-widget'.toLowerCase()",
    ],
    tags: [
      "['autodocs'].filter(() => false)",
      "['autodocs'].concat(EXTRA)",
      "['autodocs'] || OTHER",
      "['dev'].concat(['autodocs'])",
      "['\\u0061utodocs']",
      'COMMON_TAGS',
      "[...COMMON_TAGS, 'autodocs']",
      "['autodocs', DEV]",
      "['auto' + 'docs']",
      '[`${tag}`]',
    ],
  };
  const fields = {
    title: "'Lab/Widget'",
    id: "'lab-widget'",
    tags: "['autodocs']",
  };
  for (const [field, values] of Object.entries(nonStatic)) {
    it(`gives no page when the meta's ${field} is present but not static`, () => {
      for (const value of values) {
        const meta = Object.entries({...fields, [field]: value})
          .map(([key, v]) => `${key}: ${v}`)
          .join(', ');
        const text = `export default {${meta}};\nexport const Default = {};\n`;
        expect(storyMetaFields(text).dynamic, value).toEqual([field]);
        expect(storyPage(text), value).toBeNull();
      }
    });
  }

  it("reads a literal followed by a comment, or at the meta's end, as static", () => {
    expect(
      storyPage(
        "export default {\n  title: 'Lab/Widget' /* page */, // name\n  tags: ['autodocs']\n};\nexport const Default = {};\n",
      ),
    ).toBe('docs/lab-widget--docs');
  });

  it('reads static fields as static, and an absent field as absent', () => {
    expect(
      storyPage(
        "export default {title: 'Lab/Widget', id: 'lab-widget', tags: ['autodocs', 'dev']};\nexport const Default = {};\n",
      ),
    ).toBe('docs/lab-widget--docs');
    expect(
      storyMetaFields("export default {title: 'Lab/Widget', tags: []};\n"),
    ).toEqual({title: 'Lab/Widget', id: null, tags: [], dynamic: []});
  });

  it('skips a commented tag inside the tags list', () => {
    expect(
      storyMetaFields(
        "export default {title: 'Lab/Widget', tags: [/* 'autodocs', */ 'dev']};\n",
      ).tags,
    ).toEqual(['dev']);
  });

  it('reads a template-literal title only when it has no placeholder', () => {
    expect(
      storyMetaFields('export default {title: `Lab/Widget`};\n').title,
    ).toBe('Lab/Widget');
    expect(
      storyMetaFields('export default {title: `Lab/${name}`};\n').title,
    ).toBeNull();
  });

  it("names the page by the meta's id, sanitized as Storybook does", () => {
    expect(
      page([
        "export default {title: 'Core/Switcher (deprecated)', id: 'Core Switcher', tags: ['autodocs']};",
      ]),
    ).toBe('docs/core-switcher--docs');
  });

  it('has no page without a title or without a story', () => {
    expect(page(['export default {tags: ["autodocs"]};'])).toBeNull();
    expect(storyPage("export default {title: 'Lab/Widget'};\n")).toBeNull();
    // Storybook builds no docs page for a file with no story, tag or not.
    expect(
      storyPage("export default {title: 'Lab/Widget', tags: ['autodocs']};\n"),
    ).toBeNull();
  });

  it("reads the meta's tags only, as this repository's story files tag the meta", () => {
    expect(
      storyPage(
        "export default {title: 'Lab/Widget'};\nexport const Default = {tags: ['autodocs']};\n",
      ),
    ).toBe('story/lab-widget--default');
  });
});

describe('storyExports', () => {
  it('lists the story exports in file order', () => {
    expect(
      storyExports(
        'const meta = {};\nexport default meta;\nexport const Default = {};\nexport const ManyPages: Story = {};\n',
      ),
    ).toEqual(['Default', 'ManyPages']);
  });

  it('leaves out a declaration in a code sample or a comment', () => {
    expect(
      storyExports(
        [
          'const sample = `',
          'export const covered = true;`;',
          '/*',
          'export const Hidden = {};',
          '*/',
          '// export const Commented = {};',
          'export const AllAxes = {};',
        ].join('\n'),
      ),
    ).toEqual(['AllAxes']);
  });

  it("reads past a string holding comment marks and JSX text's apostrophe", () => {
    expect(
      storyExports(
        [
          "const accept = 'image/*';",
          "const url = 'https://example.test/a';",
          "const Note = () => <p>Don't worry, it's fine</p>;",
          'export const Default = {};',
          "const later = 'end */';",
          'export const Multiple = {};',
        ].join('\n'),
      ),
    ).toEqual(['Default', 'Multiple']);
  });
});

describe('the story readers', () => {
  // The two readers agree on this repository's story files. Agreement is not
  // a proof of either: the cases above check the edge cases on their own.
  it("read the same title and id as a11y-pr-contracts.mjs's reader for every story file", async () => {
    const {storyMeta} = await import('../a11y-pr-contracts.mjs');
    for (const file of fs
      .readdirSync(STORIES, {recursive: true})
      .filter(name => name.endsWith('.stories.tsx'))) {
      const text = fs.readFileSync(path.join(STORIES, file), 'utf8');
      const {title, id} = storyMetaFields(text);
      expect({title, id}, file).toEqual(storyMeta(text));
    }
  });
});

describe("Storybook's ids", () => {
  it('match the ids Storybook makes for every story in this repository', async () => {
    const require = createRequire(
      path.join(ROOT, 'apps/storybook/package.json'),
    );
    const csf = await import(
      pathToFileURL(require.resolve('storybook/internal/csf')).href
    );
    const files = fs
      .readdirSync(STORIES, {recursive: true})
      .filter(file => file.endsWith('.stories.tsx'));
    expect(files.length).toBeGreaterThan(100);
    let stories = 0;
    for (const file of files) {
      const text = fs.readFileSync(path.join(STORIES, file), 'utf8');
      const {title, id} = storyMetaFields(text);
      expect(title, file).not.toBeNull();
      expect(storyIdOf(title), file).toBe(csf.sanitize(title));
      // Storybook names a file's stories by its meta's id, else its title.
      const kind = id ?? title;
      for (const key of storyExports(text)) {
        stories += 1;
        expect(storyIdFor(storyIdOf(kind), key), `${file} ${key}`).toBe(
          csf.toId(kind, csf.storyNameFromExport(key)),
        );
      }
    }
    expect(stories).toBeGreaterThan(1000);
    for (const title of [
      'Lab/Café',
      'Core/Ünïcode Title',
      'Core/snake_case',
      'Core/a\tb',
      "Core/Bob's “Widget”",
      'Lab/日本語',
    ])
      expect(storyIdOf(title), title).toBe(csf.sanitize(title));
    for (const key of [
      'Size2X',
      'A11yCheck',
      'RTL',
      'HTMLContent',
      'v2Layout',
      'with_underscore',
      'GPUPicking5K',
    ])
      expect(storyIdFor('lab-x', key)).toBe(
        csf.toId('lab-x', csf.storyNameFromExport(key)),
      );
  });
});
