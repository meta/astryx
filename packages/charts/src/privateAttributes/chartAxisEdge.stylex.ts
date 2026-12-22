// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file privateAttributes/chartAxisEdge.stylex.ts
 * @input The physical edge of a continuous side axis
 * @output Setter props for ChartAxis and a reader for the chart heading inset
 * @position Private to the chart package; no theme or consumer targets this mark
 */

type Side = 'left' | 'right';

export function chartAxisEdgeProps(edge: Side | undefined) {
  return {'data-astryx-chart-axis-edge': edge};
}

export function getChartSideAxes(svg: SVGSVGElement, edge: Side) {
  return Array.from(
    svg.querySelectorAll<SVGGElement>(
      `[data-astryx-chart-axis-edge="${edge}"]`,
    ),
  );
}
