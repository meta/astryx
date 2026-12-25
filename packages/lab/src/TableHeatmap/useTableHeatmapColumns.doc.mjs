// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export default {
  type: 'function',
  name: 'useTableHeatmapColumns',
  displayName: 'useTableHeatmapColumns',
  importPath: '@astryxdesign/lab',
  relatedComponents: ['Table'],
  keywords: ['heatmap', 'heat map', 'color scale', 'data bar', 'table'],
  params: [
    {
      name: 'options',
      type: 'UseTableHeatmapColumnsOptions<T>',
      description:
        "Pass data, the same array as Table's data, and columns, an object keyed by column key. Each column takes an optional ramp (blue, gray, orange, pink, purple, red, shamrock, teal or yellow; default blue), an optional domain [low, high], and an optional getValue(row) that reads the value. Without a domain, the range runs from the smallest to the largest value in data. Define the columns object once, or memoize it, so the plugin keeps its identity.",
      required: true,
    },
  ],
  returns: [
    {
      name: 'plugin',
      type: 'TablePlugin<T>',
      description:
        'Pass it in Table plugins, under any name. Each heat cell takes one of five bands of its ramp from its place in the range: the lowest fifth takes the lightest band. Values outside a domain take the nearest end band. A missing, NaN or non-numeric value leaves its cell unpainted.',
    },
  ],
  usage: {
    description:
      'Fills numeric cells with a band of a data color ramp, so high and low values stand out across a column. The range covers every row in data, so a windowed or re-sorted table keeps the same colors.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Keep the value visible in each heat cell. A column that renders its own content keeps the number in it.',
      },
      {
        guidance: true,
        description:
          'Set a domain when the same value must keep the same color across tables or pages.',
      },
      {
        guidance: false,
        description:
          'Use a heat column for text, status or category values. Use a status or badge for those.',
      },
    ],
    accessibility: [
      {
        name: 'Not color alone',
        category: 'Content',
        criterion: '1.4.1 Use of Color',
        description:
          'The cell keeps its value as text, so the band color repeats the value and is never the only cue.',
      },
      {
        name: 'Text on each band',
        category: 'Color contrast',
        criterion: '1.4.3 Contrast (Minimum)',
        requirement: '4.5:1',
        description:
          'In browsers that support CSS contrast-color(), the resolved band color determines the text color, including on truncated values. Older browsers use --color-on-light or --color-on-dark for each band. This fallback reaches 4.5:1 with Core defaults, but custom ramps or text tokens can reduce contrast. Check your theme in browsers without contrast-color().',
        states: ['light mode', 'dark mode'],
      },
      {
        name: 'Row state',
        category: 'Content',
        description:
          'A heat cell keeps its band color in a selected, hovered or striped row, pinned or not, so its text keeps its contrast. The row shows its state on its other cells and on its selection control.',
      },
    ],
  },
};
