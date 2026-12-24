// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'SankeyLabel',
  subComponentOf: 'SankeyChart',
  displayName: 'Sankey Label',
  description:
    'A "label = value" text for each node and, for nodes after the first column, the node’s share of the largest column total as a percentage.',
  props: [
    {
      name: 'showPercent',
      type: 'boolean',
      description:
        'Shows the percentage below the label, for nodes after the first column.',
      default: 'true',
    },
    {
      name: 'formatValue',
      type: '(value: number) => string',
      description:
        'Formats the node value. Defaults to a compact form, such as 1.2k.',
    },
  ],
};
