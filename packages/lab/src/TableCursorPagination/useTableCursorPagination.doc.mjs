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
        'Any value, compared with Object.is. When it changes, the hook forgets its cursors and loads the first page again. Until that page arrives, the controls show page 1 with Previous and Next disabled. If that page fails, the earlier rows stay on screen beside error until a later request succeeds, such as retry. Derive it from the sort and filter state that loadPage reads, as a string or a stable object rather than a new array on each render.',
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
        'Display options for the pagination controls, the same that useTablePagination takes, such as variant, position, label, pageSizeOptions and onPageSizeChange. The hook supplies the page, the page count and the next-page state, and draws the controls with Pagination, so position cannot be none. A pick in the pageSizeOptions selector calls onPageSizeChange; when pageSize changes, the hook loads page 1 at the new size, once.',
    },
    {
      name: 'formatLoadingLabel',
      type: '(page: number) => string',
      description:
        'Returns the words that screen readers hear, politely, when a page starts to load, such as page => `Loading page ${page}`. A request that replaces one for the same page says nothing new. Translate them like your other labels.',
      required: true,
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
        'Pass it to Table as plugins={{pagination: plugin}}. It draws the pagination controls and the loading state: while a page loads, the table is aria-busy, the shown rows are dimmed and inert, and the controls are disabled beside a spinner. While the first page loads, placeholder rows show, up to five, in data mode with flat rows.',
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
      'Experimental adapter for a Table that pages through an API with opaque cursors instead of page numbers. Next requests the cursor that the shown page returned; Previous reuses the cursor that loaded the earlier page. Only the latest request can change the table. After the last page loads, the controls show page numbers, because each page then has a known cursor. While a page loads, the shown rows stay in place, dimmed and inert, the controls stay disabled beside a spinner, so a page press is ignored, and screen readers hear the formatLoadingLabel words when the page starts to load.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Show error with a retry action near the table. The hook keeps the shown rows when a request fails.',
      },
      {
        guidance: true,
        description:
          "Pass Table an emptyState only while isLoading is false. Table keeps a caller's empty state during the first load, beside the placeholder rows.",
      },
      {
        guidance: false,
        description:
          'Do not slice data again or combine this plugin with another pagination plugin. Each page already holds only its own rows.',
      },
      {
        guidance: false,
        description:
          'Do not rely on the hidden empty state with row expansion, tree data, grouped rows or a custom scroll wrapper. Table shows its empty state there while the first page loads; the table is still aria-busy. A custom scroll wrapper that renders afterTable also shows the placeholder rows beside it.',
      },
    ],
  },
};
