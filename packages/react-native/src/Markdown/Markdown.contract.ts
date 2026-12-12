// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Markdown/Markdown.doc.mjs) with this library's additions (./Markdown.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   sources (citation sources keyed by id (`Record<string, MarkdownSource>`): a keyed record has no portable form yet, so [id] markers stay as written)
//   citationStyle (chooses how citations from `sources` draw; without `sources` there is nothing to style)
//   plugins (createMarkdownPlugin() entries carry functions and web renderers; no portable plugin model exists)
//   inlinePlugins (regex-to-React-element transforms; functions returning web elements have no portable form)
//   codeLanguages (CodeLanguage tokenizer objects (web CodeBlock); fences name a built-in language word instead)
//   components (custom React renderers per element (also the only way to enable math); no portable renderer model)
//   xstyle (web styling input)
//   className ("className" already means something else in web)
//   style (web styling input)
//   data-testid (web test selector; native platforms use the base id)
// diverges from upstream:
//   isSelectable (The web selects prose through the browser; React Native text is selectable only when asked (`selectable`), so the prose paragraphs, headings and table cells opt in)
//   onCodeCopy (Core’s fenced code is CodeBlock with its copy button; this reports a copy (with the code) so an app can confirm it (a haptic), as CodeBlock `onCopy` does)
//   isWindowed (The web draws a document whole and the browser paints what is on screen; React Native mounts and draws every block, so inside a screen a long document composes only the groups of blocks near the viewport and holds the others’ space)
//   images (On the web the page’s content-security policy decides whether a document’s images load; a native app has no CSP, so the component itself offers the no-request choice for content-authored Markdown)
// library additions (core does not document them; offered on iOS and Android): images, isSelectable, onCodeCopy, isWindowed
// type overrides:
//   onLinkClick (doc type replaced by `(href: string) => void`, DECISIONS A5)
//   contentWidth (doc type replaced by `number`, DECISIONS A5)
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** Markdown core contract: shared by iOS and Android. */
export interface MarkdownCoreProps extends AstryxSharedBaseProps {
  /** The markdown string to render. */
  children: string;
  /** Display type. Markdown defaults to block. Use 'inline' for markdown spans embedded inside text. */
  display?: 'block' | 'inline';
  /** Controls spacing between block-level elements. */
  density?: 'default' | 'compact';
  /** The HTML heading level that markdown # maps to. Shifts all heading levels down to fit the surrounding page hierarchy. Levels exceeding h6 are clamped to h6. */
  headingLevelStart?: 1 | 2 | 3 | 4 | 5 | 6;
  /** Enables streaming mode; it uses incremental parsing and a smooth fade-in animation for chunk-by-chunk text delivery. */
  isStreaming?: boolean;
  /** Handler for link clicks. Return false to prevent the default navigation behavior. Link destinations in the markdown follow the shared navigation rule described on the Link `href` prop, and Markdown also rejects every data: URL in a link or an image: a rejected destination renders as plain text and never reaches this handler or a custom link renderer. A custom link renderer replaces the default link and does not receive this handler. */
  onLinkClick?: (href: string) => void;
  /** Max width for prose content (paragraphs, headings, lists, blockquotes). Tables and code blocks are unconstrained and can expand to the full container width. Use for readable line lengths in wide layouts. */
  contentWidth?: number;
  /** Alignment of prose content within the container when contentWidth is narrower than the available space. */
  contentAlign?: 'start' | 'center';
  /** Opt-in autolinking of bare URLs and emails. 'gfm' applies GitHub-Flavored Markdown autolink-literal rules: bare https?://..., www...., <scheme:url>, <email>, and user@host all become links. Trailing sentence punctuation and unbalanced trailing close-parens are excluded; matches inside code spans, code blocks, existing links, and image alt text are skipped. Default behavior (option unset) is unchanged. */
  autolink?: 'gfm';
  /** How image nodes draw. ‘load’ (default) loads a block image whose source passes the image URL policy (inline images always keep their alt words); ‘alt’ draws every image node — block, inline, reference, any source — as its alt words in place and makes no request of any kind (no Image, no size query, no prefetch), in the plain, windowed and selectable paths alike. ‘alt’ is the safe choice for content-authored Markdown: an app then matches a renderer that never fetches content-chosen URLs without re-parsing the Markdown itself. */
  images?: 'load' | 'alt';
  /** Lets the reader select and copy the prose. with the platform’s selectable text view (NativeSelectableTextView) each run of headings, paragraphs and list items is one native text view, so a selection crosses blocks and copies as one text; code, tables, dividers, block images and task lists end a run. Without it, React Native `selectable` on each paragraph, heading, list item and table cell (whole blocks, not across them). A hold then belongs to the system’s selection: a link span consumes it and opens nothing. Do not put a selectable Markdown inside a ContextMenu (one touch-and-hold cannot open both); offer a “Select Text” menu row that turns this on instead. */
  isSelectable?: boolean;
  /** Called with a fenced code block’s text after its Copy button put it on the clipboard (the clipboard capability; Copy is drawn only when an engine is available). */
  onCodeCopy?: (code: string) => void;
  /** Default on. Inside a screen whose scroll view feeds the screen’s chrome scroll source (ScreenScroll, useScreenScrollProps, or a ChromeScrollProvider around the scroll view), a document of more than one group of blocks composes only the groups near the viewport and holds the others’ space at their measured height (an estimate until measured), so a long document costs what is on screen; a group that nears the viewport composes before it arrives. Nothing is refused or trimmed, every block is reached by scrolling. A text selection crosses paragraphs, headings and list items within a group, not from one group into the next. With a screen reader running every block mounts. False composes every block. Without a scroll source the document composes whole. */
  isWindowed?: boolean;
}

export const MARKDOWN_CONTRACT: ContractData = {
  name: 'Markdown',
  baseTarget: 'root',
  core: {
    children: {kind: 'string', required: true},
    display: {
      kind: 'enum',
      required: false,
      values: ['block', 'inline'],
      default: 'block',
    },
    density: {
      kind: 'enum',
      required: false,
      values: ['default', 'compact'],
      default: 'default',
    },
    headingLevelStart: {
      kind: 'numberEnum',
      required: false,
      values: [1, 2, 3, 4, 5, 6],
      default: 1,
    },
    isStreaming: {kind: 'boolean', required: false, default: false},
    onLinkClick: {kind: 'fn', required: false},
    contentWidth: {kind: 'number', required: false, default: 680},
    contentAlign: {
      kind: 'enum',
      required: false,
      values: ['start', 'center'],
      default: 'start',
    },
    autolink: {kind: 'enum', required: false, values: ['gfm']},
    images: {kind: 'enum', required: false, values: ['load', 'alt']},
    isSelectable: {kind: 'boolean', required: false},
    onCodeCopy: {kind: 'fn', required: false},
    isWindowed: {kind: 'boolean', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [
    'sources',
    'citationStyle',
    'plugins',
    'inlinePlugins',
    'codeLanguages',
    'components',
    'xstyle',
    'className',
    'style',
    'data-testid',
  ],
  divergesFromUpstream: ['isSelectable', 'onCodeCopy', 'isWindowed', 'images'],
  typeOverrides: ['onLinkClick', 'contentWidth'],
};
