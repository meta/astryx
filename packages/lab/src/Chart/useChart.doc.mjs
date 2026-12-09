// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export default {
  type: 'function',
  name: 'useChart',
  displayName: 'useChart',
  group: 'Charts',
  importPath: '@astryxdesign/lab',
  relatedComponents: ['ChartAxis', 'ChartBar', 'ChartLine'],
  params: [],
  returns: [
    {
      name: 'width / height',
      type: 'number',
      description: 'Size of the plot area in pixels, without the margins.',
    },
    {
      name: 'margin',
      type: 'ChartMargin',
      description: 'The margins in pixels: top, right, bottom and left.',
    },
    {
      name: 'data / xKey',
      type: 'Record<string, unknown>[] / string',
      description: 'The dataset and the x key given to the Chart.',
    },
    {
      name: 'xScale',
      type: 'ChartScale',
      description:
        'The x scale: a d3 band scale for string x values, otherwise a linear scale.',
    },
    {
      name: 'yScale',
      type: 'ScaleLinear<number, number>',
      description: 'The d3 linear y scale.',
    },
    {
      name: 'svgRef',
      type: 'RefObject<SVGSVGElement | null>',
      description: 'Ref to the chart’s svg element.',
    },
    {
      name: 'pointerToData / pixelToData',
      type: 'function',
      description:
        'Convert a pointer event, or pixel coordinates in the plot area, to data coordinates.',
    },
  ],
  usage: {
    description:
      'Reads the scales and size of the enclosing Chart from @astryxdesign/lab, for a custom mark or overlay rendered inside it. The Chart sets these from its data, xKey and yKeys props; children draw in the plot area, whose origin is its top-left corner. Throws when called outside that Chart.',
  },
};
