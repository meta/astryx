// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'RichTextEditorTablePlugin',
  subComponentOf: 'RichTextEditor',
  description:
    "RichText's own table plugin, which RichTextEditor and RichTextView render by default. Pass it as the table entry of named plugins to change a table setting.",
  displayName: 'Rich Text Editor Table Plugin',
  keywords: ['richtext', 'table', 'merged cells', 'plugin'],
  props: [
    {
      name: 'hasCellMerge',
      type: 'boolean',
      description:
        'Whether a table keeps merged cells. When false, merged cells split into single cells when a document opens or a table is pasted.',
      default: 'true',
    },
  ],
  usage: {
    description:
      "Renders Lexical's TablePlugin with RichText's table settings: Tab keeps its editor meaning inside a table, arrow keys move between cells, cells take no background color, and a wide table scrolls inside its own region. RichText's other table behavior (pasted tables and minimum column widths) stays with the editor whichever table plugin it renders.",
    bestPractices: [
      {
        guidance: true,
        description:
          'Pass it as plugins={{table: <RichTextEditorTablePlugin hasCellMerge={false} />}} to split merged cells into single cells, in RichTextEditor and RichTextView alike.',
      },
      {
        guidance: false,
        description:
          "Pass Lexical's TablePlugin as the table entry to change one setting: it drops RichText's table settings, such as the scroll region and Tab handling.",
      },
    ],
  },
};
