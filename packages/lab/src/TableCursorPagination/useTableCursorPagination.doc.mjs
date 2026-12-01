// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export default {
  type: 'function',
  name: 'useTableCursorPagination',
  displayName: 'useTableCursorPagination',
  importPath: '@astryxdesign/lab',
  relatedComponents: ['Table', 'Pagination'],
  relatedHooks: ['useTablePagination'],
  params: [
    {
      name: 'loadPage',
      type: '(request: {cursor: C | null; pageSize: number; signal: AbortSignal}) => Promise<{rows: T[]; nextCursor: C | null}>',
      description:
        'Fetches one page. The first page gets a null cursor. Return the cursor for the next page, or null on the last page. Pass the signal to your fetch call: it aborts when a newer request, a reset, or an unmount replaces the request.',
      required: true,
    },
    {
      name: 'resetKey',
      type: 'unknown',
      description:
        'Any value, compared with Object.is. When it changes, the hook forgets its cursors and loads the first page again. Until that page arrives, the controls show page 1 with Previous and Next disabled. Derive it from the sort and filter state that loadPage reads, as a string or a stable object rather than a new array on each render.',
    },
    {
      name: 'pageSize',
      type: 'number',
      description:
        'Rows per page, passed to loadPage. A change returns to the first page.',
      default: '10',
    },
    {
      name: 'pagination',
      type: "Omit<UseTablePaginationConfig, 'page' | 'onPageChange' | 'totalItems' | 'totalPages' | 'hasMore' | 'pageSize' | 'position'> & {position?: 'below' | 'above' | 'both'}",
      description:
        'Display options passed to useTablePagination, such as variant, position, label, pageSizeOptions and onPageSizeChange. The hook supplies the page, the page count and the next-page state, and draws the controls, so position cannot be none.',
    },
  ],
  returns: [
    {
      name: 'data',
      type: 'T[]',
      description:
        'The rows of the shown page. Pass them to Table data. They stay in place while another page loads.',
    },
    {
      name: 'plugin',
      type: 'TablePlugin<T>',
      description:
        'Pass it to Table as plugins={{pagination: plugin}}. It draws the pagination controls and marks the table aria-busy while a page loads.',
    },
    {
      name: 'page',
      type: 'number',
      description: 'The shown page, from 1.',
    },
    {
      name: 'isLoading',
      type: 'boolean',
      description: 'True while a page request is in flight.',
    },
    {
      name: 'error',
      type: 'Error | null',
      description:
        'Why the latest request failed, or null. A rejection that is not an Error becomes the cause of one. The shown page stays in place.',
    },
    {
      name: 'retry',
      type: '() => void',
      description: 'Requests the latest requested page again.',
    },
  ],
  usage: {
    description:
      'Experimental adapter for a Table that pages through an API with opaque cursors instead of page numbers. Next requests the cursor that the shown page returned; Previous reuses the cursor that loaded the earlier page. Only the latest request can change the table. After the last page loads, the controls show page numbers, because each page then has a known cursor.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Show error with a retry action near the table. The hook keeps the shown rows when a request fails.',
      },
      {
        guidance: false,
        description:
          'Do not slice data again or combine this plugin with another pagination plugin. Each page already holds only its own rows.',
      },
      {
        guidance: false,
        description:
          'Do not rely on the hidden empty state with row expansion, tree data, grouped rows or a custom scroll wrapper. Table shows its empty state there while the first page loads; the table is still aria-busy.',
      },
    ],
  },
};
