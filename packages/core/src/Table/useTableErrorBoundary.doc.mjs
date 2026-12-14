// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useTableErrorBoundary.doc.mjs
 * @input Error content and an error reporter for Table rows
 * @output Consumer documentation for useTableErrorBoundary
 * @position Discoverable Table plugin documentation
 */

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docs = {
  name: 'useTableErrorBoundary',
  displayName: 'useTableErrorBoundary',
  subComponentOf: 'Table',
  description:
    'Keep a data-driven Table usable when a cell of one of its data rows throws while it renders in the browser. That row shows one error cell across its columns, with an error icon and a short message, and every other row renders. The failed row keeps its place and its row state, and renders its cells again when its item\u2019s values or the columns change.',
  usage: {
    description:
      'Call useTableErrorBoundary<T>({renderError, onError}) and pass the result to <Table plugins={{errors}} />. Both options are optional. renderError(error, item) replaces the default error content with whatever it returns, so null leaves the error cell empty; if it throws, the row shows the default. onError(error, item) runs once for each failure, after the failed row shows, so you can report it; Table calls the function of the last committed render. Keep renderError and your columns stable while they do not change: a new renderError re-renders the rows, and new column objects retry a failed row, which reports it again. An item whose values change retries its row too. The boundary covers a cell of one of its data rows while it renders in the browser, including a cell that suspends and then fails. Errors in event handlers and asynchronous callbacks, such as a request\u2019s then or catch, reach no error boundary, except an Action\u2019s: React sends it to the boundary above the hook or form that started it. An Action from a useTransition, useActionState or form inside a cell fails its row; one from a hook in the component that renders the Table removes the Table; React\u2019s own startTransition export reaches no boundary. A cell that reads a rejected request with React use fails its row. A throw while rendering anything outside those cells still removes the Table: a column header, content a useTableGroupedRows group header renders, emptyState content, an expanded row detail panel, a row callback a plugin calls in its row ref (such as the selection\u2019s getIsItemSelected), an idKey function in a Table without virtualization, or a server render. A plugin transform that throws is skipped instead: Table renders without it, and the row does not fail. With row windowing, a failed row that scrolls out and back in renders its cells again, and reports again if it fails again. With column windowing, the error cell spans the row as a row gap does. A failed row is not announced; its message is part of the table content. Combine it with useTableCellPlaceholder to show placeholders for cells that are still loading. In children mode the plugin does nothing and warns in development.',
  },
  props: [
    {
      name: 'renderError',
      type: '(error: unknown, item: T) => ReactNode',
      required: false,
      description:
        'Content a failed row shows across its columns, whatever it returns (null leaves the cell empty). Without it, an error icon and a short message. If it throws, the default shows.',
    },
    {
      name: 'onError',
      type: '(error: unknown, item: T) => void',
      required: false,
      description:
        'Called once for each row failure, after the failed row shows. Table calls the function of the last committed render. If the function throws, the failed row and the other rows stay visible.',
    },
  ],
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsDense = {
  description:
    'TablePlugin<T>: a data row whose cell throws while rendering in the browser shows one error cell across its columns; other rows render. Retries when the item\u2019s values or columns change. Not announced. Column headers, group header content, emptyState, detail panels, row-ref callbacks, idKey without virtualization and server renders are not covered; a throwing plugin transform is skipped and the row does not fail.',
  propDescriptions: {
    renderError:
      '(error, item) => ReactNode replacing the default icon and message. Keep it stable.',
    onError:
      '(error, item) => void, once per failure, after the failed row shows.',
  },
};
