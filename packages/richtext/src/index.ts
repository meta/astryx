// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file index.ts
 * @input Imports RichTextEditor, RichTextView, the toolbars, and the
 *   Markdown and link helpers, with their types
 * @output Public API surface for @astryxdesign/richtext
 * @position Package entry point (barrel) for @astryxdesign/richtext — the
 *   Lexical-based rich text editor and viewer, promoted out of
 *   @astryxdesign/lab so it can be canaried independently.
 *
 * SYNC: When modified, update this header, /packages/richtext/README.md,
 *   /packages/richtext/src/publicSurface.test.ts, and the editor component doc
 *   files.
 */

// Exports only what a caller builds with (spec:AST-061/DEC-8). The generated
// editor theme classes and the autolink regular expressions stay internal.
// Lexical's `Transformer` type comes from `@lexical/markdown`.
// `publicSurface.test.ts` holds the runtime list.
export {RichTextEditor} from './RichTextEditor';
export type {
  RichTextEditorPlugins,
  RichTextEditorProps,
  RichTextEditorRef,
  RichTextEditorStatus,
  RichTextEditorStatusType,
  RichTextEditorSize,
} from './RichTextEditor';

export {RichTextView} from './RichTextView';
export type {RichTextViewPlugins, RichTextViewProps} from './RichTextView';

export {
  markdownToEditorStateJSON,
  editorStateJSONToMarkdown,
} from './markdownSerializers';
export type {MarkdownSerializerOptions} from './markdownSerializers';
export {
  createRichTextExtension,
  RichTextExtensionError,
} from './markdownExtensions';
export type {RichTextMarkdownExtension} from './markdownExtensions';

export {
  RichTextEditorToolbar,
  RICHTEXT_ICON_KEYS,
} from './RichTextEditorToolbar';
export type {RichTextEditorToolbarProps} from './RichTextEditorToolbar';

export {RichTextEditorSelectionToolbar} from './RichTextEditorSelectionToolbar';
export type {RichTextEditorSelectionToolbarProps} from './RichTextEditorSelectionToolbar';

export {
  RichTextEditorAutoLinkPlugin,
  DEFAULT_LINK_MATCHERS,
  NEW_TAB_LINK_ATTRIBUTES,
} from './RichTextEditorAutoLinkPlugin';
export type {RichTextEditorAutoLinkPluginProps} from './RichTextEditorAutoLinkPlugin';

export {RichTextEditorLinkPopoverPlugin} from './RichTextEditorLinkPopoverPlugin';
export type {RichTextEditorLinkPopoverPluginProps} from './RichTextEditorLinkPopoverPlugin';
export {RichTextEditorTablePlugin} from './RichTextEditorTablePlugin';
export type {RichTextEditorTablePluginProps} from './RichTextEditorTablePlugin';

export {sanitizeUrl, validateUrl} from './linkUtils';
