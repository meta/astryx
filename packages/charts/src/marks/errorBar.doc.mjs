// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').FunctionDoc} */
export default {
  type: 'function',
  name: 'errorBar',
  displayName: 'errorBar()',
  importPath: '@astryxdesign/charts',
  signature: 'errorBar(options: ErrorBarOptions): SeriesDef',
  description:
    'Creates error bars: for each row, a whisker from low to high with a cap at each end. Pass series: follow(bar) so each whisker sits on its bar, also when bars are grouped or stacked.',
  params: [
    {
      name: 'options',
      type: 'ErrorBarOptions',
      description: 'Settings for the mark; its fields follow.',
      required: true,
    },
    {
      name: 'options.high',
      type: 'string',
      description: 'Field read for the upper bound.',
      required: true,
    },
    {
      name: 'options.low',
      type: 'string',
      description: 'Field read for the lower bound.',
      required: true,
    },
    {
      name: 'options.color',
      type: 'string',
      description: 'Stroke color.',
      default: "'var(--color-text-primary)'",
    },
    {
      name: 'options.strokeWidth',
      type: 'number',
      description: 'Stroke width in CSS pixels.',
      default: '1.5',
    },
    {
      name: 'options.capWidth',
      type: 'number',
      description: 'Width of the whisker caps in CSS pixels.',
      default: '8',
    },
    {
      name: 'options.series',
      type: 'FollowedSeries',
      description:
        "The bar the whiskers follow: follow(bar), where bar is a bar() definition in the same chart's series. Without it, each whisker sits at the category center on a band x axis, or at the data x on a linear x axis.",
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
      code: "import {bar, errorBar, follow} from '@astryxdesign/charts';\n\nconst control = bar('control', {group: 'arms'});\nconst series = [control, errorBar({series: follow(control), high: 'hi', low: 'lo'})];",
    },
  ],
};
