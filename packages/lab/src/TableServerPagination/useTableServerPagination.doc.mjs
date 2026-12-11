// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export default {
  type: 'function',
  name: 'useTableServerPagination',
  displayName: 'useTableServerPagination',
  importPath: '@astryxdesign/lab',
  relatedComponents: ['Table', 'Pagination'],
  relatedHooks: ['useTablePagination'],
  params: [
    {
      name: 'config',
      type: 'UseTableServerPaginationConfig<T>',
      description: 'How pages load: the `config.*` fields below.',
      required: true,
    },
    {
      name: 'config.loadPage',
      type: '(request: {page: number; pageSize: number; signal: AbortSignal}) => Promise<{rows: T[]; totalItems: number}>',
      description:
        'Fetches one page, numbered from 1, and the number of rows on all pages. Pass the signal to your fetch call: it aborts when a newer request, a reset, or an unmount replaces the request.',
      required: true,
    },
    {
      name: 'config.resetKey',
      type: 'unknown',
      description:
        'Any value, compared with Object.is. When it changes, the hook loads the first page again. If that page fails, the earlier rows stay on screen until a later request succeeds, such as retry. error holds the failure until the next request starts. Derive it from the sort and filter state that loadPage reads, as a string or a stable object rather than a new array on each render.',
    },
    {
      name: 'config.pageSize',
      type: 'number',
      description:
        'Rows per page, passed to loadPage. A change returns to the first page.',
      default: '10',
    },
    {
      name: 'config.pagination',
      type: "Omit<UseTablePaginationConfig, 'page' | 'onPageChange' | 'totalItems' | 'totalPages' | 'hasMore' | 'pageSize'>",
      description:
        'Display options for the pagination controls, the same that useTablePagination takes, such as variant, position, label, pageSizeOptions and onPageSizeChange. The hook supplies the page and the row count, and draws the controls with Pagination. A pick in the pageSizeOptions selector calls onPageSizeChange; when pageSize changes, the hook loads page 1 at the new size, once.',
    },
    {
      name: 'config.formatLoadingLabel',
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
      name: 'totalItems',
      type: 'number',
      description:
        'The row count that the shown page reported, or 0 before the first page loads.',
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
      'Experimental adapter for a Table whose server returns one numbered page and the total row count. The controls offer every page, and only the latest request can change the table. When rows were removed and the requested page is past the new last page, the hook loads the last page instead. While a page loads, the shown rows stay in place, dimmed and inert, the controls stay disabled beside a spinner, so a page press is ignored, and screen readers hear the formatLoadingLabel words when the page starts to load.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Show error with a retry action near the table, in a live region such as an error Banner with role="alert", so screen readers hear it. The hook keeps the shown rows when a request fails.',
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
