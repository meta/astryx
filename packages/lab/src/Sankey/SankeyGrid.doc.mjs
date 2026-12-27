// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'SankeyGrid',
  subComponentOf: 'SankeyChart',
  displayName: 'Sankey Grid',
  description:
    'Dashed vertical guide lines at the columns, with the column labels from `columns` as headers.',
  props: [
    {
      name: 'dashArray',
      type: 'string',
      description: 'Dash pattern of the lines.',
      default: "'4 4'",
    },
    {
      name: 'color',
      type: 'string',
      description: 'Line color. Defaults to the theme border color.',
    },
    {
      name: 'opacity',
      type: 'number',
      description: 'Line opacity.',
      default: '0.3',
    },
    {
      name: 'showHeaders',
      type: 'boolean',
      description: 'Shows the column labels.',
      default: 'true',
    },
  ],
};
