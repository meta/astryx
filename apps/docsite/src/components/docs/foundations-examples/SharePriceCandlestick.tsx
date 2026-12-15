// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {candlestick, Chart, ChartAxis, ChartGrid} from '@astryxdesign/charts';
import {VStack} from '@astryxdesign/core/Layout';

// The same fictional trading days as the Basic Candlestick story.
const data = [
  {day: 'Mar 3', open: 47.24, high: 47.48, low: 46.21, close: 46.58},
  {day: 'Mar 4', open: 46.71, high: 46.98, low: 46.16, close: 46.45},
  {day: 'Mar 5', open: 46.43, high: 47.38, low: 46.2, close: 47.16},
  {day: 'Mar 6', open: 47.06, high: 47.22, low: 46.83, close: 46.97},
  {day: 'Mar 7', open: 46.97, high: 47.18, low: 46.09, close: 46.4},
  {day: 'Mar 10', open: 46.34, high: 46.44, low: 45.74, close: 45.95},
  {day: 'Mar 11', open: 45.97, high: 46.59, low: 45.82, close: 46.42},
  {day: 'Mar 12', open: 46.46, high: 46.88, low: 46.31, close: 46.57},
  {day: 'Mar 13', open: 46.63, high: 46.94, low: 46.24, close: 46.61},
  {day: 'Mar 14', open: 46.54, high: 47.08, low: 46.36, close: 46.94},
  {day: 'Mar 17', open: 46.92, high: 47.06, low: 46.31, close: 46.61},
  {day: 'Mar 18', open: 46.63, high: 46.8, low: 46.04, close: 46.15},
  {day: 'Mar 19', open: 46.18, high: 46.89, low: 45.81, close: 46.73},
  {day: 'Mar 20', open: 46.79, high: 46.97, low: 46.41, close: 46.69},
  {day: 'Mar 21', open: 46.82, high: 47.75, low: 46.47, close: 47.46},
  {day: 'Mar 24', open: 47.56, high: 48.35, low: 47.45, close: 48.22},
  {day: 'Mar 25', open: 48.33, high: 48.68, low: 47.84, close: 48.08},
  {day: 'Mar 26', open: 50.24, high: 51.26, low: 50.09, close: 50.94},
  {day: 'Mar 27', open: 50.99, high: 51.86, low: 50.59, close: 51.72},
  {day: 'Mar 28', open: 51.62, high: 51.76, low: 51.26, close: 51.49},
  {day: 'Mar 31', open: 51.44, high: 51.99, low: 51.17, close: 51.73},
  {day: 'Apr 1', open: 51.6, high: 52.49, low: 51.41, close: 52.12},
  {day: 'Apr 2', open: 52.02, high: 52.4, low: 51.57, close: 51.76},
  {day: 'Apr 3', open: 51.65, high: 52.21, low: 51.45, close: 51.94},
  {day: 'Apr 4', open: 51.82, high: 51.94, low: 51.11, close: 51.31},
  {day: 'Apr 7', open: 51.36, high: 51.78, low: 51.1, close: 51.64},
  {day: 'Apr 8', open: 51.65, high: 52, low: 51.07, close: 51.25},
  {day: 'Apr 9', open: 51.4, high: 52.53, low: 51.3, close: 52.15},
  {day: 'Apr 10', open: 52.05, high: 52.46, low: 51.16, close: 51.36},
  {day: 'Apr 11', open: 51.43, high: 52.17, low: 51.25, close: 52.04},
];

export default function SharePriceCandlestick() {
  return (
    <VStack width="min(640px, calc(100vw - 72px))">
      <Chart
        data={data}
        xKey="day"
        title="Example Co. share price"
        subtitle="US dollars per share, 30 trading days from Mar 3"
        series={[
          candlestick({open: 'open', high: 'high', low: 'low', close: 'close'}),
        ]}
        grid={<ChartGrid />}
        axes={
          <>
            <ChartAxis position="bottom" />
            <ChartAxis position="left" />
          </>
        }
        height={360}
      />
    </VStack>
  );
}
