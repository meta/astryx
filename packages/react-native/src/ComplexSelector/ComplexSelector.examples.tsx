// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Button} from '../Button/Button';
import {defineExamples} from '../examples/defineExamples';
import {HStack} from '../HStack/HStack';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {
  ComplexSelector,
  useComplexSelectorContext,
  type ComplexSelectorProps,
} from './ComplexSelector';

const RANGES: ReadonlyArray<{value: string; label: string}> = [
  {value: '1d', label: 'Today'},
  {value: '7d', label: 'Last 7 days'},
  {value: '30d', label: 'Last 30 days'},
  {value: '90d', label: 'Last quarter'},
];

/** Twenty-four reporting windows, for the many-options story. */
const MANY_RANGES: ReadonlyArray<{value: string; label: string}> = Array.from(
  {length: 24},
  (_, index) => ({value: `w${index + 1}`, label: `Week ${index + 1}`}),
);

/** Panel content: a grid of range buttons; picking one commits and closes through the selector's context. */
function RangePanel({
  ranges = RANGES,
}: {
  ranges?: ReadonlyArray<{value: string; label: string}>;
}): React.JSX.Element {
  const selector = useComplexSelectorContext();
  return (
    <VStack gap={2}>
      <Text type="supporting" color="secondary">
        Reporting window
      </Text>
      <HStack gap={2} wrap="wrap">
        {ranges.map(range => (
          <Button
            key={range.value}
            label={range.label}
            size="sm"
            variant={selector?.value === range.value ? 'primary' : 'secondary'}
            onClick={() => {
              selector?.onChange(range.value);
              selector?.close();
            }}
          />
        ))}
      </HStack>
    </VStack>
  );
}

const labelOf = (value: string | undefined) =>
  RANGES.find(range => range.value === value)?.label;

