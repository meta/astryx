// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export default {
  type: 'function',
  name: 'useTableRelayPagination',
  displayName: 'useTableRelayPagination',
  importPath: '@astryxdesign/lab',
  relatedComponents: ['Table', 'Pagination'],
  relatedHooks: ['useTablePagination'],
  params: [
    {
      name: 'connection',
      type: '{edges?: ReadonlyArray<{node?: T | null} | null | undefined> | null; pageInfo: {hasNextPage: boolean}} | null | undefined',
      description:
        'The connection as your GraphQL client stores it. Its edges grow as loadNext appends pages. Missing edges and missing nodes are skipped.',
      required: true,
    },
    {
      name: 'loadNext',
      type: '(count: number) => PromiseLike<unknown>',
      description:
        'Asks your client to append count edges. Settle the promise when the request ends. With a client that reports completion through a callback, wrap the call in a promise.',
      required: true,
    },
    {
      name: 'isLoadingNext',
      type: 'boolean',
      description:
        "Your client's own flag for a loadNext call in flight, such as the isLoadingNext that Relay's usePaginationFragment returns. With it, the hook starts a call only when no call runs, and when the client reports that a call ended without settling the promise (a refetch dropped it), the hook asks again. Without it, the hook forgets a call when resetKey changes or the connection gets shorter than the call's start count, and a client that keeps that call running can then see a second call.",
    },
    {
      name: 'resetKey',
      type: 'unknown',
      description:
        'Any value, compared with Object.is. When it changes, the table returns to the first page, and the state of the earlier query (busy, error) goes away at once. Derive it from the variables your client refetches the connection with, as a string or a stable object rather than a new array on each render.',
    },
    {
      name: 'pageSize',
      type: 'number',
      description: 'Rows per page. A change returns to the first page.',
      default: '10',
    },
    {
      name: 'pagination',
      type: "Omit<UseTablePaginationConfig, 'page' | 'onPageChange' | 'totalItems' | 'totalPages' | 'hasMore' | 'pageSize' | 'position'> & {position?: 'below' | 'above' | 'both'}",
      description:
        'Display options for the pagination controls, the same that useTablePagination takes, such as variant, position, label, pageSizeOptions and onPageSizeChange. The hook supplies the page, the page count and the next-page state, and draws the controls with Pagination, so position cannot be none. A pick in the pageSizeOptions selector calls onPageSizeChange; when pageSize changes, the table returns to page 1 and asks loadNext for the missing edges of that page, once.',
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
        'The nodes of the shown page. Pass them to Table data. They stay in place while more edges load.',
    },
    {
      name: 'plugin',
      type: 'TablePlugin<T>',
      description:
        'Pass it to Table as plugins={{pagination: plugin}}. It draws the pagination controls and the loading state: while the requested page waits for loadNext, the table is aria-busy, the shown rows are dimmed and inert, and the controls are disabled beside a spinner. While the first edges load, placeholder rows show, up to five, in data mode with flat rows.',
    },
    {
      name: 'page',
      type: 'number',
      description: 'The shown page, from 1.',
    },
    {
      name: 'isLoading',
      type: 'boolean',
      description: 'True while the requested page waits for a loadNext call.',
    },
    {
      name: 'error',
      type: 'Error | null',
      description:
        'Why the latest loadNext call failed, or null. A rejection that is not an Error becomes the cause of one.',
    },
    {
      name: 'retry',
      type: '() => void',
      description:
        'Calls loadNext again for the missing edges after a failure or when a completed call publishes no new edges. It starts no call while a call is in flight or when the requested page is full.',
    },
  ],
  usage: {
    description:
      'Experimental adapter that pages a Table through a Relay-style connection without a GraphQL client dependency. While no page loads, pages that are already loaded show at once; during a load the controls stay disabled until it settles. A later page calls loadNext for the missing edges, keeps the shown page in place while they load, and shows the new page when they reach the connection. A page that the loaded edges do not fill, for example after a page-size increase or a refetch that shortens the connection, asks for its missing edges too. With isLoadingNext, one loadNext call runs at a time: the hook starts a call only while the client runs none. A refetch drops the call in flight in a client such as Relay, and that call never settles; the flag tells the hook that the call ended, and the hook asks again. When the connection has no next page, the controls show page numbers in the default pages variant, and the count variant shows the range of the loaded rows. While a page loads, the shown rows stay in place, dimmed and inert, the controls stay disabled beside a spinner, so a page press is ignored, and screen readers hear the formatLoadingLabel words when the page starts to load.',
    bestPractices: [
      {
        guidance: true,
        description:
          "Pass Table an emptyState only while isLoading is false. Table keeps a caller's empty state during the first load, beside the placeholder rows. With a custom scroll wrapper that renders afterTable, Table shows its own empty state beside them too.",
      },
      {
        guidance: true,
        description:
          'Pass the connection object from your client unchanged, so each new edge reaches the table.',
      },
      {
        guidance: true,
        description:
          "Pass your client's isLoadingNext flag, so a refresh during a load does not leave the table waiting for a call the client dropped.",
      },
      {
        guidance: false,
        description:
          'Do not call loadNext yourself for this table. The hook asks for the edges that the requested page lacks.',
      },
    ],
  },
};
