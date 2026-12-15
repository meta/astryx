// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file Demonstrates zoom independent of the full-week order total.
 * @input Daily order counts.
 * @output A chart with a resettable view and a full-week total.
 * @position Live example in the Layout & interactions guide.
 */

import {useId, useState} from 'react';
import {ZoomIn, ZoomOut} from 'lucide-react';
import {Chart, ChartAxis, ChartGrid, line} from '@astryxdesign/charts';
import {Button} from '@astryxdesign/core/Button';
import {ButtonGroup} from '@astryxdesign/core/ButtonGroup';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';

const days = [1, 2, 3, 4, 5, 6, 7];
const orders = [42, 54, 47, 82, 63, 73, 78];
const windows: [number, number][] = [
  [1, 7],
  [2, 6],
  [3, 5],
];
const lastLevel = windows.length - 1;
const dateLabel = (day: number) => `Jun ${day}`;

function OrderZoomControls({
  level,
  onChange,
}: {
  level: number;
  onChange: (level: number) => void;
}) {
  return (
    <ButtonGroup label="Chart zoom" size="sm">
      <IconButton
        label="Zoom in"
        icon={<Icon icon={ZoomIn} />}
        isDisabled={level === lastLevel}
        onClick={() => onChange(level + 1)}
      />
      <IconButton
        label="Zoom out"
        icon={<Icon icon={ZoomOut} />}
        isDisabled={level === 0}
        onClick={() => onChange(level - 1)}
      />
      <Button
        label="Reset"
        aria-label="Reset zoom"
        isDisabled={level === 0}
        onClick={() => onChange(0)}
      />
    </ButtonGroup>
  );
}

export default function OrderRange() {
  const titleId = useId();
  const [level, setLevel] = useState(0);
  const [hasChanged, setHasChanged] = useState(false);
  const [start, end] = windows[level];
  const data = days.map((day, index) => ({day, orders: orders[index]}));
  const total = orders.reduce((sum, value) => sum + value, 0);
  const summary = `The chart shows June ${start}–${end}, and the full week had ${total} orders.`;

  return (
    <VStack
      gap={3}
      width="min(520px, calc(100vw - 88px))"
      role="group"
      aria-labelledby={titleId}>
      <VStack gap={1}>
        <HStack gap={3} wrap="wrap" justify="between" vAlign="center">
          <Text id={titleId} type="body" weight="semibold" display="block">
            Daily orders
          </Text>
          <OrderZoomControls
            level={level}
            onChange={next => {
              setLevel(next);
              setHasChanged(true);
            }}
          />
        </HStack>
        <Text as="div" type="supporting">
          {summary}
        </Text>
        <VisuallyHidden role="status">
          {hasChanged ? summary : ''}
        </VisuallyHidden>
      </VStack>
      <Chart
        data={data}
        xKey="day"
        xDomain={[start, end]}
        yDomain={[0, 100]}
        formatXValue={value => dateLabel(Number(value))}
        height={185}
        margin={{left: 36, right: 24}}
        grid={<ChartGrid horizontal />}
        axes={
          <>
            <ChartAxis position="left" tickCount={4} />
            <ChartAxis
              position="bottom"
              tickCount={Math.min(4, end - start)}
              formatTick={value => dateLabel(Number(value))}
            />
          </>
        }
        series={[line('orders', {label: 'Orders', dots: true})]}
      />
    </VStack>
  );
}
