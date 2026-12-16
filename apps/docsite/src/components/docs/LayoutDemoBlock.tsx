// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file Hosts documentation-only controls outside chart previews.
 * @input A shared chart example entry.
 * @output The example card with demo controls in its header.
 * @position Used by the Layout & interactions guide.
 */

import {lazy, Suspense, useState, type ReactNode} from 'react';
import {FoldHorizontal} from 'lucide-react';
import type {LegendPosition} from '@astryxdesign/charts';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {HStack} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {Spinner} from '@astryxdesign/core/Spinner';
import {ToggleButton} from '@astryxdesign/core/ToggleButton';
import type {ExampleEntry} from '../../generated/exampleRegistry';
import {ExampleBlock} from '../component-detail/ExampleBlock';
import type {LiveOrdersStep} from './foundations-examples/LiveOrdersPreview';
import type {OrderChartState} from './foundations-examples/OrderStates';
import {exploreOrdersSource} from './exploreOrdersSource';
import {orderStateSource} from './orderStateSource';

const ExploreOrders = lazy(
  () => import('./foundations-examples/ExploreOrders'),
);

const lessons = [
  {value: 'selection', label: 'Selection'},
  {value: 'filter', label: 'Filtering'},
  {value: 'drill', label: 'Drill-down'},
  {value: 'legend', label: 'Legend toggle'},
] as const;

type Lesson = (typeof lessons)[number]['value'];

export function LayoutDemoBlock({entry}: {entry: ExampleEntry}) {
  const [lesson, setLesson] = useState<Lesson>('selection');
  const source = exploreOrdersSource(entry.source, lesson);

  return (
    <ExampleBlock
      componentName="Chart"
      entry={{...entry, source}}
      previewWidth="min(520px, calc(100vw - 88px))"
      headerControls={
        <Selector
          label="Example"
          isLabelHidden
          size="sm"
          variant="ghost"
          width={160}
          options={lessons.map(option => ({...option}))}
          value={lesson}
          onChange={value => {
            const next = lessons.find(option => option.value === value);
            if (next) {
              setLesson(next.value);
            }
          }}
        />
      }
      preview={
        <Suspense fallback={<Spinner size="md" />}>
          <ExploreOrders key={lesson} lesson={lesson} />
        </Suspense>
      }
    />
  );
}

const LegendLayout = lazy(() => import('./foundations-examples/LegendLayout'));

const legendPositions = [
  {value: 'bottom', label: 'Bottom'},
  {value: 'top', label: 'Top'},
  {value: 'start', label: 'Start'},
  {value: 'end', label: 'End'},
] as const satisfies readonly {value: LegendPosition; label: string}[];

export function LegendDemoBlock({entry}: {entry: ExampleEntry}) {
  const [position, setPosition] = useState<LegendPosition>('bottom');
  const [narrow, setNarrow] = useState(false);
  const source = entry.source
    .replace("position = 'bottom'", `position = '${position}'`)
    .replace('narrow = false', `narrow = ${narrow}`);

  return (
    <ExampleBlock
      componentName="Chart"
      entry={{...entry, source}}
      previewWidth={
        narrow
          ? 'min(260px, calc(100vw - 88px))'
          : 'min(520px, calc(100vw - 88px))'
      }
      headerControls={
        <HStack gap={4} wrap="wrap" vAlign="center" justify="end">
          <Selector
            label="Legend position"
            isLabelHidden
            size="sm"
            variant="ghost"
            width={120}
            options={legendPositions.map(option => ({...option}))}
            value={position}
            onChange={value => {
              const option = legendPositions.find(item => item.value === value);
              if (option) {
                setPosition(option.value);
              }
            }}
          />
          <ToggleButton
            label="Narrow preview"
            size="sm"
            isIconOnly
            icon={<Icon icon={FoldHorizontal} size="sm" />}
            isPressed={narrow}
            onPressedChange={setNarrow}
          />
        </HStack>
      }
      preview={
        <Suspense fallback={<Spinner size="md" />}>
          <LegendLayout position={position} narrow={narrow} />
        </Suspense>
      }
    />
  );
}

