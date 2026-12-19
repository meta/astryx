// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useTableCellPlaceholder.doc.mjs
 * @input A pending-cell predicate for Table body cells
 * @output Consumer documentation for useTableCellPlaceholder
 * @position Discoverable Table plugin documentation
 */

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docs = {
  name: 'useTableCellPlaceholder',
  displayName: 'useTableCellPlaceholder',
  subComponentOf: 'Table',
  description:
    'Show a placeholder in each body cell of your own columns in a data-driven Table that is still loading, while the cells that are ready show their values. A cell is loading while isPending returns true for it, or while its content suspends. The placeholder sits inside the cell, so the cell keeps its column, alignment, pinning and menu, and screen readers read the cell as loading.',
  usage: {
    description:
      'Call useTableCellPlaceholder<T>({isPending}) and pass the result to <Table plugins={{placeholder}} />. isPending(item, columnKey) runs for each mounted body cell of your own columns, never for a column a plugin adds such as the selection, expansion, row-number or row-status column, so those keep their controls. Return true while the cell value is loading, and Table shows the placeholder without calling the column renderer. A control a plugin renders inside one of your columns is part of that cell and can be replaced by its placeholder. The tree column keeps its indent and expand control while the tree plugin still renders it, including when another plugin copies the column without replacing its renderer. If another plugin replaces that renderer, the pending or suspended cell shows only the placeholder. Keep isPending stable (for example with useCallback) while its answers do not change: a new function re-renders the cells. Without isPending, the plugin still catches a cell whose renderCell suspends (for example with React use) and shows the placeholder in that cell only. A cell that throws is not caught here: its error reaches the row boundary of useTableErrorBoundary when the Table has one, else the nearest error boundary outside Table. In children mode the plugin does nothing and warns in development.',
  },
  props: [
    {
      name: 'isPending',
      type: '(item: T, columnKey: string) => boolean',
      required: false,
      description:
        'Whether the cell value is still loading. True shows the placeholder, and Table does not call the column renderer for that cell. Called only for your own columns, never for a column a plugin adds.',
    },
  ],
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsDense = {
  description:
    'TablePlugin<T>: a placeholder inside each pending or suspending body cell of your own columns; ready cells render. The cell keeps its attributes and reads as loading to screen readers.',
  propDescriptions: {
    isPending:
      '(item, columnKey) => boolean, for your own columns only. True: placeholder, renderer not called. Keep it stable.',
  },
};
