// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The changelog links component names only in prose the renderer parsed.
 *
 * Renders a changelog page the way ChangelogNotes does: core Markdown with the
 * component-links plugin, over the page's Markdown from changelogPage. The
 * oracle is core's own parser over the same source without the plugin: every
 * code span and fenced block must render with exactly that text.
 *
 * Run: pnpm -F @astryxdesign/docsite test
 */

import {renderToStaticMarkup} from 'react-dom/server';
import {describe, expect, it, vi} from 'vitest';
import {Markdown} from '@astryxdesign/core/Markdown';
import {parseMarkdownAst} from '@astryxdesign/core/Markdown/parser';
import {createChangelogComponentLinks} from '../components/changelogComponentLinks';
import {changelogPage} from '../lib/changelogPages';

// The docsite's own StyleX is compiled by its Babel build, not by Vitest.
vi.mock('@stylexjs/stylex', () => ({
  create: <T,>(styles: T) => styles,
  props: () => ({}),
  firstThatWorks: <T,>(...values: T[]) => values[0],
  defineMarker: () => ({}),
  defineConsts: <T,>(values: T) => values,
  defineVars: <T,>(values: T) => values,
  keyframes: () => 'keyframes',
  when: {ancestor: () => ':hover', descendant: () => ':hover'},
}));

const NAMES = [
  'Button',
  'CodeBlock',
  'FileInput',
  'Markdown',
  'MultiSelector',
  'NumberInput',
  'Selector',
  'Tab',
  'TabList',
  'TextInput',
  'Tokenizer',
  'Typeahead',
];

/**
 * One changelog page over the given release notes, rendered to markup. The
 * notes follow a `# 0.7.1` heading, below the cutoff, unless they start with
 * their own release heading.
 */
function renderPage(
  notes: string[],
  cutoff: string | null = '0.7.23',
): {html: string; source: string} {
  const lead = /^# /.test(notes[0] ?? '') ? [] : ['# 0.7.1', ''];
  const content = ['# @astryxdesign/core', '', ...lead, ...notes].join('\n');
  const page = changelogPage([{pkg: '@astryxdesign/core', content}], 'core', 1);
  const source = page?.markdown ?? '';
  const plugin = createChangelogComponentLinks(NAMES, cutoff);
  const html = renderToStaticMarkup(
    <Markdown headingLevelStart={2} plugins={plugin == null ? [] : [plugin]}>
      {source}
    </Markdown>,
  );
  return {html, source};
}

/** The text of every code span and fenced block core parses from the source. */
function parsedCode(source: string): string[] {
  const out: string[] = [];
  const walk = (node: unknown): void => {
    if (node == null || typeof node !== 'object') {
      return;
    }
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    const {type, value} = node as {type?: string; value?: unknown};
    if (
      (type === 'inlineCode' || type === 'code') &&
      typeof value === 'string'
    ) {
      out.push(value);
    }
    Object.values(node).forEach(walk);
  };
  walk(parseMarkdownAst(source));
  return out;
}

function decode(text: string): string {
  return text
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, '&');
}

/** The text of every rendered inline `code` element. */
function renderedInlineCode(html: string): string[] {
  return Array.from(
    html.matchAll(/<code\b(?![^>]*data-language)[^>]*>([\s\S]*?)<\/code>/g),
    ([, inner]) => decode(inner),
  );
}

function hrefs(html: string): string[] {
  return Array.from(
    html.matchAll(/<a\b[^>]*\shref="([^"]*)"/g),
    ([, href]) => href,
  );
}

