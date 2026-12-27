// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'SankeyChart',
  displayName: 'Sankey Chart',
  group: 'Sankey',
  category: 'Data Visualization',
  keywords: ['sankey', 'flow', 'funnel', 'chart'],
  usage: {
    description:
      'A flow diagram: nodes in columns, joined by links whose thickness is the flow value. Pass the nodes and links; columns come from a topological sort of the links unless you pass `columns`. Compose the drawing from SankeyLink, SankeyNode, SankeyLabel and SankeyGrid, which read the layout from the chart and work only inside it. When the columns at `minColumnWidth` do not fit the container, the chart scrolls horizontally instead of squeezing the columns.',
    accessibility: [
      {
        name: 'Accessible name',
        description:
          'The svg has role="img" and is named by `label`. When the chart scrolls, the scroll region is a focusable group with the same name, so keyboard users can scroll it.',
      },
      {
        name: 'Data table',
        description:
          'For up to 100 links, the chart also renders a visually hidden From, To and Value table.',
      },
    ],
  },
  props: [
    {
      name: 'nodes',
      type: 'SankeyNodeDatum[]',
      description:
        'The nodes: {id, label, value, color?}, where value is the total flow through the node and color an optional oklch [lightness, chroma, hue] triple. Nodes without a color take the next color of a built-in palette.',
      required: true,
    },
    {
      name: 'links',
      type: 'SankeyLinkDatum[]',
      description:
        'The flows: {source, target, value}, where source and target are node ids.',
      required: true,
    },
    {
      name: 'children',
      type: 'ReactNode',
      description:
        'The chart content: SankeyGrid, SankeyLink, SankeyNode and SankeyLabel.',
      required: true,
    },
    {
      name: 'columns',
      type: 'SankeyColumn[]',
      description:
        'Node ids per column, as string[] or {ids, label?} (the label is shown by SankeyGrid). Omit it to place nodes by a topological sort.',
    },
    {
      name: 'height',
      type: 'number',
      description: 'Height in pixels.',
      default: '320',
    },
    {
      name: 'nodeWidth',
      type: 'number',
      description: 'Width of the node bars, in pixels.',
      default: '20',
    },
    {
      name: 'nodeGap',
      type: 'number',
      description: 'Vertical gap between nodes in a column, in pixels.',
      default: '14',
    },
    {
      name: 'nodeColor',
      type: 'string',
      description:
        'One CSS color for every node bar. SankeyLabel also reads it, to keep its text readable.',
    },
    {
      name: 'minColumnWidth',
      type: 'number',
      description:
        'Smallest width per column, in pixels. When the columns need more width than the container, the chart scrolls horizontally.',
      default: '160',
    },
    {
      name: 'label',
      type: 'string',
      description:
        'Accessible name of the chart, applied to the svg and, when the chart scrolls, to the focusable scroll region.',
      default: "'Sankey chart'",
    },
  ],
  examples: [
    {
      label: 'Sankey chart',
      code: `<SankeyChart
  nodes={[
    {id: 'visits', label: 'Visits', value: 100},
    {id: 'signup', label: 'Sign up', value: 60},
    {id: 'leave', label: 'Leave', value: 40},
  ]}
  links={[
    {source: 'visits', target: 'signup', value: 60},
    {source: 'visits', target: 'leave', value: 40},
  ]}
  label="Visitor flow">
  <SankeyLink />
  <SankeyNode />
  <SankeyLabel />
</SankeyChart>`,
    },
  ],
  components: [
    {
      name: 'SankeyLink',
    },
    {
      name: 'SankeyNode',
    },
    {
      name: 'SankeyLabel',
    },
    {
      name: 'SankeyGrid',
    },
    {
      name: 'useSankey',
      displayName: 'useSankey',
      description:
        'Reads the nearest SankeyChart’s computed layout, for a custom mark inside a SankeyChart. Throws when called outside a SankeyChart.',
      returns: [
        {
          name: 'nodes',
          type: 'SankeyNodeLayout[]',
          description:
            'Each node with its color, column, and x, y, width and height in pixels.',
        },
        {
          name: 'links',
          type: 'SankeyLinkLayout[]',
          description:
            'Each link with its source and target node layouts, value, thickness, and its y positions at both ends.',
        },
        {
          name: 'columns',
          type: 'SankeyColumnLayout[]',
          description:
            'Each column with its x position, node ids and optional label.',
        },
        {
          name: 'width / height / nodeWidth',
          type: 'number',
          description: 'Layout size and node bar width in pixels.',
        },
        {
          name: 'valueScale / maxValue',
          type: 'number',
          description: 'Pixels per value unit, and the largest column total.',
        },
        {
          name: 'nodeColor',
          type: 'string | undefined',
          description: 'The chart’s nodeColor override.',
        },
      ],
      relatedComponents: ['SankeyChart'],
    },
  ],
};