export const examples = defineExamples<ComplexSelectorProps>({
  name: 'ComplexSelector',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: 'children is plain content: core’s render function (value, onChange, close, state) returns web UI, so the content reads value/onChange/close through useComplexSelectorContext() (exported from the ComplexSelector folder).',
    },
    {
      kind: 'platform',
      text: 'value is a string: core’s generic Value has no portable form.',
    },
    {
      kind: 'missing',
      text: 'changeAction is web-only (it returns a promise), so there is no optimistic value or pending state.',
    },
    {
      kind: 'missing',
      text: 'renderTrigger and handleRef are web-only: the trigger is always the selector’s own field control, opened by a tap or a screen reader’s activation.',
    },
    {
      kind: 'missing',
      text: 'Screen-reader focus does not move into the panel when it opens (its content is the caller’s); it returns to the trigger on close.',
    },
    {
      kind: 'platform',
      text: 'Without a LayerProvider the panel is drawn in place under the control: no flip, no clamp, no outside-tap dismissal.',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['size', 'variant'],
  examples: [
    {
      id: 'default',
      title: 'Custom panel content',
      description:
        'The panel holds any content; it commits through the selector’s context.',
      props: {label: 'Date range', value: '7d', placeholder: 'Pick a range'},
      source: [
        '// RangePanel is this example’s panel content (a grid of range buttons that commit and close through the selector), not a library component.',
        '<ComplexSelector',
        '  label="Date range"',
        '  value="7d"',
        '  placeholder="Pick a range"',
        '  onChange={setValue}',
        '  triggerLabel="Last 7 days"',
        '>',
        '  <RangePanel />',
        '</ComplexSelector>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', props.value ?? '7d');
        const shown = labelOf(value);
        return (
          <ComplexSelector
            {...props}
            label={props.label ?? 'Date range'}
            value={value ?? ''}
            onChange={setValue}
            {...(shown !== undefined ? {triggerLabel: shown} : null)}>
            <RangePanel />
          </ComplexSelector>
        );
      },
    },
    {
      id: 'toolbar',
      title: 'Toolbar trigger',
      description: 'variant="ghost" in a toolbar, small size.',
      props: {
        label: 'Range',
        value: '30d',
        variant: 'ghost',
        size: 'sm',
        startIcon: 'calendar',
      },
      source: [
        '// RangePanel is this example’s panel content (a grid of range buttons that commit and close through the selector), not a library component.',
        '<ComplexSelector',
        '  label="Range"',
        '  value="30d"',
        '  variant="ghost"',
        '  size="sm"',
        '  startIcon="calendar"',
        '  onChange={setValue}',
        '  triggerLabel="Last 30 days"',
        '>',
        '  <RangePanel />',
        '</ComplexSelector>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', props.value ?? '30d');
        const shown = labelOf(value);
        return (
          <ComplexSelector
            {...props}
            label={props.label ?? 'Range'}
            value={value ?? ''}
            onChange={setValue}
            {...(shown !== undefined ? {triggerLabel: shown} : null)}>
            <RangePanel />
          </ComplexSelector>
        );
      },
    },
  ],
  stories: [
    {id: 'placeholder', label: 'Placeholder', props: {value: ''}},
    {id: 'start-icon', label: 'Start icon', props: {startIcon: 'calendar'}},
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {id: 'loading', label: 'Loading', props: {isLoading: true}},
    {
      id: 'error',
      label: 'Error',
      props: {status: {type: 'error', message: 'Pick a range'}},
    },
    {
      id: 'success-tooltip',
      label: 'Success, tooltip message',
      props: {
        status: {type: 'success', message: 'Saved'},
        statusVariant: 'tooltip',
      },
    },
    {
      id: 'placement-above-end',
      label: 'Above, aligned to the end',
      props: {placement: 'above', alignment: 'end'},
    },
    {
      id: 'placement-start',
      label: 'Opens to the start',
      props: {placement: 'start'},
    },
    {
      id: 'placement-end-center',
      label: 'Opens to the end, centred',
      props: {placement: 'end', alignment: 'center'},
    },
    {
      id: 'warning-detached',
      label: 'Warning, detached message',
      props: {
        status: {type: 'warning', message: 'This range has partial data'},
        statusVariant: 'detached',
      },
    },
    {
      id: 'status-no-message',
      label: 'Error with no message',
      props: {status: {type: 'error'}},
    },
    {
      id: 'error-long-message',
      label: 'Long error message',
      props: {
        status: {
          type: 'error',
          message:
            'The selected range reaches past the data retention window, so the earliest days will show as empty in every chart.',
        },
      },
    },
    {
      id: 'error-disabled',
      label: 'Error and disabled',
      props: {
        isDisabled: true,
        status: {type: 'error', message: 'Pick a range'},
      },
    },
    {
      id: 'loading-icon',
      label: 'Loading with a start icon',
      props: {isLoading: true, startIcon: 'calendar'},
    },
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        label:
          'Reporting window for the quarterly revenue and retention dashboard shared with finance',
      },
    },
    {
      id: 'long-trigger-label',
      label: 'Long value, custom trigger label',
      props: {
        value: 'custom',
        triggerLabel:
          'March 1, 2026 to March 31, 2026, compared with the previous period of the same length',
      },
    },
    {
      id: 'long-placeholder',
      label: 'Long placeholder',
      props: {
        value: '',
        placeholder:
          'Pick the reporting window that every chart on this dashboard should use',
      },
    },
    {
      id: 'unbroken-value',
      label: 'Unbroken value (a URL)',
      props: {
        value: 'custom',
        triggerLabel:
          'https://analytics.example.com/reports/quarterly-revenue-and-retention-2026-q1-final',
      },
    },
    {
      id: 'icon-long-value',
      label: 'Start icon and long value',
      props: {
        value: 'custom',
        startIcon: 'calendar',
        triggerLabel:
          'Every weekday between January 5 and February 27, excluding public holidays',
      },
    },
    {
      id: 'chinese',
      label: 'Chinese label and value',
      props: {
        label: '日期范围',
        value: 'custom',
        triggerLabel: '过去七天',
        placeholder: '选择范围',
      },
    },
    {
      id: 'arabic',
      label: 'Arabic label and value',
      props: {
        label: 'نطاق التاريخ',
        value: 'custom',
        triggerLabel: 'آخر سبعة أيام',
        placeholder: 'اختر النطاق',
      },
    },
    {
      id: 'mixed-scripts',
      label: 'Mixed scripts',
      props: {
        label: 'Range 范围 النطاق',
        value: 'custom',
        triggerLabel: 'Q1 2026 第一季度 الربع الأول',
      },
    },
    {
      id: 'empty-placeholder',
      label: 'Empty placeholder',
      props: {value: '', placeholder: ''},
    },
    {
      id: 'ghost-loading',
      label: 'Ghost, loading',
      example: 'toolbar',
      props: {isLoading: true},
    },
    {
      id: 'ghost-error',
      label: 'Ghost, error',
      example: 'toolbar',
      props: {status: {type: 'error', message: 'Pick a range'}},
    },
    {
      id: 'secondary-long-value',
      label: 'Secondary, long value',
      props: {
        variant: 'secondary',
        value: 'custom',
        triggerLabel:
          'Last 30 days compared with the 30 days before, in the venue’s time zone',
      },
    },
    {
      id: 'many-options',
      label: 'Panel with 24 options',
      props: {value: 'w3'},
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', props.value ?? 'w3');
        const shown = MANY_RANGES.find(range => range.value === value)?.label;
        return (
          <ComplexSelector
            {...props}
            label={props.label ?? 'Date range'}
            value={value ?? ''}
            onChange={setValue}
            {...(shown !== undefined ? {triggerLabel: shown} : null)}>
            <RangePanel ranges={MANY_RANGES} />
          </ComplexSelector>
        );
      },
    },
    {
      id: 'empty-panel',
      label: 'Empty panel',
      props: {value: ''},
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', props.value ?? '');
        return (
          <ComplexSelector
            {...props}
            label={props.label ?? 'Date range'}
            value={value ?? ''}
            onChange={setValue}>
            {null}
          </ComplexSelector>
        );
      },
    },
  ],
});
