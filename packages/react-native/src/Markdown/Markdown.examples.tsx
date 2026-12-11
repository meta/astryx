// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Button} from '../Button/Button';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Badge} from '../Badge/Badge';
import {Heading} from '../Heading/Heading';
import {HStack} from '../HStack/HStack';
import {VStack} from '../VStack/VStack';
import {Markdown, type MarkdownProps} from './Markdown';
import {MARKDOWN_CONTRACT} from './Markdown.contract';

const TOUR = [
  '## Release checklist',
  '',
  'Ship **0.7** after the *final* review. Read the [migration guide](https://example.com/migrate "Migration guide") first; ~~the old flag~~ is gone.',
  '',
  '- [x] Contracts generated',
  '- [ ] Captures reviewed',
  '- Nested work',
  '  1. Theme check',
  '  2. Type check',
  '',
  '> Tokens decide every value.',
  '> Components never hard-code one.',
  '',
  '| Check | Result |',
  '| :---- | -----: |',
  '| verify | `PASS` |',
  '| coverage | `PASS` |',
  '',
  '---',
  '',
  'A link that is the whole paragraph:',
  '',
  '[Open the release notes](https://example.com/notes)',
  '',
  'A rejected destination stays plain words: [run script](javascript:alert(1)).',
].join('\n');

// The showcase text: the manifest's demoDefaults document (a heading, two fenced blocks and inline formatting) with
// neutral content, because the upstream sample tells the reader to install and import the web package. Tilde fences
// and short code lines: the Code panel prints the document without escaped backticks, and each code line fits the
// phone's stage at the largest text sizes (example audit A3 #12, #13).
const SHOWCASE = [
  '## Getting started',
  '',
  'Open the settings screen:',
  '',
  '~~~tsx',
  'navigate(',
  "  'Settings',",
  ');',
  '~~~',
  '',
  'Then turn on offline drafts:',
  '',
  '~~~tsx',
  'enable(',
  "  'drafts',",
  ');',
  '~~~',
  '',
  '**Bold**, *italic* and ~~struck~~ words all work.',
].join('\n');

const FIRST_CHUNK = '## Streaming reply\n\n';
const STREAM_CHUNKS = [
  FIRST_CHUNK,
  'The answer arrives **in chunks**',
  ', and each new block fades in.\n\n',
  '- First point\n- Second point\n\n',
  '~~~ts\nconst done = true;\n~~~',
];
/** The streaming example starts part-way through a reply, so something streamed is on screen before the first press. */
const STREAM_START = STREAM_CHUNKS.slice(0, 3).join('');

const CONTENT_WIDTH_DOC =
  'A paragraph kept to a short measure so its lines stay readable in a wide layout.\n\n```text\nCode blocks are not capped by contentWidth.\n```';

/** Storybook edge cases. */
const DEEP_LIST = [
  '- Level one',
  '  - Level two',
  '    - Level three',
  '      - Level four',
  '        - Level five',
  '          - Level six, the deepest item with a longer line that wraps on a phone',
].join('\n');
const WIDE_TABLE = [
  '| Region | Owner | Status | Opened | Due | Notes |',
  '| --- | --- | --- | --- | --- | --- |',
  '| North-west coastal distribution centre | Facilities and logistics | Waiting for parts | 3 Mar | 28 Mar | The replacement compressor ships from the regional depot next week |',
  '| East | Ops | Done | 1 Mar | 2 Mar | — |',
].join('\n');
const LONG_LIST = Array.from(
  {length: 30},
  (_, index) =>
    `${index + 1}. Step ${index + 1}: check the release checklist entry`,
).join('\n');
const ALL_HEADINGS = [
  '# Heading one',
  '## Heading two',
  '### Heading three',
  '#### Heading four',
  '##### Heading five',
  '###### Heading six',
].join('\n\n');

const FRONTMATTER_DOC =
  '---\ntitle: Release notes\ndraft: true\n---\nShipped this week:\n\n- Offline drafts\n- Faster search';

/** The app's own frontmatter reading (core's createMarkdownFrontmatter is a plugin, web-only): the block's lines as keys. */
function splitFrontmatter(source: string): {
  meta: Record<string, string>;
  body: string;
} {
  const match = /^---\n([\s\S]*?)\n---\n?/.exec(source);
  if (!match) return {meta: {}, body: source};
  const meta: Record<string, string> = {};
  for (const line of (match[1] ?? '').split('\n')) {
    const at = line.indexOf(':');
    if (at > 0) meta[line.slice(0, at).trim()] = line.slice(at + 1).trim();
  }
  return {meta, body: source.slice(match[0].length)};
}

