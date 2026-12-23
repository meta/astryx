// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'RichTextEditorLinkPopoverPlugin',
  subComponentOf: 'RichTextEditor',
  description:
    'Shows a popover for the link at the caret, with its address, Open in new tab, Edit and Remove, in the plugins slot of RichTextEditor.',
  displayName: 'Rich Text Editor Link Popover Plugin',
  keywords: ['richtext', 'link', 'popover', 'edit link', 'plugin'],
  props: [
    {
      name: 'hasNewTabLinks',
      type: 'boolean',
      description:
        'Whether a link the popover edits opens in a new tab: target="_blank" and rel="noopener noreferrer", as RichTextEditorToolbar writes them. Off, an edited link has neither.',
      default: 'true',
    },
    {
      name: 'ref',
      type: 'Ref<HTMLDivElement>',
      description:
        "Ref to the popover's surface. className, style, xstyle, data-* and other aria-* attributes reach the same element; the popover keeps its own role and name.",
    },
  ],
  usage: {
    description:
      'With the caret in a link (a click on it, or arrowing into it) while the editor has focus, it shows a popover under the caret\u2019s line, or under the link itself inside a table, with the link\u2019s address, Open in new tab, Edit and Remove. Edit, or Cmd/Ctrl+K with the caret in a link, shows the link form the toolbar uses. Alt+F10 (Option+F10 on a Mac) moves focus into the popover, and Escape returns focus to the text with the caret kept. Cmd-click (Ctrl-click off Apple platforms) opens a link in a new tab. Resting the pointer on a link does nothing.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Pass it as plugins={<RichTextEditorLinkPopoverPlugin />}. Without it, the editor\u2019s links behave as they do with no plugin.',
      },
      {
        guidance: false,
        description:
          "Render it outside RichTextEditor's plugins slot: it needs the editor's Lexical composer.",
      },
    ],
  },
};