describe('changelog component links', () => {
  it('keeps every code span as the author wrote it after three backticks in a sentence', () => {
    // Verbatim from the core changelog (0.7.1): the ```diff in the first line
    // has no closing run of three ticks, so it is text.
    const {html, source} = renderPage(EXCERPT);
    expect(html).not.toContain('](/components/');
    for (const code of ['TextInput', 'NumberInput', 'FileInput', 'Tokenizer']) {
      expect(renderedInlineCode(html)).toContain(code);
    }
    for (const code of parsedCode(source)) {
      expect(renderedInlineCode(html)).toContain(code);
    }
    expect(hrefs(html)).toContain('/components/Markdown');
    expect(hrefs(html)).not.toContain('/components/TextInput');
  });

  it('ends a fence only at a line of at least as many ticks', () => {
    // Verbatim from the core changelog: a four-tick fence that shows a
    // three-tick line, then the next release note.
    const {html} = renderPage(FENCE);
    expect(html).not.toContain('](/components/');
    expect(hrefs(html)).toContain('/components/TabList');
    expect(hrefs(html)).toContain('/components/Tab');
  });

  it('links a name only where core parses prose', () => {
    // A code span may cross a line that looks like an ordered list item past
    // 1, and an open fence ends with its list item.
    const {html, source} = renderPage([
      'A note with `prefix',
      '2. Button suffix` inside one code span.',
      '',
      '- item',
      '  ```',
      '  code',
      '',
      '- Button follows the fence.',
    ]);
    const [span] = parsedCode(source);
    expect(span).toContain('2. Button suffix');
    expect(renderedInlineCode(html)).toContain(span);
    expect(
      hrefs(html).filter(href => href === '/components/Button'),
    ).toHaveLength(1);
  });

  it('links names in headings, list items and table cells, and XDS aliases', () => {
    const {html} = renderPage([
      '#### Button',
      '',
      '- XDSTextInput keeps its value.',
      '',
      '| Component | Change |',
      '| --- | --- |',
      '| Selector | faster |',
    ]);
    expect(hrefs(html)).toEqual([
      '/components/Button',
      '/components/TextInput',
      '/components/Selector',
    ]);
  });
});

/**
 * The links of one release section: the page from that version's heading to
 * the next release heading.
 */
function sectionHrefs(html: string, version: string): string[] {
  const headings = Array.from(
    html.matchAll(/<h2\b[^>]*>(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)<\/h2>/g),
  );
  const index = headings.findIndex(([, text]) => text === version);
  if (index < 0) {
    throw new Error(`No ${version} heading in the page`);
  }
  const start = headings[index].index;
  const end = headings[index + 1]?.index ?? html.length;
  return hrefs(html.slice(start, end));
}

