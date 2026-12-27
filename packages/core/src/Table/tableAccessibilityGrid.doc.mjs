// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'tableAccessibilityGrid',
  subComponentOf: 'Table',
  displayName: 'tableAccessibilityGrid',
  description:
    "The grid accessibility module, a constant you pass to the Table's accessibility prop. It turns a flat data table into a grid that people move through with the keyboard. The body rows share one Tab stop. Up and Down move between rows, Home and End jump to the first and last rows, and PageUp and PageDown move by the rows on screen. The inline-end arrow (Right in left-to-right text) moves into the row's buttons, links and checkboxes, the inline-start arrow moves back through the row's controls to the row, and Escape moves to the row. A text field in a cell keeps its own arrow keys; Tab moves between the controls of its row. The table's role becomes grid, so give the Table an aria-label or aria-labelledby, and an idKey that gives every row a unique key. With useTableSelection, the grid is multiselectable and each unselected selectable row reads as not selected. Enter and Space on a row reach the row's other handlers, with no default prevented. Without a unique key for every row, and with tree rows, row expansion, grouped rows, row windowing or a role of your own on the Table, the module does nothing and warns in development.",
  props: [],
  examples: [
    {
      label: 'Keyboard row navigation',
      code: `<Table
  aria-label="People"
  data={people}
  columns={columns}
  idKey="id"
  accessibility={tableAccessibilityGrid}
/>;`,
    },
  ],
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsDense = {
  description:
    "Constant for Table accessibility: flat data table becomes a grid with row focus. One Tab stop for body rows; Up/Down rows, Home/End first/last, PageUp/PageDown by rows on screen; inline-end arrow into the row's controls, inline-start back through them to the row, Escape to the row. Text fields keep their arrows; Tab moves between their row's controls. Role becomes grid: name the Table; idKey must give unique keys. With useTableSelection: aria-multiselectable, unselected selectable rows aria-selected=false. Enter/Space reach the row's other handlers, not prevented. Inert, with a dev warning, on missing/duplicate keys, tree/detail/grouped rows, row windowing or a caller role.",
  propDescriptions: {},
};
