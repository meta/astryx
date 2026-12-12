// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/CodeBlock/CodeBlock.doc.mjs) with this library's additions (./CodeBlock.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   startLineNumber (core's name for the first line number; here `firstLineNumber` sets it)
//   onCopyError (callback argument: unsupported type "unknown")
//   tokenizer (callback returns a value; only void callbacks are portable today)
//   highlightMode (web rendering strategy (CSS Highlight API ranges or spans); native text always draws spans)
//   ref (web element reference)
//   xstyle (web styling input)
//   className ("className" already means something else in web)
//   style (web styling input)
//   data-testid (web test selector; native platforms use the base id)
// diverges from upstream:
//   scrollable (The block is the screen's vertical scroller, so its lines window against its own scroll; core's block always sits in the page's flow)
//   scrollProps (With scrollable: the screen's scroll-view props (insets, refresh, scroll events); React Native ScrollView props, not portable)
//   firstLineNumber (Line numbers continue from an earlier block when an app splits a long file into blocks; core always starts at 1)
// library additions (core does not document them; offered on iOS and Android): scrollable, scrollProps, firstLineNumber
// type overrides:
//   language (doc type replaced by `string`, DECISIONS A5)
//   maxHeight (doc type replaced by `number`, DECISIONS A5)
// checkContract warnings: none
// library types, imported:
//   SyntaxThemeDefinition (src/theme/syntaxTypes)
//   CodeBlockScrollProps (src/CodeBlock/internal/scrollContainer)
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {CodeBlockScrollProps} from '../CodeBlock/internal/scrollContainer';
import type {SyntaxThemeDefinition} from '../theme/syntaxTypes';

/** CodeBlock core contract: shared by iOS and Android. */
export interface CodeBlockCoreProps extends AstryxSharedBaseProps {
  /** The code string to display. */
  code: string;
  /** Language for syntax highlighting. A string selects a built-in: ts, js, tsx, jsx, json, html, xml, svg, css, scss, less, python, bash/sh/zsh/shell, php, hack, yaml, markdown, c, cpp (c++, cc, cxx, hpp, hh), sql, rust, kotlin, swift, go. Any other language is a value you import on its own and pass here: graphql, java, thrift, objectiveC, toml, powershell, ruby, lua, dockerfile from @astryxdesign/core/CodeBlock/languages/<path> (e.g. languages/graphql, languages/objective-c), or your own made with createCodeLanguage({name, identifiers, tokenize}). A value labels with its name and reflects its first identifier as data-language. Use "plaintext" to disable. */
  language?: string;
  /** Filename or label shown in the header bar. */
  title?: string;
  /** Show the language name in the header bar. Hidden when language is "plaintext". */
  hasLanguageLabel?: boolean;
  /** Show a line number gutter. */
  hasLineNumbers?: boolean;
  /** 1-indexed line numbers to highlight, in the same file coordinates as the gutter (see startLineNumber). Out-of-range entries render no highlight. */
  highlightLines?: ReadonlyArray<number>;
  /** Render the code as a unified diff over `language`: lines starting with + are added, - removed, @@ is a hunk header (a `--- `/`+++ ` file-header pair directly before one is a header too), anything else is context. The language label reads `diff` or `<language> diff`. The glyph sits in its own column and the rest of each line keeps syntax highlighting; copy returns the exact source. Markdown ```diff and ```diff-<lang> fences set this. */
  isDiff?: boolean;
  /** Show a copy-to-clipboard button. */
  hasCopyButton?: boolean;
  /** Callback after the code is copied. */
  onCopy?: () => void;
  /** Your own controls, shown just before Copy: in the header when the block has one, otherwise beside the code in the top inline-end corner, never over it. It never creates a header and never collapses the block. Ghost sm IconButtons match Copy’s size and variant. */
  endContent?: React.ReactNode;
  /** Wrap long lines instead of enabling horizontal scroll. */
  isWrapped?: boolean;
  /** Max height before the block scrolls vertically. */
  maxHeight?: number;
  /** Text size variant. */
  size?: 'sm' | 'md';
  /** Width of the code block. Any CSS width value. 'fit-content' (default) shrinks to longest line. '100%' fills parent width. Native values: `content` is the web's `"fit-content"`, `fill` is the web's `"100%"`. */
  width?: 'content' | 'fill';
  /** Container presentation style. 'card' (default): border and radius with the muted syntax background for a standalone card look. 'section': no border or radius and a transparent background so the block blends into the card or panel it's embedded in. */
  container?: 'card' | 'section';
  /** Per-instance syntax theme override. Shorthand for wrapping the block in <SyntaxTheme theme={...}>. Accepts a preset from @astryxdesign/core/theme/syntax or a theme created with defineSyntaxTheme(). Defaults to the nearest SyntaxTheme ancestor or the theme-level syntax colors. */
  syntaxTheme?: SyntaxThemeDefinition;
  /** Allow collapsing the code body into just the header bar. Starts expanded; a visible header becomes clickable when the code exceeds collapsibleThreshold lines. Headerless blocks never collapse, and removing the header expands a previously collapsed block. */
  isCollapsible?: boolean;
  /** Minimum number of lines before the collapse toggle appears. Below this threshold the code block renders normally even when isCollapsible is true. */
  collapsibleThreshold?: number;
  /** Fill the parent and be its vertical scroller: the header and the lines scroll together inside the block, and only the lines near what is in view mount (the block's line window follows its own scroll). For a screen whose whole body is one block (a source or JSON viewer): drop the screen's own ScrollView and give its props through `scrollProps`. `maxHeight` does not apply. Default false: the block sits in its parent's flow. */
  scrollable?: boolean;
  /** With `scrollable`: the scroll-view props a screen gives its body scroller (`contentInset`, `scrollIndicatorInsets`, `contentInsetAdjustmentBehavior`, `alwaysBounceVertical`, `refreshControl`, `contentContainerStyle`, `onScroll`, `onLayout` … and a ref to the scroll view; the router's `useScreenScrollProps()` result fits). The block's own scroll handling runs beside the given `onScroll`, `onLayout`, `onContentSizeChange`, `scrollEventThrottle` and ref, which all keep working. */
  scrollProps?: CodeBlockScrollProps;
  /** The number of the first line (default 1): line numbers, `highlightLines` and diff rows count from it, so blocks that split one long file keep its numbering. */
  firstLineNumber?: number;
}

