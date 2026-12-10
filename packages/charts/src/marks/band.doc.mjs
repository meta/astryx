// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').FunctionDoc} */
export default {
  type: 'function',
  name: 'band',
  displayName: 'band()',
  importPath: '@astryxdesign/charts',
  signature: 'band(options: BandOptions): SeriesDef',
  description:
    "Creates a band that fills the area between two bounds, such as a confidence interval. Give it its own color, or pass series: follow(line) to paint it with a line's color. A band takes no palette slot, legend item, tooltip row or table column.",
  params: [
    {
      name: 'options',
      type: 'BandOptions',
      description: 'Settings for the mark; its fields follow.',
      required: true,
    },
    {
      name: 'options.upper',
      type: 'string',
      description: 'Field read from each data row for the upper bound.',
      required: true,
    },
    {
      name: 'options.lower',
      type: 'string',
      description: 'Field read from each data row for the lower bound.',
      required: true,
    },
    {
      name: 'options.opacity',
      type: 'number',
      description: 'Fill opacity from 0 to 1.',
      default: '0.15',
    },
    {
      name: 'options.color',
      type: 'string',
      description: 'Fill of a standalone band. Do not set it with series.',
      default: "'var(--color-accent)'",
    },
    {
      name: 'options.series',
      type: 'FollowedSeries',
      description:
        "The line the band follows: follow(line), where line is a line() definition in the same chart's series. The band then paints with that line's color. Do not set it with color.",
    },
  ],
  returns: [
    {
      name: 'value',
      type: 'SeriesDef',
      description:
        'A mark definition for the series array of one Chart. Build a fresh one for each Chart.',
    },
  ],
  relatedComponents: ['Chart'],
  examples: [
    {
      code: "import {band, follow, line} from '@astryxdesign/charts';\n\nconst forecast = line('forecast');\nconst series = [band({series: follow(forecast), upper: 'hi', lower: 'lo'}), forecast];",
    },
  ],
};
