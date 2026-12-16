// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {ComponentType} from 'react';

type ChartTypeExample = {
  section: string;
  anchorId: string;
  description?: string;
  showTitle?: boolean;
  load: () => Promise<{default: ComponentType}>;
};

/** Live examples paired with the authored Chart types code blocks. */
export const chartTypeExamples: Partial<Record<string, ChartTypeExample>> = {
  'Orders by product': {
    section: 'bar-charts',
    anchorId: 'example-bar-chart',
    showTitle: false,
    load: () => import('./BarChart'),
  },
  'Monthly profit and loss': {
    section: 'bar-charts',
    anchorId: 'example-diverging-bar-chart',
    load: () => import('./DivergingBarChart'),
  },
  'Orders by product and channel': {
    section: 'bar-charts',
    anchorId: 'example-stacked-bar-chart',
    load: () => import('./StackedBarChart'),
  },
  'Orders this year and last year': {
    section: 'bar-charts',
    anchorId: 'example-grouped-bar-chart',
    load: () => import('./GroupedBarChart'),
  },
  'Orders by channel and year': {
    section: 'bar-charts',
    anchorId: 'example-grouped-stacked-bar-chart',
    description:
      'Jacket orders stayed at 80 in both years, but online orders rose from 34 to 54 while in-store orders fell. Online orders sit at the bottom of each stack.',
    load: () => import('./GroupedStackedBarChart'),
  },
  'Weekly online orders': {
    section: 'line-charts',
    anchorId: 'example-line-chart',
    description:
      'The line breaks on June 15 because that week’s report is missing, not because online orders dropped to zero.',
    load: () => import('./LineChart'),
  },
  'Online order volume': {
    section: 'area-charts',
    anchorId: 'example-area-chart',
    load: () => import('./AreaChart'),
  },
  'Total order volume by channel': {
    section: 'area-charts',
    anchorId: 'example-stacked-area-chart',
    load: () => import('./StackedAreaChart'),
  },
  'Orders placed and shipped': {
    section: 'combining-marks',
    anchorId: 'example-combined-chart',
    load: () => import('./CombinedChart'),
  },
  'Estimated orders and confidence band': {
    section: 'combining-marks',
    anchorId: 'example-confidence-band-chart',
    description:
      'The shaded band shows a 95% confidence interval for each weekly estimate, not a range for individual order counts.',
    load: () => import('./ConfidenceBandChart'),
  },
  'Average orders with error bars': {
    section: 'combining-marks',
    anchorId: 'example-error-bar-chart',
    description:
      'The bars show average orders for each product, and the whiskers show the 95% confidence interval around each average.',
    load: () => import('./ErrorBarChart'),
  },
  'Orders against a weekly target': {
    section: 'combining-marks',
    anchorId: 'example-reference-chart',
    description:
      'The dashed purple line marks the 60-order target. The shaded band shows the near-target range of 55 to 65 orders.',
    load: () => import('./ReferenceChart'),
  },
  'Product views and orders': {
    section: 'scatter-charts',
    anchorId: 'example-scatter-chart',
    load: () => import('./ScatterChart'),
  },
  'Delivery times by shipping method': {
    section: 'scatter-charts',
    anchorId: 'example-distribution-chart',
    description:
      'Each dot is a shipment. Spreading the dots sideways keeps shipments with the same delivery time visible.',
    load: () => import('./DistributionChart'),
  },
};
