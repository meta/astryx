// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @input The selected Chart states lesson.
 * @output A standalone snippet for that state, without the docs demo controls.
 * @position Supplies Code, Copy, and Playground for the Chart states card.
 */

import type {OrderChartState} from './foundations-examples/OrderStates';

const chartImport = `import {Chart, ChartAxis, ChartGrid, line} from '@astryxdesign/charts';`;
const emptyStateImports = `import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';`;
const spinnerImport = `import {Spinner} from '@astryxdesign/core/Spinner';`;
const buttonImport = `import {Button} from '@astryxdesign/core/Button';`;
const stateImport = `import {useState} from 'react';`;

function chartData(wednesday: number | null) {
  return `const data = [
  {day: 'Mon', orders: 42},
  {day: 'Tue', orders: 58},
  {day: 'Wed', orders: ${wednesday}},
  {day: 'Thu', orders: 61},
  {day: 'Fri', orders: 76},
];`;
}

const chart = `<Chart
  title="Weekly orders"
  subtitle="This view covers June 1–5 across all regions."
  data={data}
  xKey="day"
  height={175}
  yDomain={[0, 100]}
  grid={<ChartGrid horizontal />}
  axes={
    <>
      <ChartAxis position="left" />
      <ChartAxis position="bottom" />
    </>
  }
  series={[line('orders', {label: 'Orders', dots: true})]}
/>`;

const indent = (source: string, spaces: number) =>
  source
    .split('\n')
    .map(line => ' '.repeat(spaces) + line)
    .join('\n');

export function orderStateSource(state: OrderChartState): string {
  let source: string;
  switch (state) {
    case 'Initial loading':
      source = `${spinnerImport}

export default function LoadingOrders() {
  return <Spinner label="Loading weekly orders…" />;
}`;
      break;
    case 'No data':
      source = `import {Inbox} from 'lucide-react';
${emptyStateImports}

export default function NoOrders() {
  return (
    <EmptyState
      icon={<Icon icon={Inbox} size="lg" />}
      title="No orders to show"
      description="No orders were recorded during this period."
      isCompact
    />
  );
}`;
      break;
    case 'No matching results':
      source = `${stateImport}
import {Inbox} from 'lucide-react';
${chartImport}
${buttonImport}
${emptyStateImports}
import {VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';

${chartData(64)}

export default function FilteredOrders() {
  const [filtered, setFiltered] = useState(true);

  return (
    <VStack gap={4}>
      {filtered ? (
        <EmptyState
          icon={<Icon icon={Inbox} size="lg" />}
          title="No matching orders"
          description="No orders match the West region filter."
          actions={<Button label="Clear filters" onClick={() => setFiltered(false)} />}
          isCompact
        />
      ) : (
${indent(chart, 8)}
      )}
      <Text as="div" role="status" type="supporting">
        {filtered ? '' : 'Showing all regions.'}
      </Text>
    </VStack>
  );
}`;
      break;
    case 'Error':
      source = `${stateImport}
import {CircleX} from 'lucide-react';
${buttonImport}
${emptyStateImports}
${spinnerImport}

export default function OrdersError() {
  const [retrying, setRetrying] = useState(false);

  if (retrying) {
    return <Spinner label="Loading weekly orders…" />;
  }

  return (
    <EmptyState
      icon={<Icon icon={CircleX} size="lg" color="error" />}
      title="Couldn’t load weekly orders"
      description="Try loading the chart again."
      actions={<Button label="Retry" onClick={() => setRetrying(true)} />}
      isCompact
    />
  );
}`;
      break;
    case 'Refreshing':
    case 'Partial data': {
      const partial = state === 'Partial data';
      const banner = partial
        ? '<Banner status="warning" title="Wednesday’s order data is unavailable." />'
        : '<Banner status="info" title="Updating · last updated 3:42 PM UTC" />';
      source = `${chartImport}
import {Banner} from '@astryxdesign/core/Banner';
import {VStack} from '@astryxdesign/core/Layout';

${chartData(partial ? null : 64)}

export default function ${partial ? 'PartialOrders' : 'RefreshingOrders'}() {
  return (
    <VStack gap={4}>
${indent(chart, 6)}
      ${banner}
    </VStack>
  );
}`;
      break;
    }
  }
  return `'use client';\n\n${source}\n`;
}
