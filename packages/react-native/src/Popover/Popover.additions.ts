// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Popover',
  doc: {file: 'Popover/Popover', component: 'Popover'},
  baseTarget: 'trigger',
  slots: {children: 'content', content: 'content'},
  sameMeaning: {children: "the component's content, as on the web"},
  divergesFromUpstream: {
    triggerWidth:
      "a table row or card wrapped in a Popover keeps its width: the web's anchor is a block element that takes its parent's width; here the trigger wrapper hugs by default (a button), and 'fill' stretches it like a block child",
    sheetTitle:
      "Core's sheet form is a hug BottomSheet with only a hidden name; a title draws a header row with the title and a Done button that closes it",
  },
  libraryProps: {
    triggerWidth: {
      type: {kind: 'enum', values: ['hug', 'fill']},
      optional: true,
      doc: "The trigger's width: 'hug' (default) keeps its own width, as a button; 'fill' stretches it across its parent, as the web's block anchor (a row or card that opens a popover).",
    },
    sheetTitle: {
      type: {kind: 'string'},
      optional: true,
      doc: "With presentation 'bottom-sheet' or 'adaptive' on a compact screen: a header row above the content with this title and a Done button that closes the sheet (the visible title; `label` stays the spoken name when given).",
    },
  },
};
