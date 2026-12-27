// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Markdown (rn-library.md section 4; authored by A §1.2: upstream has no components/Markdown.ts).
// The component forwards a handle, MarkdownHandle (scrollToBlock) as `ref` (Markdown.tsx); the generator's `handle`
// field knows input handles only, so the generated contract header says none until it learns others.
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Markdown',
  /** The document View (block) or the one RN Text run (inline); `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {
    /** The Markdown source: one string, parsed by the library's own parser (internal/parse.ts). */
    children: 'text',
  },
  sameMeaning: {
    children: "the component's content (the Markdown source), as on the web",
  },
  typeOverrides: {
    /** core's `(href, event: MouseEvent) => void | false` returns a value and carries a web event; the href is the portable part. */
    onLinkClick: '(href: string) => void',
    /** core's `number | string` mixes dp with CSS lengths; the number (dp) is the portable part. */
    contentWidth: 'number',
  },
  divergesFromUpstream: {
    isSelectable:
      'The web selects prose through the browser; React Native text is selectable only when asked (`selectable`), so the prose paragraphs, headings and table cells opt in',
    onCodeCopy:
      'Core’s fenced code is CodeBlock with its copy button; this reports a copy (with the code) so an app can confirm it (a haptic), as CodeBlock `onCopy` does',
    isWindowed:
      'The web draws a document whole and the browser paints what is on screen; React Native mounts and draws every block, so inside a screen a long document composes only the groups of blocks near the viewport and holds the others’ space',
    images:
      'On the web the page’s content-security policy decides whether a document’s images load; a native app has no CSP, so the component itself offers the no-request choice for content-authored Markdown',
  },
  libraryProps: {
    images: {
      type: {kind: 'enum', values: ['load', 'alt']},
      optional: true,
      doc: 'How image nodes draw. ‘load’ (default) loads a block image whose source passes the image URL policy (inline images always keep their alt words); ‘alt’ draws every image node — block, inline, reference, any source — as its alt words in place and makes no request of any kind (no Image, no size query, no prefetch), in the plain, windowed and selectable paths alike. ‘alt’ is the safe choice for content-authored Markdown: an app then matches a renderer that never fetches content-chosen URLs without re-parsing the Markdown itself.',
    },
    isSelectable: {
      type: {kind: 'boolean'},
      optional: true,
      doc: 'Lets the reader select and copy the prose. with the platform’s selectable text view (NativeSelectableTextView) each run of headings, paragraphs and list items is one native text view, so a selection crosses blocks and copies as one text; code, tables, dividers, block images and task lists end a run. Without it, React Native `selectable` on each paragraph, heading, list item and table cell (whole blocks, not across them). A hold then belongs to the system’s selection: a link span consumes it and opens nothing. Do not put a selectable Markdown inside a ContextMenu (one touch-and-hold cannot open both); offer a “Select Text” menu row that turns this on instead.',
    },
    onCodeCopy: {
      type: {kind: 'fn', args: [{kind: 'string'}]},
      params: ['code'],
      optional: true,
      doc: 'Called with a fenced code block’s text after its Copy button put it on the clipboard (the clipboard capability; Copy is drawn only when an engine is available).',
    },
    isWindowed: {
      type: {kind: 'boolean'},
      optional: true,
      doc: 'Default on. Inside a screen whose scroll view feeds the screen’s chrome scroll source (ScreenScroll, useScreenScrollProps, or a ChromeScrollProvider around the scroll view), a document of more than one group of blocks composes only the groups near the viewport and holds the others’ space at their measured height (an estimate until measured), so a long document costs what is on screen; a group that nears the viewport composes before it arrives. Nothing is refused or trimmed, every block is reached by scrolling. A text selection crosses paragraphs, headings and list items within a group, not from one group into the next. With a screen reader running every block mounts. False composes every block. Without a scroll source the document composes whole.',
    },
  },
  webOnly: {
    sources:
      'citation sources keyed by id (`Record<string, MarkdownSource>`): a keyed record has no portable form yet, so [id] markers stay as written',
    citationStyle:
      'chooses how citations from `sources` draw; without `sources` there is nothing to style',
    plugins:
      'createMarkdownPlugin() entries carry functions and web renderers; no portable plugin model exists',
    inlinePlugins:
      'regex-to-React-element transforms; functions returning web elements have no portable form',
    codeLanguages:
      'CodeLanguage tokenizer objects (web CodeBlock); fences name a built-in language word instead',
    components:
      'custom React renderers per element (also the only way to enable math); no portable renderer model',
    'data-testid': 'web test selector; native platforms use the base id',
  },
};
