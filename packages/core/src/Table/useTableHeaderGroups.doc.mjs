// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'useTableHeaderGroups',
  subComponentOf: 'Table',
  displayName: 'useTableHeaderGroups',
  description:
    "Hook that returns a TablePlugin which turns on group header rows: one row for each level of the columns' headerGroups, above the column header row. Adjacent columns that list the same group keys share one group header cell, which heads every column it spans; a column without a group gets an empty cell above it. Groups follow hidden, moved and pinned columns, and sorting, selection and resize stay in the column header row. Without this plugin, Table ignores headerGroups.",
  props: [],
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsDense = {
  description:
    "Returns a TablePlugin that renders one group header row per level of the columns' headerGroups above the column header row. Adjacent columns with the same group keys share a cell that heads the columns it spans. Without it, Table ignores headerGroups.",
  propDescriptions: {},
};
