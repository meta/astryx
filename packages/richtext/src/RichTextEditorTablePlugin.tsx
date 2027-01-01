// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file RichTextEditorTablePlugin.tsx
 * @input Lexical's `TablePlugin`
 * @output `RichTextEditorTablePlugin` and its props: the table plugin
 *   RichTextEditor and RichTextView render by default
 * @position @astryxdesign/richtext: pass it as the `table` entry of named
 *   `plugins` to change a table setting and keep RichText's table layout
 *
 * SYNC: When modified, update:
 * - /packages/richtext/src/index.ts (exports / barrel)
 * - /packages/richtext/src/RichTextEditorTablePlugin.doc.mjs (component docs)
 * - /packages/richtext/src/RichTextEditorTablePlugin.test.tsx (tests)
 * - /packages/richtext/src/RichTextEditor.namedPlugins.test.tsx (tests)
 */

import {TablePlugin} from '@lexical/react/LexicalTablePlugin';

export interface RichTextEditorTablePluginProps {
  /**
   * Whether a table keeps merged cells. When false, merged cells split into
   * single cells when a document opens or a table is pasted.
   * @default true
   */
  hasCellMerge?: boolean;
}

/**
 * RichText's table plugin. Merged cells stay merged, Tab keeps its editor
 * meaning inside a table, arrow keys move between cells, cells take no
 * background color, and a wide table scrolls inside its own region.
 */
export function RichTextEditorTablePlugin({
  hasCellMerge = true,
}: RichTextEditorTablePluginProps) {
  return (
    <TablePlugin
      hasCellMerge={hasCellMerge}
      hasCellBackgroundColor={false}
      hasTabHandler={false}
      hasHorizontalScroll
    />
  );
}
