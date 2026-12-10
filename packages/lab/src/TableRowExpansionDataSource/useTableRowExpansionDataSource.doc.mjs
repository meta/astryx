// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export default {
  type: 'function',
  name: 'useTableRowExpansionDataSource',
  displayName: 'useTableRowExpansionDataSource',
  importPath: '@astryxdesign/lab',
  relatedComponents: ['Table'],
  relatedHooks: ['useTableRowExpansion'],
  params: [
    {
      name: 'config',
      type: 'UseTableRowExpansionDataSourceConfig<T, D>',
      description:
        'The rows and how their details load: the `config.*` fields below.',
      required: true,
    },
    {
      name: 'config.getRowKey',
      type: '(item: T) => string',
      description:
        'Returns the row key. Use the same function that you pass to useTableRowExpansion.',
      required: true,
    },
    {
      name: 'config.loadContent',
      type: '(item: T, options: {signal: AbortSignal}) => Promise<D>',
      description:
        'Fetches the detail content of one row when its panel opens. Pass the signal to your fetch call: it aborts when the row collapses, when resetKey changes, or when the table unmounts.',
      required: true,
    },
    {
      name: 'config.renderContent',
      type: '(content: D, item: T) => ReactNode',
      description: 'Renders the loaded content inside the detail panel.',
      required: true,
    },
    {
      name: 'config.resetKey',
      type: 'unknown',
      description:
        'Any value, compared with Object.is. When it changes, the hook forgets the loaded content, and the open rows load again. Pass a string or a stable object rather than a new array on each render.',
    },
    {
      name: 'config.loadingLabel',
      type: 'string',
      description:
        'Shown beside a spinner while the content loads, and announced to assistive technology. Write it in the language of your application.',
      required: true,
    },
    {
      name: 'config.errorLabel',
      type: 'string',
      description:
        'Shown in an error banner when the load fails, and announced to assistive technology.',
      required: true,
    },
    {
      name: 'config.retryLabel',
      type: 'string',
      description:
        'The label of the banner button that loads the content again.',
      required: true,
    },
  ],
  returns: [
    {
      name: 'renderExpanded',
      type: '(item: T) => ReactNode',
      description:
        'Pass it to useTableRowExpansion as renderExpanded. The expansion state stays with useTableRowExpansion. It keeps its identity while getRowKey, renderContent, the labels and resetKey keep theirs: define the functions outside the component or memoize them, so a toggle renders no other row again.',
    },
  ],
  usage: {
    description:
      'Experimental data source for useTableRowExpansion that loads the detail content of a row when its panel opens. The panel is aria-busy and shows a loading message until the content arrives. A failed load shows an error banner with a retry action, and focus stays in the panel when the retry starts. Each row has at most one load in flight; collapsing the row aborts it, and loaded content shows again without a new request until resetKey changes.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Keep loadContent free of row expansion logic. The hook loads only rows whose panels are open.',
      },
      {
        guidance: false,
        description:
          'Do not fetch detail content for every row ahead of time. Load it when a person opens the row.',
      },
    ],
  },
};
