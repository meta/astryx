// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization`: the data visualization namespace.
 * Groups guides for charts that SVG, Canvas, and configuration-driven
 * renderers draw with Astryx tokens.
 */

/** @type {import('@astryxdesign/cli/authoring').NamespaceDoc} */
export const docs = {
  type: 'namespace',
  name: 'visualization',
  title: 'Data visualization',
  summary: 'Decide whether you need a chart and learn about its parts.',
  keywords: [
    'charts',
    'charting',
    'graph',
    'data viz',
    'dataviz',
    'Recharts',
    'D3',
    'Vega-Lite',
    'Vega',
    'chart parts',
  ],
  slots: {
    guides: {title: 'Guides', accepts: {kinds: ['generic', 'namespace']}},
  },
};