export const CODE_BLOCK_CONTRACT: ContractData = {
  name: 'CodeBlock',
  baseTarget: 'root',
  core: {
    code: {kind: 'string', required: true},
    language: {kind: 'string', required: false, default: 'plaintext'},
    title: {kind: 'string', required: false},
    hasLanguageLabel: {kind: 'boolean', required: false, default: true},
    hasLineNumbers: {kind: 'boolean', required: false, default: false},
    highlightLines: {kind: 'array', required: false},
    isDiff: {kind: 'boolean', required: false, default: false},
    hasCopyButton: {kind: 'boolean', required: false, default: true},
    onCopy: {kind: 'fn', required: false},
    endContent: {kind: 'content', required: false},
    isWrapped: {kind: 'boolean', required: false, default: false},
    maxHeight: {kind: 'number', required: false},
    size: {kind: 'enum', required: false, values: ['sm', 'md'], default: 'md'},
    width: {
      kind: 'enum',
      required: false,
      values: ['content', 'fill'],
      default: 'fit-content',
    },
    container: {
      kind: 'enum',
      required: false,
      values: ['card', 'section'],
      default: 'card',
    },
    syntaxTheme: {kind: 'named', required: false},
    isCollapsible: {kind: 'boolean', required: false, default: false},
    collapsibleThreshold: {kind: 'number', required: false, default: 10},
    scrollable: {kind: 'boolean', required: false},
    scrollProps: {kind: 'named', required: false},
    firstLineNumber: {kind: 'number', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {width: {content: 'fit-content', fill: '100%'}},
  webOnly: [
    'startLineNumber',
    'onCopyError',
    'tokenizer',
    'highlightMode',
    'ref',
    'xstyle',
    'className',
    'style',
    'data-testid',
  ],
  divergesFromUpstream: ['scrollable', 'scrollProps', 'firstLineNumber'],
  typeOverrides: ['language', 'maxHeight'],
};
