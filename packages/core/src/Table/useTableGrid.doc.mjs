// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'useTableGrid',
  subComponentOf: 'Table',
  displayName: 'useTableGrid',
  description:
    "Hook that returns a TablePlugin which turns a flat data table into a grid that people move through with the keyboard. The body rows share one Tab stop. Up and Down move between rows, Home and End jump to the first and last rows, and PageUp and PageDown move by the rows on screen. The inline-end arrow (Right in left-to-right text) moves into the row's buttons, links and checkboxes, and the inline-start arrow or Escape moves back to the row. A text field in a cell keeps its own arrow keys; Tab moves between the controls of its row. The table's role becomes grid, so give the Table an aria-label or aria-labelledby, and an idKey that gives every row a unique key. Enter and Space on a row reach the row's own handlers, with no default prevented. Without a unique key for every row, and with tree rows, row expansion, grouped rows, row windowing or a role of your own on the Table, the plugin does nothing and warns in development.",
  props: [],
  examples: [
    {
      label: 'Keyboard row navigation',
      code: `const grid = useTableGrid<Person>();

<Table
  aria-label="People"
  data={people}
  columns={columns}
  idKey="id"
  plugins={{grid}}
/>;`,
    },
  ],
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsDense = {
  description:
    "Returns a TablePlugin: flat data table becomes a grid with row focus. One Tab stop for body rows; Up/Down rows, Home/End first/last, PageUp/PageDown by rows on screen; inline-end arrow into the row's controls, inline-start or Escape back. Text fields keep their arrows; Tab moves between their row's controls. Role becomes grid: name the Table; idKey must give unique keys. Enter/Space reach the row's own handlers, not prevented. Inert, with a dev warning, on missing/duplicate keys, tree/detail/grouped rows, row windowing or a caller role.",
  propDescriptions: {},
};
