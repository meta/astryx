// Copyright (c) Meta Platforms, Inc. and affiliates.

/** Live examples paired with the authored Chart types code blocks. */
export const chartTypeExamples = {
  'Orders by product': {
    section: 'bar-charts',
    anchorId: 'example-bar-chart',
    description:
      'Compare three product categories on a shared zero baseline. One color represents the same measure across all three.',
    load: () => import('./BarChart'),
  },
  'Orders by product and channel': {
    section: 'bar-charts',
    anchorId: 'example-stacked-bar-chart',
    description:
      'The full bar shows total orders for a product. The bottom segment makes it easy to compare online orders across products.',
    load: () => import('./StackedBarChart'),
  },
  'Orders this year and last year': {
    section: 'bar-charts',
    anchorId: 'example-grouped-bar-chart',
    description:
      'Both bars start at zero, so readers can compare the two years within each product.',
    load: () => import('./GroupedBarChart'),
  },
  'Orders by channel and year': {
    section: 'bar-charts',
    anchorId: 'example-grouped-stacked-bar-chart',
    description:
      'Read the left stack as last year and the right stack as this year. Each stack shows the total and the split between online and in-store orders.',
    load: () => import('./GroupedStackedBarChart'),
  },
  'Weekly online orders': {
    section: 'line-charts',
    anchorId: 'example-line-chart',
    description:
      'Follow the weekly trend. The gap marks a missing report, not a week with zero orders.',
    load: () => import('./LineChart'),
  },
  'Online order volume': {
    section: 'area-charts',
    anchorId: 'example-area-chart',
    description:
      'The filled area makes the volume over time visible. Its lower edge stays at zero.',
    load: () => import('./AreaChart'),
  },
  'Total order volume by channel': {
    section: 'area-charts',
    anchorId: 'example-stacked-area-chart',
    description:
      'The top edge shows all orders. The stacked areas show how much each sales channel contributes to that total.',
    load: () => import('./StackedAreaChart'),
  },
  'Orders placed and shipped': {
    section: 'combining-marks',
    anchorId: 'example-combined-chart',
    description:
      'Bars show orders placed; the line shows orders shipped. Both count orders, so they can share the same scale.',
    load: () => import('./CombinedChart'),
  },
  'Estimated orders and confidence band': {
    section: 'combining-marks',
    anchorId: 'example-confidence-band-chart',
    description:
      'The line shows estimated weekly orders. The shaded band shows illustrative pointwise 95% confidence bounds for the estimate, not a range for individual orders.',
    load: () => import('./ConfidenceBandChart'),
  },
  'Average orders with error bars': {
    section: 'combining-marks',
    anchorId: 'example-error-bar-chart',
    description:
      'Each bar shows an average. Its whisker shows illustrative lower and upper 95% confidence limits for that average.',
    load: () => import('./ErrorBarChart'),
  },
  'Orders against a weekly target': {
    section: 'combining-marks',
    anchorId: 'example-reference-chart',
    description:
      'The dashed line marks the target. The shaded range shows where weekly orders are close to that target. Neither is a data series.',
    load: () => import('./ReferenceChart'),
  },
  'Product views and orders': {
    section: 'scatter-charts',
    anchorId: 'example-scatter-chart',
    description:
      'Each point is one product. Its horizontal position shows views, and its vertical position shows orders.',
    load: () => import('./ScatterChart'),
  },
  'Delivery times by shipping method': {
    section: 'scatter-charts',
    anchorId: 'example-distribution-chart',
    description:
      'Each dot is one shipment. Dots spread sideways within the shipping method to reveal repeated values without changing the delivery time.',
    load: () => import('./DistributionChart'),
  },
};
