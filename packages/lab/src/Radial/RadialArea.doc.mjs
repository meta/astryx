// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'RadialArea',
  subComponentOf: 'RadialChart',
  displayName: 'Radial Area',
  description:
    'A filled polygon for one series of a spider chart. It plots the row that has `dataKey` as one of its string values, such as {model: "A", …} for dataKey "A"; when no row matches, it plots the first row.',
  props: [
    {
      name: 'dataKey',
      type: 'string',
      description: 'A string value that identifies the series row.',
      required: true,
    },
    {
      name: 'color',
      type: 'string',
      description: 'Fill and stroke color: a CSS color or variable.',
      required: true,
    },
    {
      name: 'opacity',
      type: 'number',
      description: 'Fill opacity.',
      default: '0.2',
    },
    {
      name: 'strokeWidth',
      type: 'number',
      description: 'Outline width in pixels.',
      default: '2',
    },
    {
      name: 'dots',
      type: 'boolean',
      description: 'Draws a dot at each vertex.',
      default: 'false',
    },
    {
      name: 'dotRadius',
      type: 'number',
      description: 'Dot radius in pixels.',
      default: '4',
    },
  ],
};
