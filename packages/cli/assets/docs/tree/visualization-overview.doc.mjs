// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/visualization-overview`: the Data
 * visualization overview, which names its subpages.
 */

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */
export const docs = {
  type: 'generic',
  name: 'visualization-overview',
  title: 'Overview',
  placement: {parent: 'namespace:visualization', slot: 'guides', order: 0},
  category: 'guide',
  description:
    'The Data visualization guides in reading order, from choosing a chart to checking its accessibility, and where to start with another renderer.',
  sections: [
    {
      id: 'overview',
      title: 'Overview',
      content: [
        {
          type: 'prose',
          text: 'These guides help you build charts that are accurate, readable, and accessible, whether you’re building them yourself or working with an agent. The guidance applies to [Astryx Charts](https://github.com/meta/astryx/tree/main/packages/charts) and to charts built with other libraries.',
        },
        {
          type: 'prose',
          text: 'Astryx Charts (`@astryxdesign/charts`) is published only as a canary. To use it, install matching canaries of Charts and Core: `npm install @astryxdesign/charts@canary @astryxdesign/core@canary`. Then load both `@astryxdesign/core/astryx.css` and `@astryxdesign/charts/charts.css`. Canary versions can change between releases, so pin an exact version. To stay on a stable Core, build the same charts with Recharts, D3, or Vega-Lite as below; they need no Charts dependency. The [Charts README](https://github.com/meta/astryx/tree/main/packages/charts#trying-charts-in-your-own-project-canary) has the details.',
        },
        {
          type: 'prose',
          text: 'Read them in this order:',
        },
        {
          type: 'list',
          style: 'ordered',
          items: [
            '**Choose a chart** (see {@link generic:choose-a-chart}): match your question and data to a chart type.',
            '**Anatomy** (see {@link generic:chart-anatomy}): learn what each part of a chart does.',
            '**Chart types** (see {@link namespace:chart-types}) and **Layout & interactions** (see {@link namespace:layout-and-interactions}): build the chart, and keep it readable as its size, data, and input change. Chart types gives defaults for bar, line, area, combined, scatter, heatmap, and candlestick charts, and the shared frame, legend, and cue rules are in **Defaults for every chart** (see {@link generic:chart-defaults}).',
            '**Styling** (see {@link namespace:chart-styling}): apply data colors and chart styles. The **Token reference** (see {@link namespace:references}) lists the token values.',
            '**Accessibility** (see {@link namespace:accessibility}): make the chart work for everyone, and check it before you ship.',
          ],
        },
        {
          type: 'prose',
          text: 'Using Recharts, D3, Vega-Lite, or another renderer? Start with {@link generic:data-colors-in-renderers}. Then give the chart its name, keyboard access, and tooltip with "Recharts, D3, and Vega-Lite" in {@link generic:layout-and-interactions-about}, and its marks with the **Chart type recipes** (see {@link generic:chart-type-recipes}). The recipes use Recharts 3.8 or later; `d3-scale` and `d3-shape` with `@types/d3-scale` and `@types/d3-shape`; or Vega-Lite 6 with `vega` and `vega-embed`.',
        },
      ],
    },
  ],
};
