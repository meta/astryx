// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {
  bar,
  Chart,
  ChartAxis,
  ChartGrid,
  referenceLine,
} from '@astryxdesign/charts';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';

// NASA GISTEMP v4, annual global land–ocean temperature anomalies (°C).
const data = [
  {year: '1971', anomaly: -0.08},
  {year: '1972', anomaly: 0.01},
  {year: '1973', anomaly: 0.16},
  {year: '1974', anomaly: -0.07},
  {year: '1975', anomaly: -0.01},
  {year: '1976', anomaly: -0.1},
  {year: '1977', anomaly: 0.18},
  {year: '1978', anomaly: 0.07},
  {year: '1979', anomaly: 0.16},
  {year: '1980', anomaly: 0.26},
];

function formatAnomaly(value: unknown) {
  const n = Number(value);
  return `${n < 0 ? '−' : n > 0 ? '+' : ''}${Math.abs(n).toFixed(2)} °C`;
}

export default function GlobalTemperatureExample() {
  return (
    <div style={{width: 'min(650px, calc(100vw - 72px))'}}>
      <Chart
        data={data}
        xKey="year"
        title="Global temperature compared with the 1951–1980 average"
        height={280}
        margin={{left: 82}}
        yDomain={[-0.3, 0.3]}
        grid={<ChartGrid horizontal />}
        axes={
          <>
            <ChartAxis position="bottom" />
            <ChartAxis position="left" formatTick={formatAnomaly} />
          </>
        }
        tooltip
        series={[
          bar('anomaly', {
            label: 'Temperature difference',
            formatValue: formatAnomaly,
            color: ({anomaly}) => {
              const n = Number(anomaly);
              if (n === 0) {
                return dataVars['--color-data-neutral'];
              }
              if (n < 0) {
                return n <= -0.1
                  ? dataVars['--color-data-blue-4']
                  : dataVars['--color-data-blue-3'];
              }
              return n >= 0.1
                ? dataVars['--color-data-red-4']
                : dataVars['--color-data-red-3'];
            },
          }),
          referenceLine({
            y: 0,
            color: dataVars['--color-data-neutral'],
            strokeDasharray: 'none',
          }),
        ]}
      />
    </div>
  );
}
