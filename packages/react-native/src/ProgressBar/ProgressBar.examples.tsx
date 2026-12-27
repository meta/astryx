// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {VStack} from '../VStack/VStack';
import {ProgressBar, type ProgressBarProps} from './ProgressBar';
import {PROGRESS_BAR_CONTRACT} from './ProgressBar.contract';

export const examples = defineExamples<ProgressBarProps>({
  name: 'ProgressBar',
  status: 'platform-differences',
  gaps: [
    {
      kind: 'platform',
      text: "Mark labels are not revealed by a tooltip (core shows them on hover/focus); on touch they are read only as part of the bar's value words.",
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['variant'],
  examples: [
    {
      id: 'default',
      title: 'Progress bar',
      props: {
        ...seed<ProgressBarProps>('ProgressBar', PROGRESS_BAR_CONTRACT),
        label: 'Uploading files',
        value: 40,
      },
      render: props => (
        <ProgressBar {...props} label={props.label ?? 'Uploading files'} />
      ),
    },
    {
      id: 'variants',
      title: 'Semantic variants',
      props: {hasValueLabel: true},
      source: [
        '<VStack',
        '  gap={4}',
        '>',
        '  <ProgressBar',
        '    hasValueLabel',
        '    label="Syncing library"',
        '    value={30}',
        '    variant="accent"',
        '  />',
        '  <ProgressBar',
        '    hasValueLabel',
        '    label="Backup complete"',
        '    value={100}',
        '    variant="success"',
        '  />',
        '  <ProgressBar',
        '    hasValueLabel',
        '    label="Storage almost full"',
        '    value={88}',
        '    variant="warning"',
        '  />',
        '  <ProgressBar',
        '    hasValueLabel',
        '    label="Import failed"',
        '    value={52}',
        '    variant="error"',
        '  />',
        '  <ProgressBar',
        '    hasValueLabel',
        '    label="Queued"',
        '    value={20}',
        '    variant="neutral"',
        '  />',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <VStack gap={4}>
          <ProgressBar
            {...props}
            label="Syncing library"
            value={30}
            variant="accent"
          />
          <ProgressBar
            {...props}
            label="Backup complete"
            value={100}
            variant="success"
          />
          <ProgressBar
            {...props}
            label="Storage almost full"
            value={88}
            variant="warning"
          />
          <ProgressBar
            {...props}
            label="Import failed"
            value={52}
            variant="error"
          />
          <ProgressBar {...props} label="Queued" value={20} variant="neutral" />
        </VStack>
      ),
    },
    {
      id: 'marks',
      title: 'Target marks',
      description:
        'Marks stay visible below and past the fill; their labels sit under the track.',
      props: {
        label: 'Monthly goal',
        value: 62,
        hasValueLabel: true,
        marks: [
          {value: 50, label: 'Halfway'},
          {value: 80, label: 'Stretch goal'},
        ],
      },
      render: props => (
        <ProgressBar {...props} label={props.label ?? 'Monthly goal'} />
      ),
    },
  ],
  stories: [
    {
      id: 'value-words',
      label: 'Value words given',
      props: {hasValueLabel: true, value: 3, max: 5, valueText: '3 of 5 steps'},
    },
    {
      id: 'value-label',
      label: 'Value label',
      props: {hasValueLabel: true, value: 65},
    },
    {id: 'label-hidden', label: 'Hidden label', props: {isLabelHidden: true}},
    {
      id: 'indeterminate',
      label: 'Indeterminate',
      props: {isIndeterminate: true},
    },
    {
      id: 'disabled',
      label: 'Disabled',
      props: {isDisabled: true, hasValueLabel: true},
    },
    {
      id: 'complete',
      label: 'Complete',
      props: {variant: 'success', value: 100, hasValueLabel: true},
    },
    // Edge cases.
    {id: 'zero', label: 'Zero', props: {value: 0, hasValueLabel: true}},
    {
      id: 'no-value',
      label: 'No value given',
      render: () => <ProgressBar label="Uploading files" hasValueLabel />,
    },
    {
      id: 'over-max',
      label: 'Value past the maximum',
      props: {value: 140, hasValueLabel: true},
    },
    {
      id: 'negative',
      label: 'Negative value',
      props: {value: -20, hasValueLabel: true},
    },
    {
      id: 'custom-max',
      label: 'Custom maximum (3 of 7 steps)',
      props: {label: 'Setup steps', value: 3, max: 7, hasValueLabel: true},
    },
    {
      id: 'zero-max',
      label: 'Maximum of zero',
      props: {value: 0, max: 0, hasValueLabel: true},
    },
    {
      id: 'fractional',
      label: 'Fractional value',
      props: {value: 33.333, hasValueLabel: true},
    },
    {
      id: 'huge-numbers',
      label: 'Very large numbers',
      props: {
        label: 'Records migrated',
        value: 734_219_008,
        max: 1_000_000_000,
        hasValueLabel: true,
      },
    },
    {
      id: 'tiny-fill',
      label: 'Barely started',
      props: {value: 0.5, hasValueLabel: true},
    },
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        label:
          'Uploading 1,248 photos and videos from your camera roll to the shared family album',
        hasValueLabel: true,
        value: 47,
      },
    },
    {
      id: 'unbroken-label',
      label: 'Unbroken file name label',
      props: {
        label:
          'Uploading_quarterly-financial-report_final_v12_reviewed_signed_2026-11-07.pdf',
        hasValueLabel: true,
        value: 72,
      },
    },
    {
      id: 'non-latin',
      label: 'Chinese label',
      props: {label: '正在上传文件', hasValueLabel: true, value: 40},
    },
    {
      id: 'arabic',
      label: 'Arabic label',
      props: {label: 'جارٍ تحميل الملفات', hasValueLabel: true, value: 40},
    },
    {
      id: 'indeterminate-value-label',
      label: 'Indeterminate with a value label',
      props: {isIndeterminate: true, hasValueLabel: true},
    },
    {
      id: 'indeterminate-disabled',
      label: 'Indeterminate, disabled',
      props: {isIndeterminate: true, isDisabled: true},
    },
    {
      id: 'error-disabled',
      label: 'Error, disabled',
      props: {
        variant: 'error',
        isDisabled: true,
        hasValueLabel: true,
        value: 52,
      },
    },
    {
      id: 'hidden-label-value',
      label: 'Hidden label with a value label',
      props: {isLabelHidden: true, hasValueLabel: true, value: 80},
    },
    {
      id: 'mark-at-ends',
      label: 'Marks at 0 and 100',
      example: 'marks',
      props: {
        marks: [
          {value: 0, label: 'Start'},
          {value: 100, label: 'Finish'},
        ],
      },
    },
    {
      id: 'crowded-marks',
      label: 'Close marks with long labels',
      example: 'marks',
      props: {
        marks: [
          {value: 45, label: 'Minimum viable launch'},
          {value: 50, label: 'Halfway to the yearly target'},
          {value: 55, label: 'Board review'},
        ],
      },
    },
    {
      id: 'many-marks',
      label: 'Ten marks',
      example: 'marks',
      props: {
        marks: Array.from({length: 10}, (_, index) => ({
          value: (index + 1) * 10,
          label: `${(index + 1) * 10}%`,
        })),
      },
    },
    {
      id: 'mark-past-max',
      label: 'Mark outside the range',
      example: 'marks',
      props: {
        marks: [
          {value: 120, label: 'Overflow'},
          {value: -10, label: 'Below zero'},
        ],
      },
    },
  ],
});