describe('changelog component links by release cutoff', () => {
  const MARKED_NOTES = [
    '- Button and Tab change; `Selector` and `XDSTextInput` change too.',
    '- `<Typeahead />` and `<Tokenizer>` keep focus; `<Button open>`, `button` and `Selector props` stay code.',
    '- [`NumberInput` notes](https://example.com/notes) keep their link.',
    '',
    '#### `FileInput`',
    '',
    '| Component | Change |',
    '| --- | --- |',
    '| `MultiSelector` | faster |',
    '',
    '```tsx',
    '<CodeBlock />',
    '```',
  ];
  const MARKED_HREFS = [
    '/components/Selector',
    '/components/TextInput',
    '/components/Typeahead',
    '/components/Tokenizer',
    'https://example.com/notes',
    '/components/MultiSelector',
  ];
  const BARE_HREFS = [
    '/components/Button',
    '/components/Tab',
    'https://example.com/notes',
  ];

  it('links only one-name code spans in a section above the cutoff', () => {
    const {html} = renderPage(['# 0.7.24', '', ...MARKED_NOTES]);
    expect(sectionHrefs(html, '0.7.24')).toEqual(MARKED_HREFS);
  });

  it('links bare names, and no code span, in sections at and below the cutoff', () => {
    for (const version of ['0.7.23', '0.7.22', '0.1.0']) {
      const {html} = renderPage([`# ${version}`, '', ...MARKED_NOTES]);
      expect(sectionHrefs(html, version)).toEqual(BARE_HREFS);
    }
  });

  it('applies each rule to its own section on a page that straddles the cutoff', () => {
    const {html} = renderPage([
      '# 0.7.24',
      '',
      ...MARKED_NOTES,
      '',
      '# 0.7.23',
      '',
      ...MARKED_NOTES,
    ]);
    expect(sectionHrefs(html, '0.7.24')).toEqual(MARKED_HREFS);
    expect(sectionHrefs(html, '0.7.23')).toEqual(BARE_HREFS);
  });

  it('puts a prerelease below its release', () => {
    const below = renderPage(['# 0.7.23-rc.1', '', ...MARKED_NOTES]);
    expect(sectionHrefs(below.html, '0.7.23-rc.1')).toEqual(BARE_HREFS);
    const above = renderPage(['# 0.7.24-rc.1', '', ...MARKED_NOTES]);
    expect(sectionHrefs(above.html, '0.7.24-rc.1')).toEqual(MARKED_HREFS);
  });

  it('keeps a build-metadata heading inside the section above it', () => {
    const {html} = renderPage([
      '# 0.7.23',
      '',
      '- Button changes.',
      '',
      '# 0.7.24+build.1',
      '',
      ...MARKED_NOTES,
    ]);
    expect(sectionHrefs(html, '0.7.23')).toEqual([
      '/components/Button',
      ...BARE_HREFS,
    ]);
  });

  it('starts a section only at a literal release heading line', () => {
    // Each of these renders as an h1 whose text reads 0.7.23, but none is a
    // `# 0.7.23` line, so the notes after it stay in the 0.7.24 section.
    for (const heading of [
      '# 0\\.7.23',
      '# 0&#46;7&#46;23',
      '   # 0.7.23',
      '# 0.7.23 #',
    ]) {
      const {html} = renderPage([
        '# 0.7.24',
        '',
        heading,
        '',
        '- Button and `Selector` change.',
      ]);
      expect(hrefs(html), heading).toEqual(['/components/Selector']);
    }
  });

  it('links only marked names in content before the first release heading', () => {
    const content = [
      '# @astryxdesign/core',
      '',
      ...MARKED_NOTES,
      '',
      '# 0.7.23',
      '',
      '- Button changes.',
    ].join('\n');
    const page = changelogPage(
      [{pkg: '@astryxdesign/core', content}],
      'core',
      1,
    );
    const plugin = createChangelogComponentLinks(NAMES, '0.7.23');
    const html = renderToStaticMarkup(
      <Markdown headingLevelStart={2} plugins={plugin == null ? [] : [plugin]}>
        {page?.markdown ?? ''}
      </Markdown>,
    );
    const preamble = html.slice(0, html.indexOf('>0.7.23</h2>'));
    expect(hrefs(preamble)).toEqual(MARKED_HREFS);
    expect(sectionHrefs(html, '0.7.23')).toEqual(['/components/Button']);
  });

  it('links only marked names in every section of a package with no cutoff', () => {
    const {html} = renderPage(['# 0.1.0', '', ...MARKED_NOTES], null);
    expect(sectionHrefs(html, '0.1.0')).toEqual(MARKED_HREFS);
  });

  it('renders a linked code span as code inside the link', () => {
    const {html} = renderPage(['# 0.7.24', '', '- `Selector` changes.']);
    expect(html).toMatch(
      /<a\b[^>]*href="\/components\/Selector"[^>]*>\s*<code\b[^>]*>Selector<\/code>\s*<\/a>/,
    );
  });

  it('keeps every code span as the author wrote it above the cutoff', () => {
    const {html, source} = renderPage(['# 0.7.24', '', ...EXCERPT]);
    expect(html).not.toContain('](/components/');
    for (const code of parsedCode(source)) {
      expect(renderedInlineCode(html)).toContain(code);
    }
    expect(sectionHrefs(html, '0.7.24')).toEqual(
      expect.arrayContaining([
        '/components/CodeBlock',
        '/components/TextInput',
        '/components/Tokenizer',
      ]),
    );
    expect(sectionHrefs(html, '0.7.24')).not.toContain('/components/Markdown');
  });
});

