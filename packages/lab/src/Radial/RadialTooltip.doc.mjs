// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'RadialTooltip',
  subComponentOf: 'RadialChart',
  displayName: 'Radial Tooltip',
  description:
    'A pointer tooltip for the slice or point under the pointer. By default it shows the label, the value and, in pie mode, the percentage, and pushes the hovered slice outward.',
  props: [
    {
      name: 'render',
      type: '(datum: RadialTooltipDatum) => ReactNode',
      description:
        'Renders the tooltip content from {label, value, percentage?, index}.',
    },
    {
      name: 'highlight',
      type: 'boolean',
      description: 'Pushes the hovered slice outward.',
      default: 'true',
    },
    {
      name: 'highlightOffset',
      type: 'number',
      description: 'How far the hovered slice moves, in pixels.',
      default: '6',
    },
  ],
};
