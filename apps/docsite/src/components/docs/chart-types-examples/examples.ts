// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {ComponentType} from 'react';

type ChartTypeExample = {
  section: string;
  anchorId: string;
  load: () => Promise<{default: ComponentType}>;
};

/** Live examples paired with the authored Chart types code blocks. */
export const chartTypeExamples: Partial<Record<string, ChartTypeExample>> = {
  'Orders by product': {
    section: 'guidelines-bar-charts',
    anchorId: 'example-bar-chart',
    load: () => import('./BarChart'),
  },
  'Orders by product and channel': {
    section: 'guidelines-bar-charts',
    anchorId: 'example-stacked-bar-chart',
    load: () => import('./StackedBarChart'),
  },
  'Orders this year and last year': {
    section: 'guidelines-bar-charts',
    anchorId: 'example-grouped-bar-chart',
    load: () => import('./GroupedBarChart'),
  },
  'Orders by channel and year': {
    section: 'guidelines-bar-charts',
    anchorId: 'example-grouped-stacked-bar-chart',
    load: () => import('./GroupedStackedBarChart'),
  },
  'Weekly online orders': {
    section: 'guidelines-line-charts',
    anchorId: 'example-line-chart',
    load: () => import('./LineChart'),
  },
  'Online order volume': {
    section: 'guidelines-area-charts',
    anchorId: 'example-area-chart',
    load: () => import('./AreaChart'),
  },
  'Total order volume by channel': {
    section: 'guidelines-area-charts',
    anchorId: 'example-stacked-area-chart',
    load: () => import('./StackedAreaChart'),
  },
  'Orders placed and shipped': {
    section: 'guidelines-combining-marks',
    anchorId: 'example-combined-chart',
    load: () => import('./CombinedChart'),
  },
  'Estimated weekly orders': {
    section: 'guidelines-combining-marks',
    anchorId: 'example-confidence-band-chart',
    load: () => import('./ConfidenceBandChart'),
  },
  'Average orders by product': {
    section: 'guidelines-combining-marks',
    anchorId: 'example-error-bar-chart',
    load: () => import('./ErrorBarChart'),
  },
  'Orders against a weekly target': {
    section: 'guidelines-combining-marks',
    anchorId: 'example-reference-chart',
    load: () => import('./ReferenceChart'),
  },
  'Product views and orders': {
    section: 'guidelines-scatter-charts',
    anchorId: 'example-scatter-chart',
    load: () => import('./ScatterChart'),
  },
  'Delivery times by shipping method': {
    section: 'guidelines-scatter-charts',
    anchorId: 'example-distribution-chart',
    load: () => import('./DistributionChart'),
  },
  'Headcount change by team': {
    section: 'guidelines-heatmaps',
    anchorId: 'example-heatmap-chart',
    load: () => import('./HeatmapChart'),
  },
};
