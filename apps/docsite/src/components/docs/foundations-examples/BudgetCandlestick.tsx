// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @input Illustrative Q3 spending variances by department.
 * @output A Recharts candlestick plot and an exact-values disclosure.
 * @position Diverging color example in the Styling guide.
 */

import * as stylex from '@stylexjs/stylex';
import {VStack} from '@astryxdesign/core/Layout';
import {Heading, Text} from '@astryxdesign/core/Text';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';
import {colorVars} from '@astryxdesign/core/theme/tokens.stylex';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  XAxis,
  YAxis,
  useYAxisScale,
  type BarShapeProps,
} from 'recharts';

const data = [
  {department: 'Sales', open: -4, high: 3, low: -19, close: -15},
  {department: 'Marketing', open: -3, high: 15, low: -6, close: 12},
  {department: 'R&D', open: 2, high: 5, low: -12, close: -8},
  {department: 'Operations', open: 7, high: 28, low: 4, close: 25},
  {department: 'HR', open: -2, high: 8, low: -4, close: 5},
];
type Candle = (typeof data)[number];

const lower = dataVars['--color-data-shamrock-4'];
const higher = dataVars['--color-data-red-4'];
const neutral = dataVars['--color-data-neutral'];
const tick = {fill: colorVars['--color-text-secondary'], fontSize: 11};
const dollars = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});
const styles = stylex.create({
  table: {width: '100%', textAlign: 'center', fontSize: '0.875rem'},
  rowLabel: {overflowWrap: 'anywhere'},
});

function formatVariance(value: number, exact = false) {
  if (value === 0) {
    return '$0';
  }
  const sign = value < 0 ? '−' : '+';
  const magnitude = Math.abs(value);
  return exact
    ? `${sign}${dollars.format(magnitude * 1_000)}`
    : `${sign}$${magnitude}k`;
}

function CandleShape({x, width, payload}: BarShapeProps) {
  const scale = useYAxisScale();
  const {open, high, low, close} = payload as Candle;
  const top = scale?.(high);
  const bottom = scale?.(low);
  const start = scale?.(open);
  const end = scale?.(close);
  if (top == null || bottom == null || start == null || end == null) {
    return null;
  }
  const center = x + width / 2;
  const color = close < open ? lower : higher;
  return (
    <g stroke={color} strokeWidth={2}>
      <line x1={center} x2={center} y1={top} y2={Math.min(start, end)} />
      <line x1={center} x2={center} y1={Math.max(start, end)} y2={bottom} />
      <rect
        x={x}
        y={Math.min(start, end)}
        width={width}
        height={Math.abs(start - end)}
        fill={close < open ? 'none' : color}
      />
    </g>
  );
}

export default function BudgetCandlestick() {
  return (
    <VStack gap={3} width="min(640px, calc(100vw - 72px))">
      <Heading level={3}>Q3 budget variance by department</Heading>
      <Text color="secondary">
        Illustrative data · $0 is on budget; positive means over budget.
      </Text>
      <div
        role="img"
        aria-label="Q3 budget variance by department. Each candle shows the opening and closing variance and the lowest and highest readings. Exact values follow the chart."
        style={{width: '100%', minWidth: 0}}>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart
            data={data}
            margin={{top: 8, right: 10, bottom: 0, left: 0}}
            accessibilityLayer={false}>
            <CartesianGrid
              vertical={false}
              stroke={colorVars['--color-border']}
            />
            <XAxis
              dataKey="department"
              tickFormatter={department =>
                department === 'Marketing'
                  ? 'Mktg.'
                  : department === 'Operations'
                    ? 'Ops'
                    : department
              }
              interval={0}
              tick={tick}
              tickLine={false}
              axisLine={{stroke: colorVars['--color-border-emphasized']}}
            />
            <YAxis
              width={48}
              domain={[-30, 30]}
              ticks={[-30, -15, 0, 15, 30]}
              tickFormatter={value => formatVariance(value)}
              tick={tick}
              tickLine={false}
              axisLine={false}
            />
            <ReferenceLine y={0} stroke={neutral} strokeDasharray="4 3" />
            <Bar
              dataKey={({low, high}: Candle): [number, number] => [low, high]}
              barSize={18}
              isAnimationActive={false}
              shape={props => <CandleShape {...props} />}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <Text color="secondary" type="supporting">
        The body shows opening to closing variance; the wicks show the low and
        high. Hollow green means variance fell; solid red means it rose.
      </Text>
      <details>
        <summary>View exact budget variances</summary>
        <table {...stylex.props(styles.table)}>
          <caption>Illustrative Q3 budget variances in dollars</caption>
          <thead>
            <tr>
              <th scope="col">Dept.</th>
              <th scope="col">Open</th>
              <th scope="col">High</th>
              <th scope="col">Low</th>
              <th scope="col">Close</th>
            </tr>
          </thead>
          <tbody>
            {data.map(({department, open, high, low, close}) => (
              <tr key={department}>
                <th scope="row" {...stylex.props(styles.rowLabel)}>
                  {department}
                </th>
                {[open, high, low, close].map((value, index) => (
                  <td key={index}>{formatVariance(value, true)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </VStack>
  );
}
