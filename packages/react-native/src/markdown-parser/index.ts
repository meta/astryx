// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `@astryxdesign/react-native/markdown`: public. The parser the Markdown component draws from, for apps that walk the
 * same tree themselves (an outline, a custom block, text for search or sharing). One implementation:
 * src/Markdown/internal/parse.ts (blocks) and internal/inline.ts (inlines); this entry only chooses the public names,
 * so the component and an app get the same tree for the same source and options.
 *
 * **Not core's tree.** Core's `@astryxdesign/core/Markdown/parser` has `parseMarkdown` / `BlockNode` / `InlineNode` with
 * another shape, so these names are deliberately different. This tree follows mdast's words: a heading has `depth` (core:
 * `level`), a code block is `code` with `value` (core: `codeblock` with `content`), a rule is `thematicBreak` (core:
 * `hr`), inline emphasis is `strong` / `emphasis` / `delete` (core: `bold` / `italic` / `strikethrough`), text and code
 * spans carry `value` (core: `content`), a table has `header` / `align` with `'start' | 'center' | 'end'` (core:
 * `headers` / `alignments` with left/right), a task item's `checked` is `boolean | null` (core: optional boolean), and
 * raw HTML is an `html` block kept as text. There are no citation, block image, math or plugin nodes.
 *
 * **Links and images are as written.** A `link`'s `href` and an `image`'s `src` are the source's text: `javascript:`,
 * `intent:` or `data:` come through. The component applies its policy when it draws: a link `isAcceptedHref` rejects is
 * plain words, an image source `isAcceptedImageSource` rejects (every `data:` URL too) is its alt text. An app that opens
 * links or loads images from this tree applies the same two checks, exported here. The component also shifts heading
 * depths by its `headingLevelStart`.
 *
 * Text: `markdownInlineText` reads an inline run's words (as a screen reader or an image alt does); for a document, join
 * it over the blocks' inline children (a heading's and a paragraph's `children`, a table's cells, list items' blocks).
 *
 * The folder is `markdown-parser`, not `markdown`, because `src/Markdown` (the component) would be the same folder on a
 * case-insensitive file system; the package `exports` map names the entry `./markdown`.
 */
import type {
  BlockNode,
  InlineNode,
  ListItem,
  ParseOptions,
  TableAlign,
} from '../Markdown/internal/parse';

export {
  parseMarkdown as parseMarkdownDocument,
  parseInlineMarkdown as parseMarkdownInline,
} from '../Markdown/internal/parse';
export {plainText as markdownInlineText} from '../Markdown/internal/inline';
export {isAcceptedHref, isAcceptedImageSource} from '../internal/href';

/** One block of a parsed document: heading, paragraph, code, blockquote, list, thematicBreak, table or html. */
export type MarkdownBlock = BlockNode;
/** One inline node: text, strong, emphasis, delete, code, link, image, break or softbreak. */
export type MarkdownInline = InlineNode;
/** A list item: its blocks, and its GFM task state (`true` `[x]`, `false` `[ ]`, `null` for a plain item). */
export type MarkdownListItem = ListItem;
/** A table column's alignment, in logical terms. */
export type MarkdownTableAlign = TableAlign;
/** Parse options: `autolink: 'gfm'` also links GFM literal autolinks (off by default, like the component's prop). */
export type MarkdownParseOptions = ParseOptions;