const ProductSeries = lazy(
  () => import('./foundations-examples/ProductSeries'),
);
const OrderStates = lazy(() => import('./foundations-examples/OrderStates'));
const LegendDirection = lazy(
  () => import('./foundations-examples/LegendDirection'),
);
const LiveOrdersPreview = lazy(
  () => import('./foundations-examples/LiveOrdersPreview'),
);

type DemoProps = {entry: ExampleEntry};

function ChartDemo({
  entry,
  controls,
  children,
  width,
}: DemoProps & {controls?: ReactNode; children: ReactNode; width: string}) {
  return (
    <ExampleBlock
      componentName="Chart"
      entry={entry}
      previewWidth={width}
      headerControls={controls}
      preview={<Suspense fallback={<Spinner size="md" />}>{children}</Suspense>}
    />
  );
}

export function ProductSeriesDemoBlock({entry}: DemoProps) {
  return (
    <ChartDemo entry={entry} width="min(560px, calc(100vw - 88px))">
      <ProductSeries />
    </ChartDemo>
  );
}

const states: OrderChartState[] = [
  'Initial loading',
  'No data',
  'No matching results',
  'Error',
  'Refreshing',
  'Partial data',
];

export function OrderStatesDemoBlock({entry}: DemoProps) {
  const [state, setState] = useState<OrderChartState>('Initial loading');
  const source = orderStateSource(state);

  return (
    <ChartDemo
      entry={{...entry, source}}
      width="min(560px, calc(100vw - 80px))"
      controls={
        <Selector
          label="Preview state"
          isLabelHidden
          size="sm"
          variant="ghost"
          width={210}
          options={states}
          value={state}
          onChange={value => {
            const next = states.find(item => item === value);
            if (next) {
              setState(next);
            }
          }}
        />
      }>
      <OrderStates
        key={state}
        initialState={state}
        onRetry={() => setState('Initial loading')}
      />
    </ChartDemo>
  );
}

export function LegendDirectionDemoBlock({entry}: DemoProps) {
  const [rtl, setRtl] = useState(false);
  const [end, setEnd] = useState(false);
  const source = entry.source
    .replace('rtl = false', `rtl = ${rtl}`)
    .replace('end = false', `end = ${end}`);

  return (
    <ChartDemo
      entry={{...entry, source}}
      width="min(540px, calc(100vw - 80px))"
      controls={
        <HStack gap={4} wrap="wrap" vAlign="center" justify="end">
          <Selector
            label="Reading direction"
            isLabelHidden
            size="sm"
            variant="ghost"
            width={155}
            options={[
              {value: 'ltr', label: 'Left to right'},
              {value: 'rtl', label: 'Right to left'},
            ]}
            value={rtl ? 'rtl' : 'ltr'}
            onChange={value => setRtl(value === 'rtl')}
          />
          <Selector
            label="Legend position"
            isLabelHidden
            size="sm"
            variant="ghost"
            width={105}
            options={[
              {value: 'start', label: 'Start'},
              {value: 'end', label: 'End'},
            ]}
            value={end ? 'end' : 'start'}
            onChange={value => setEnd(value === 'end')}
          />
        </HStack>
      }>
      <LegendDirection rtl={rtl} end={end} />
    </ChartDemo>
  );
}

export function LiveOrdersDemoBlock({entry}: DemoProps) {
  const [step, setStep] = useState<LiveOrdersStep>(0);
  return (
    <ChartDemo
      entry={entry}
      width="min(520px, calc(100vw - 88px))"
      controls={
        <Button
          label={step === 2 ? 'Start over' : 'Simulate update'}
          variant="ghost"
          size="sm"
          onClick={() =>
            setStep(current => (current === 0 ? 1 : current === 1 ? 2 : 0))
          }
        />
      }>
      <LiveOrdersPreview step={step} />
    </ChartDemo>
  );
}
