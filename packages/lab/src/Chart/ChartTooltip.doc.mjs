// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'ChartTooltip',
  displayName: 'Chart Tooltip',
  group: 'Charts',
  category: 'Data Visualization',

  usage: {
    description:
      'A pointer tooltip with a crosshair. By default it snaps to the data point nearest the pointer on the x axis and lists that point’s values as "key: value" lines. Set interactive on the Chart so touch input does not scroll the page.',
  },
  props: [
    {
      name: 'render',
      type: '(datum: Record<string, unknown>, index: number) => ReactNode',
      description:
        'Renders the tooltip content for the active data point. Return null to hide the card and keep the crosshair.',
    },
    {
      name: 'crosshair',
      type: "'x' | 'y' | 'xy' | false",
      description:
        "Which crosshair lines to draw: 'x' vertical, 'y' horizontal, 'xy' both, false none.",
      default: "'x'",
    },
    {
      name: 'crosshairLabels',
      type: 'boolean',
      description: 'Shows the axis values at the ends of the crosshair lines.',
      default: 'false',
    },
    {
      name: 'snap',
      type: 'boolean',
      description:
        'Snaps to the nearest data point by x distance; false follows the pointer freely.',
      default: 'true',
    },
    {
      name: 'xFormat',
      type: '(value: number | string | null) => string',
      description: 'Formats the x crosshair label.',
    },
    {
      name: 'yFormat',
      type: '(value: number) => string',
      description: 'Formats the y crosshair label.',
    },
    {
      name: 'crosshairColor',
      type: 'string',
      description: 'Color of the crosshair lines.',
      default: "'var(--color-border-emphasized)'",
    },
    {
      name: 'dot',
      type: 'boolean',
      description: 'Draws a dot on the snapped data point.',
      default: 'true',
    },
  ],
};
