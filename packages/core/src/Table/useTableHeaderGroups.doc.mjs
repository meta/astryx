// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export const docs = {
  name: 'useTableHeaderGroups',
  displayName: 'useTableHeaderGroups',
  keywords: [
    'table',
    'column groups',
    'grouped columns',
    'header groups',
    'multi-level header',
    'colspan',
  ],
  params: [],
  returns: [
    {
      name: 'plugin',
      type: 'TablePlugin<T>',
      description:
        "A Table plugin to pass in Table's plugins. It turns on the group header rows; it has no options.",
    },
  ],
  usage: {
    description:
      "Turns on group header rows: one row for each level of the columns' headerGroups, above the column header row. Adjacent columns that list the same group keys share one group header cell, which heads every column it spans; a column without a group gets an empty cell above it. Groups follow hidden, moved, pinned and windowed columns, and sorting, selection and resize stay in the column header row. Without this plugin, Table ignores headerGroups.",
    bestPractices: [
      {
        guidance: true,
        description:
          'Give each grouped column the same group object, or the same key, for every column the group spans, outermost group first.',
      },
      {
        guidance: false,
        description:
          'Put a sort control or other control in a group header; group cells only name their columns, and controls stay on the column headers.',
      },
    ],
  },
  relatedComponents: ['Table'],
  relatedHooks: ['useTableStickyColumns', 'useTableColumnsVirtualization'],
  importPath: '@astryxdesign/core/Table',
};

/** @type {import('@astryxdesign/cli/authoring').HookTranslationDoc} */
export const docsDense = {
  description:
    "Returns a TablePlugin that renders one group header row per level of the columns' headerGroups above the column header row. Without it, Table ignores headerGroups.",
  usage: {
    description:
      'Adjacent columns with the same group keys share a cell that heads the columns it spans. Groups follow hidden, moved, pinned and windowed columns; controls stay on the column headers.',
  },
};