function FrontmatterDocument({
  source,
  props,
}: {
  source: string;
  props: Partial<MarkdownProps>;
}): React.JSX.Element {
  const {meta, body} = splitFrontmatter(source);
  return (
    <VStack gap={3}>
      <HStack gap={2} vAlign="center">
        <Heading level={3}>{meta.title ?? 'Untitled'}</Heading>
        {meta.draft === 'true' ? (
          <Badge label="Draft" variant="warning" />
        ) : null}
      </HStack>
      <Markdown {...props}>{body}</Markdown>
    </VStack>
  );
}

export const examples = defineExamples<MarkdownProps>({
  name: 'Markdown',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'Syntax read by the library parser: CommonMark headings (ATX and setext), paragraphs, hard and soft breaks, emphasis and strong, code spans, fenced and indented code, blockquotes, ordered and bullet lists, thematic breaks, inline and reference links and images, angle autolinks, backslash escapes and character references; GFM tables, task items, strikethrough and literal autolinks (autolink="gfm"). Not read: footnotes, math (`$…$` stays written text; its renderer prop is web-only), citations (`sources` is web-only, so [id] markers stay written), frontmatter and every plugin (`plugins`, `inlinePlugins`, `components`, `codeLanguages` are web-only).',
    },
    {
      kind: 'platform',
      text: 'Raw HTML is never rendered or executed: an HTML block (up to the next blank line, for every kind of block) and inline tags are shown as the text they were written with.',
    },
    {
      kind: 'missing',
      text: 'A link inside a sentence is a pressable span of the paragraph’s RN Text: it has the link role but no hit-floor padding, no target-audit entry, no focus ring and no title tooltip. A link that is the whole paragraph is the library’s Link, which has all of them (its title becomes the tooltip).',
    },
    {
      kind: 'missing',
      text: 'onLinkClick receives the href and runs before the link opens; core’s return-false to stop navigation is not offered (type override). Wrap Markdown in LinkProvider to route links or to open nothing.',
    },
    {
      kind: 'platform',
      text: 'Streaming re-parses the whole source on each change (no incremental parse state); a block that arrives later fades in (not under Reduce Motion), text growing inside an existing block does not fade, and an unfinished trailing marker (an unclosed ** or [) shows as written until it closes.',
    },
    {
      kind: 'missing',
      text: 'Tables are the library’s own drawing (Views, not the library’s Table component): equal-width columns, no horizontal scrolling, no table semantics for screen readers (React Native has no table role), cells read row by row.',
    },
    {
      kind: 'missing',
      text: 'Images: only a paragraph made of images draws them (RN Image, a 16:9 frame until the image reports its size). An image inside a sentence shows its alt words; a `data:` or rejected URL, or one that fails to load (relative paths have no base here), shows its alt words.',
    },
    {
      kind: 'platform',
      text: 'Heading levels are not conveyed to screen readers (React Native has no heading-level property, a gap Heading shares); a title with formatting or a link is an RN Text with Heading’s styles and the header role.',
    },
    {
      kind: 'platform',
      text: 'Lists set the list role on their container; React Native conveys no item count or position. Bullets are hidden from screen readers; task boxes are read-only checkboxes (checked, disabled).',
    },
    {
      kind: 'missing',
      text: 'Named character references cover a common subset (amp, lt, gt, quot, nbsp, copy, dashes, quotes, arrows, accents …); other names stay as written. Numeric references decode in full.',
    },
    {
      kind: 'missing',
      text: 'Parser simplifications: lazy continuation lines are approximated; a link inside a link label is read as text and the outer link kept (CommonMark keeps the inner one), and a link inside an image’s label stays as written in the image’s alt text, brackets and destination included (CommonMark keeps only the link’s words); link labels match case-insensitively without full Unicode case folding.',
    },
    {
      kind: 'missing',
      text: 'display="inline" draws one RN Text in the body style, or in the style a SurroundingText owner publishes; placed inside a caller’s own RN Text it does not take that Text’s font.',
    },
    {
      kind: 'missing',
      text: 'contentWidth takes dp only; core’s CSS length strings are not offered (type override).',
    },
    {
      kind: 'missing',
      text: 'Code blocks are the library’s CodeBlock and keep its gaps: Copy is drawn only with a clipboard engine (React Native core has no clipboard API; onCodeCopy reports a copy) and highlighting is approximate.',
    },
    {
      kind: 'platform',
      text: 'isSelectable selects across headings, paragraphs and list items only with the selectable text engine (the platform’s NativeSelectableTextView; one native view per run of prose blocks); code, tables, dividers, block images and task lists end a run, and without the engine each prose Text is selectable on its own (React Native `selectable`). It conflicts with a long-press ContextMenu around the document (one hold cannot open both), so offer a “Select Text” menu row instead.',
    },
  ],
  nativeAdditions: ['selectable text', 'windowed'],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Markdown',
      props: {
        ...seed<MarkdownProps>('Markdown', MARKDOWN_CONTRACT),
        children: SHOWCASE,
      },
      render: props => <Markdown {...props}>{props.children ?? ''}</Markdown>,
    },
    {
      id: 'syntax-tour',
      title: 'Lists, tasks, quotes, tables and links',
      description:
        'Every block the parser reads, drawn with library parts; the javascript: link is rejected and drawn as words.',
      props: {children: TOUR},
      render: props => <Markdown {...props}>{props.children ?? TOUR}</Markdown>,
    },
    {
      id: 'inline-display',
      title: 'Inline display',
      props: {display: 'inline', children: '`inline code` and **bold text**'},
      render: props => <Markdown {...props}>{props.children ?? ''}</Markdown>,
    },
    {
      id: 'frontmatter',
      title: 'Frontmatter read by the app',
      description:
        'The app takes the leading metadata block off and shows it; Markdown renders the rest.',
      props: {children: FRONTMATTER_DOC},
      source: [
        '<VStack',
        '  gap={3}',
        '>',
        '  <HStack gap={2} vAlign="center">',
        '    <Heading level={3}>Release notes</Heading>',
        '    <Badge label="Draft" variant="warning" />',
        '  </HStack>',
        '  <Markdown>',
        '    {`Shipped this week:',
        '',
        '- Offline drafts',
        '- Faster search`}',
        '  </Markdown>',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <FrontmatterDocument
          source={props.children ?? FRONTMATTER_DOC}
          props={props}
        />
      ),
    },
    {
      id: 'selectable-answer',
      title: 'Selectable answer with code Copy',
      description:
        'A selection runs from the heading through the list and copies as one text; the code block’s Copy uses the clipboard capability and reports through onCodeCopy.',
      props: {
        isSelectable: true,
        children:
          '## Debounce\n\nWait until calls **stop**, then run once.\n\n- Calls inside the window restart it\n- The last call wins\n\n```ts\nconst run = debounce(save, 300);\n```',
      },
      render: props => <Markdown {...props}>{props.children ?? ''}</Markdown>,
    },
    {
      id: 'streaming',
      title: 'Streaming',
      description:
        'Each press appends the next chunk; new blocks fade in while isStreaming is true.',
      props: {isStreaming: true, children: STREAM_START},
      source: [
        '<VStack',
        '  gap={3}',
        '>',
        '  <Markdown isStreaming>',
        '    {`## Streaming reply',
        '',
        'The answer arrives **in chunks**, and each new block fades in.',
        '',
        '`}',
        '  </Markdown>',
        '  <Button label="Add chunk" onClick={() => …} />',
        '</VStack>',
      ].join('\n'),
      render: (props, state) => {
        const [source, setSource] = state.useValue(
          'children',
          props.children ?? STREAM_START,
        );
        const next = STREAM_CHUNKS.find(chunk => !source.includes(chunk));
        return (
          <VStack gap={3}>
            <Markdown {...props}>{source}</Markdown>
            <Button
              label={next === undefined ? 'Start again' : 'Add chunk'}
              onClick={() =>
                setSource(next === undefined ? FIRST_CHUNK : source + next)
              }
            />
          </VStack>
        );
      },
    },
  ],
  stories: [
    {id: 'compact', label: 'Compact density', props: {density: 'compact'}},
    {
      id: 'default-streaming',
      label: 'Streaming flag on finished text',
      props: {isStreaming: true},
    },
    {
      id: 'inline',
      label: 'Inline display of a whole document',
      props: {display: 'inline'},
    },
    {
      id: 'syntax-tour-compact',
      label: 'Syntax tour, compact',
      example: 'syntax-tour',
      props: {density: 'compact'},
    },
    {
      id: 'gfm-autolinks',
      label: 'GFM autolinks',
      props: {
        autolink: 'gfm',
        children:
          'Visit https://example.com or email contact@example.com. You can also bracket links: <https://docs.example.com>.',
      },
    },
    {
      id: 'plugins',
      label: 'Plugins are web-only',
      props: {
        children:
          '# Guide\n\nSee DOC-2048.\n\n~~~mermaid\ngraph LR; A-->B\n~~~',
      },
    },
    {
      id: 'math-renderer',
      label: 'Math as TeX source',
      props: {
        children:
          'The sum `\\sum_i x_i` over every sample:\n\n~~~tex\nS = \\sum_{i=1}^{n} x_i\n~~~',
      },
    },
    {
      id: 'heading-level-start',
      label: 'Heading level start',
      props: {
        headingLevelStart: 3,
        children: '# Section\n\nBody text.\n\n### Detail\n\nMore text.',
      },
    },
    {
      id: 'content-width',
      label: 'Content width and alignment',
      props: {
        contentWidth: 240,
        contentAlign: 'center',
        children: CONTENT_WIDTH_DOC,
      },
    },
    {
      id: 'content-width-start',
      label: 'Content width, start-aligned',
      props: {
        contentWidth: 240,
        contentAlign: 'start',
        children: CONTENT_WIDTH_DOC,
      },
    },
    {
      id: 'images',
      label: 'Images and the unsafe-URL fallback',
      props: {
        children:
          '![Harbour at dawn](https://picsum.photos/id/1015/640/360)\n\n![A rejected inline image](data:image/png;base64,AAAA)',
      },
    },
    {id: 'empty', label: 'Empty text', props: {children: ''}},
    {
      id: 'whitespace-only',
      label: 'Only spaces and blank lines',
      props: {children: '   \n\n   \n'},
    },
    {
      id: 'long-paragraph',
      label: 'Long paragraph',
      props: {
        children:
          'Before the release goes out, every team confirms that its contracts are regenerated, its captures are reviewed against the reference renders, its accessibility labels read as full sentences, and its migration notes name each renamed prop together with the version that removes the old name, so nobody upgrading on a Friday afternoon is surprised by a missing export or a changed default.',
      },
    },
    {
      id: 'unbroken-url',
      label: 'One long unbroken address',
      props: {
        autolink: 'gfm',
        children:
          'Download it from https://files.example.com/shared/quarterly-planning/regional-offsite/final-notes-version-twelve-approved.pdf today.',
      },
    },
    {
      id: 'long-code-line',
      label: 'Long code line',
      props: {
        children:
          '~~~ts\nconst releaseChecklist = await loadChecklist({project: "astryx", channel: "stable", includeArchived: false, sortBy: "priority"});\n~~~',
      },
    },
    {
      id: 'chinese',
      label: 'Chinese text with formatting',
      props: {
        children:
          '## 李小龍\n\n**截拳道**的創始人，*以無法為有法*。\n\n- 武術家\n- 演員',
      },
    },
    {
      id: 'arabic',
      label: 'Arabic text with formatting',
      props: {
        children:
          '## مرحبا بالعالم\n\nهذا **نص عريض** و*مائل* مع [رابط](https://example.com).\n\n- العنصر الأول\n- العنصر الثاني',
      },
    },
    {
      id: 'mixed-scripts',
      label: 'Mixed scripts in one paragraph',
      props: {
        children:
          'Notes from **李小龍** and *مرحبا بالعالم* in one English sentence with `code`.',
      },
    },
    {
      id: 'deep-nesting',
      label: 'Lists nested six deep',
      props: {children: DEEP_LIST},
    },
    {
      id: 'wide-table',
      label: 'Six-column table with long cells',
      props: {children: WIDE_TABLE},
    },
    {id: 'long-list', label: '30 numbered items', props: {children: LONG_LIST}},
    {
      id: 'all-headings',
      label: 'Every heading level',
      props: {children: ALL_HEADINGS},
    },
    {
      id: 'heading-level-start-six',
      label: 'Heading level start 6',
      props: {headingLevelStart: 6, children: ALL_HEADINGS},
    },
    {
      id: 'raw-html',
      label: 'Raw HTML shown as written',
      props: {children: 'Inline <b>tags</b> stay as text.'},
    },
    {
      id: 'unclosed-markers',
      label: 'Streaming, unclosed markers',
      props: {
        isStreaming: true,
        children: 'The answer is **almost ready and [the link',
      },
    },
    {
      id: 'exclamation-marks',
      label: 'Exclamation marks before spaces and an image',
      props: {
        children:
          'Heads up! This works. Wow!! Really!\n\nLook! ![A chart](https://example.com/chart.png) and ![not an image, written as is',
      },
    },
    {
      id: 'character-references',
      label: 'Character references',
      props: {
        children:
          '&copy; 2026 &mdash; Fish &amp; chips &rarr; &#x1F600; &#38; and &unknownname; stays written.',
      },
    },
    {
      id: 'narrow-content-width',
      label: 'Very narrow content width',
      props: {contentWidth: 80, children: CONTENT_WIDTH_DOC},
    },
    {
      id: 'inline-long',
      label: 'Inline display, long text',
      example: 'inline-display',
      props: {
        children:
          'A long inline run with **bold words**, `inline code`, *italic words* and a [link](https://example.com) that keeps going until it wraps across several lines.',
      },
    },
    {
      id: 'selectable-compact',
      label: 'Selectable, compact',
      example: 'selectable-answer',
      props: {density: 'compact'},
    },
    {
      id: 'broken-image',
      label: 'Image that cannot load',
      props: {children: '![Team photo from the offsite](photos/offsite.jpg)'},
    },
    {
      id: 'only-thematic-break',
      label: 'Only a thematic break',
      props: {children: '---'},
    },
  ],
});