const EXCERPT = [
  '- `CodeBlock` gains `isDiff`, a diff layer over any `language`, and Markdown renders a ```diff fence as tinted diff rows instead of plain text. (#7389)',
  "  With `isDiff`, lines starting with `+` sit on a success-tinted row, `-` on an error-tinted row, `@@` hunk headers (and a `--- `/`+++ ` file-header pair directly before one) on a quiet muted row, and the rest of every line keeps the language's syntax highlighting. The glyph renders in its own column so the code's indentation lines up on every row and stays in the copied text. A changed row's margin reads the change: the tint runs under the line-number gutter too and spans the full scroll width of a long line, and the line number and the glyph take the row's marker colour, while the code keeps the syntax theme's colours. These are five new syntax-theme slots — `--color-syntax-added`, `--color-syntax-removed`, `--color-syntax-diff-header` (row paints, defaulting to `--color-success-muted` and `--color-error-muted` at 25% strength and to `--color-background-muted`; a defined syntax theme that leaves the header paint unset gets none, its header rows sitting on its own background in its punctuation colour) and `--color-syntax-added-marker`, `--color-syntax-removed-marker` (defaulting to `--color-text-green` and `--color-text-red` in the default syntax theme; a defined syntax theme that leaves them unset keeps its own line-number colour) — so existing and custom syntax themes need no change and may override them.",
  '',
  '  Markdown maps a ``diff-<lang> fence to the layer over `<lang>` (labelled `<lang> diff`) and a ``diff fence to the layer over plaintext (labelled `diff`), so a diff keeps its header, copy button, disclosure, and a viewport name that still says `diff`.',
  '',
  "  A `diff fence that should stay plain text can use `text. A custom `components.code` renderer is unchanged: it keeps receiving the fence's leading word characters in `language` (`diff` for both `diff and `diff-tsx, as today), so an existing `language === 'diff'` check still matches, and receives nothing new.",
  '',
  '- Clearable inputs: the clear button\'s tooltip now reads just "Clear" (localized) instead of repeating the field\'s label, so a long label no longer turns into awkward tooltip copy such as "Clear Assigned engineering partner". The button\'s accessible name is unchanged and still names the field, such as "Clear Search". Applies to every input that renders the shared clear button, including `TextInput`, `NumberInput`, the date and time inputs, `FileInput`, `Selector`, `MultiSelector`, `Typeahead`, and `Tokenizer`. Override the new `@astryx.inputClearButton.tooltip` catalog key to change the wording. (#7476)',
];

const FENCE = [
  '- Table: let `useTableSelection` opt out of the checked-row accent wash',
  '  The selection plugin paints checked rows by writing `backgroundColor` straight onto each `<tr>` from its row ref callback. An inline style outranks anything StyleX can layer on, so a product that wanted the row background for its own meaning had no way to reclaim it short of forking the plugin.',
  '',
  '  `hasRowHighlight` turns the wash off. It defaults to `true`, so existing tables are untouched. Only the background is dropped — `aria-selected` is still set and removed exactly as before, since that is the half of the state screen readers read.',
  '',
  '  ````tsx',
  '  useTableSelection({...config, hasRowHighlight: false});',
  '  ``` (#5310)',
  '  ````',
  '',
  '- TabList: a strip that switches panels in place can now say so with `role="tablist"`, and it speaks the WAI-ARIA tabs pattern — `role="tablist"` on the strip, `role="tab"` and `aria-selected` on the tabs, and `aria-controls` pointing at the panel each tab opens, from a new `panelId` prop on `Tab`. There is no new prop for the switch: `TabList` declares `role?: AriaRole` and reads it, the way `LayoutHeader`, `LayoutContent` and `LayoutPanel` already declare and document theirs. The keyboard behaviour the pattern asks for was already there: arrows move between tabs, Tab leaves the strip. Under the asserted role the strip takes only the horizontal arrows, leaving ArrowUp and ArrowDown to scroll the page.',
];
