// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'RichTextEditorSelectionToolbar',
  subComponentOf: 'RichTextEditor',
  description:
    'Shows a format bar beside selected text, with the format buttons and Link, in the plugins slot of RichTextEditor.',
  displayName: 'Rich Text Editor Selection Toolbar',
  keywords: [
    'richtext',
    'selection',
    'format bar',
    'floating toolbar',
    'bubble menu',
    'plugin',
  ],
  props: [
    {
      name: 'hasNewTabLinks',
      type: 'boolean',
      description:
        'Whether links created from the bar open in a new tab: target="_blank" and rel="noopener noreferrer", as RichTextEditorToolbar writes them. Match the value given to RichTextEditorToolbar.',
      default: 'true',
    },
    {
      name: 'ref',
      type: 'Ref<HTMLDivElement>',
      description:
        "Ref to the toolbar's root element. className, style and xstyle reach the same element; data-*, other aria-* attributes and DOM handlers reach the toolbar inside it, which keeps its own role and name.",
    },
  ],
  usage: {
    description:
      'With a selection with visible text in an editable, focused editor, it shows a bar beside the selection: above a one-line or upward selection, below a downward one, flipping for room. The bar holds bold, italic, underline, strikethrough, inline code and Link; in a table cell selection, or while the editor’s built-in link plugin is turned off (a `link` entry of `<></>`), it shows the format buttons without Link. It never takes focus when it appears. Alt+F10 (Option+F10 on a Mac) moves focus into it, arrow keys move along it, and Escape returns focus to the text with the selection kept. Cmd/Ctrl+K opens its link popover when no top toolbar took the key. A read-only or disabled editor shows no bar.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Pass it as plugins={<RichTextEditorSelectionToolbar />}. To turn it off, leave it out; it has no other switch.',
      },
      {
        guidance: false,
        description:
          "Render it outside RichTextEditor's plugins slot: it needs the editor's Lexical composer.",
      },
    ],
  },
};
