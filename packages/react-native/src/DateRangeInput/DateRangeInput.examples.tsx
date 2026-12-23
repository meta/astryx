// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {StyleSheet, View} from 'react-native';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {StageFill} from '../examples/internal/StageFill';
import type {ExampleState} from '../examples/types';
import {AstryxCapabilitiesProvider} from '../platform/capabilities/context';
import {VStack} from '../VStack/VStack';
import {DateRangeInput, type DateRangeInputProps} from './DateRangeInput';
import {
  DATE_RANGE_INPUT_CONTRACT,
  type DateRange,
} from './DateRangeInput.contract';

const MARCH_WEEK: DateRange = {start: '2026-03-09', end: '2026-03-13'};
const NONE: DateRange = {start: '', end: ''};
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function controlled(fallbackLabel: string, initial: DateRange) {
  return (
    props: Partial<DateRangeInputProps>,
    state: ExampleState<DateRangeInputProps>,
  ) => {
    const [value, setValue] = state.useValue('value', props.value ?? initial);
    // A range field fills its row in an app; StageFill gives it the stage's width (the doc site shrink-wraps examples).
    return (
      <StageFill>
        <DateRangeInput
          {...props}
          label={props.label ?? fallbackLabel}
          value={value ?? NONE}
          onChange={setValue}
        />
      </StageFill>
    );
  };
}

/** The narrow columns of the Storybook's edge cases. */
const styles = StyleSheet.create({column: {width: 160}});

export const examples = defineExamples<DateRangeInputProps>({
  name: 'DateRangeInput',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: '`presentation` is added here (core’s DateRangeInput has none), with DateInput’s values. The default draws the Astryx range calendar (`adaptive-bottom-sheet`); where a theme (`native.presentation`, iOS Default) or the provider’s `nativePresentation` opts in, or `presentation` asks, the platform package’s native range picker shows on touch: Android’s Material range picker; on iOS (no system range picker) the Astryx field opens a native sheet with Starts and Ends rows of compact date pickers. presets, span limits and a non-Gregorian calendar keep the Astryx range calendar.',
    },
    {
      kind: 'platform',
      text: 'The Astryx picker is a bottom sheet with the presets above the calendar (a popover on a fine pointer or with presentation="popover"); core’s popover with a preset sidebar and hover preview is a pointer surface.',
    },
    {
      kind: 'platform',
      text: 'No range (core: null) is `{start: ’’, end: ’’}`, and clearing reports it; the DateRangePreset shape is not in the vendored core doc and is declared here as `{label, value}`.',
    },
    {
      kind: 'missing',
      text: 'dateConstraints and changeAction are web-only; weekStartsOn takes the numbers 0–6 only.',
    },
    {
      kind: 'platform',
      text: 'Range words use Intl.DateTimeFormat#formatRange where the engine has it, else the two dates joined by an en dash.',
    },
    {
      kind: 'missing',
      text: 'disabledMessage shows on a long press of the field and is the accessibility hint; core shows it on hover/keyboard focus. Tapping the label does not open the picker.',
    },
    {
      kind: 'missing',
      text: 'The calendar’s range endpoint words (“start date”, “end date”) are English until the strings catalog has them.',
    },
  ],
  nativeAdditions: ['native range picker'],
  platforms: ['ios', 'android'],
  grid: ['size'],
  examples: [
    {
      id: 'default',
      title: 'Report period',
      props: {
        ...seed<DateRangeInputProps>(
          'DateRangeInput',
          DATE_RANGE_INPUT_CONTRACT,
        ),
        label: 'Report period',
        value: MARCH_WEEK,
      },
      render: controlled('Report period', MARCH_WEEK),
    },
    {
      id: 'presentation',
      title: 'Presentation',
      description:
        'Astryx draws by default; adaptive-native asks for the native range picker.',
      props: {},
      source: [
        '<VStack',
        '  gap={3}',
        '>',
        '  <DateRangeInput',
        '    label="Default (Astryx)"',
        '    value={{start: "2026-03-09", end: "2026-03-13"}}',
        '    onChange={setValue}',
        '  />',
        '  <DateRangeInput',
        '    presentation="adaptive-native"',
        '    label="Native range picker"',
        '    value={{start: "2026-03-09", end: "2026-03-13"}}',
        '    onChange={setValue}',
        '  />',
        '  <DateRangeInput',
        '    presentation="popover"',
        '    label="Astryx popover"',
        '    value={{start: "2026-03-09", end: "2026-03-13"}}',
        '    onChange={setValue}',
        '  />',
        '</VStack>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', MARCH_WEEK);
        return (
          <StageFill>
            <VStack gap={3}>
              <DateRangeInput
                {...props}
                label="Default (Astryx)"
                value={value ?? NONE}
                onChange={setValue}
              />
              <DateRangeInput
                {...props}
                presentation="adaptive-native"
                label="Native range picker"
                value={value ?? NONE}
                onChange={setValue}
              />
              <DateRangeInput
                {...props}
                presentation="popover"
                label="Astryx popover"
                value={value ?? NONE}
                onChange={setValue}
              />
            </VStack>
          </StageFill>
        );
      },
    },
    {
      id: 'presets',
      title: 'Presets',
      description:
        'Quick-select ranges above the calendar; a preset that breaks min/max or the span rules is disabled.',
      props: {
        label: 'Period',
        description: 'Both ends included',
        labelTooltip: 'Data refreshes nightly',
        status: {type: 'success', message: 'Data available'},
        statusVariant: 'tooltip',
        value: {start: '2026-03-09', end: '2026-03-15'},
        max: '2026-03-31',
        presets: [
          {
            label: 'First week',
            value: {start: '2026-03-01', end: '2026-03-07'},
          },
          {
            label: 'Second week',
            value: {start: '2026-03-09', end: '2026-03-15'},
          },
          {label: 'March', value: {start: '2026-03-01', end: '2026-03-31'}},
          {
            label: 'Next 7 days',
            value: {start: '2026-03-30', end: '2026-04-05'},
          },
        ],
      },
      render: controlled('Period', {start: '2026-03-09', end: '2026-03-15'}),
    },
    {
      id: 'span-limits',
      title: 'Stays of 2 to 7 days',
      description:
        'In the calendar, days that make a stay too short or too long are disabled.',
      props: {
        label: 'Stay',
        value: {start: '2026-03-10', end: '2026-03-14'},
        minRangeSpan: 2,
        maxRangeSpan: 7,
        min: '2026-03-01',
        numberOfMonths: 1,
      },
      render: controlled('Stay', {start: '2026-03-10', end: '2026-03-14'}),
    },
  ],
  stories: [
    {id: 'empty', label: 'Empty', props: {value: NONE}},
    {id: 'required', label: 'Required', props: {isRequired: true}},
    {id: 'optional', label: 'Optional', props: {isOptional: true}},
    {id: 'label-hidden', label: 'Hidden label', props: {isLabelHidden: true}},
    {
      id: 'disabled',
      label: 'Disabled',
      props: {isDisabled: true, disabledMessage: 'Fixed for this dashboard'},
    },
    {id: 'loading', label: 'Loading', props: {isLoading: true}},
    {id: 'no-clear', label: 'No clear button', props: {hasClear: false}},
    {
      id: 'error',
      label: 'Error',
      props: {status: {type: 'error', message: 'Pick at most 31 days'}},
    },
    {
      id: 'description',
      label: 'With a description',
      props: {description: 'Both ends included'},
    },
    {
      id: 'label-tooltip',
      label: 'Label tooltip',
      props: {labelTooltip: 'Data refreshes nightly'},
    },
    {
      id: 'placeholder',
      label: 'Empty with a placeholder',
      props: {value: NONE, placeholder: 'Pick a period'},
    },
    {
      id: 'warning-detached',
      label: 'Warning, detached message',
      props: {
        status: {
          type: 'warning',
          message: 'The last two days are still processing',
        },
        statusVariant: 'detached',
      },
    },
    {
      id: 'success-tooltip',
      label: 'Success, tooltip message',
      props: {
        status: {type: 'success', message: 'Data available'},
        statusVariant: 'tooltip',
      },
    },
    {
      id: 'error-no-message',
      label: 'Error with no message',
      props: {status: {type: 'error'}},
    },
    {
      id: 'error-disabled',
      label: 'Error and disabled',
      props: {
        isDisabled: true,
        status: {type: 'error', message: 'Pick at most 31 days'},
      },
    },
    {
      id: 'disabled-empty',
      label: 'Disabled and empty',
      props: {isDisabled: true, value: NONE},
    },
    {
      id: 'loading-empty',
      label: 'Loading and empty',
      props: {isLoading: true, value: NONE},
    },
    {
      id: 'single-day',
      label: 'One-day range',
      props: {value: {start: '2026-03-21', end: '2026-03-21'}},
    },
    {
      id: 'year-long',
      label: 'Range across years',
      props: {value: {start: '2025-12-15', end: '2027-01-15'}},
    },
    {
      id: 'far-dates',
      label: 'Far past to far future',
      props: {value: {start: '1900-01-01', end: '2099-12-31'}},
    },
    {
      id: 'outside-bounds',
      label: 'Value outside min and max',
      props: {
        value: {start: '2026-01-05', end: '2026-01-11'},
        min: '2026-03-01',
        max: '2026-03-31',
      },
    },
    {
      id: 'small-everything',
      label: 'Small, error and clear button',
      props: {
        size: 'sm',
        hasClear: true,
        status: {type: 'error', message: 'Pick at most 31 days'},
      },
    },
    {
      id: 'large-everything',
      label: 'Large, required, description and tooltip',
      props: {
        size: 'lg',
        isRequired: true,
        description: 'Both ends included',
        labelTooltip: 'Data refreshes nightly',
      },
    },
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        label:
          'Reporting period for the quarterly revenue, retention and churn review shared with finance',
      },
    },
    {
      id: 'long-description',
      label: 'Long description',
      props: {
        description:
          'Pick the days the report should cover. Both ends are included, and days still being processed overnight show as partial in every chart.',
      },
    },
    {
      id: 'long-error',
      label: 'Long error message',
      props: {
        status: {
          type: 'error',
          message:
            'This period reaches past the 13-month data retention window, so the earliest weeks will appear empty in every chart and export.',
        },
      },
    },
    {
      id: 'long-placeholder',
      label: 'Long placeholder',
      props: {
        value: NONE,
        placeholder:
          'Pick the first and last day the quarterly report should cover',
      },
    },
    {
      id: 'unbroken-label',
      label: 'Unbroken label',
      props: {
        label: 'quarterly_revenue_retention_reporting_period_finance_review',
      },
    },
    {
      id: 'chinese',
      label: 'Chinese label',
      props: {
        label: '报告期间',
        description: '包含起止日期',
        placeholder: '选择期间',
      },
    },
    {
      id: 'arabic',
      label: 'Arabic label',
      props: {label: 'فترة التقرير', description: 'يشمل اليومين الأول والأخير'},
    },
    {
      id: 'mixed-scripts',
      label: 'Mixed scripts',
      props: {
        label: 'Period 期间 الفترة',
        status: {
          type: 'warning',
          message: 'Partial data 部分数据 بيانات جزئية',
        },
      },
    },
    {
      id: 'many-presets',
      label: '12 presets',
      example: 'presets',
      props: {
        max: '2026-12-31',
        presets: MONTHS.map((month, index) => {
          const number = String(index + 1).padStart(2, '0');
          return {
            label: month,
            value: {start: `2026-${number}-01`, end: `2026-${number}-28`},
          };
        }),
      },
    },
    {
      id: 'long-preset-labels',
      label: 'Long preset labels',
      example: 'presets',
      props: {
        presets: [
          {
            label: 'The first full working week of the month, Monday to Friday',
            value: {start: '2026-03-02', end: '2026-03-06'},
          },
          {
            label: 'Everything from the start of March to the end of the month',
            value: {start: '2026-03-01', end: '2026-03-31'},
          },
        ],
      },
    },
    {
      id: 'empty-presets',
      label: 'No presets',
      example: 'presets',
      props: {presets: []},
    },
    {
      id: 'span-one-day',
      label: 'Span limited to one day',
      example: 'span-limits',
      props: {
        minRangeSpan: 1,
        maxRangeSpan: 1,
        value: {start: '2026-03-10', end: '2026-03-10'},
      },
    },
    {
      id: 'two-months-monday',
      label: 'Two months, Monday first',
      props: {numberOfMonths: 2, weekStartsOn: 1, presentation: 'bottom-sheet'},
    },
    {
      id: 'hebrew-calendar',
      label: 'Hebrew calendar system',
      props: {calendar: 'hebrew'},
    },
    {
      id: 'narrow',
      label: 'Very narrow (160 wide)',
      props: {hasClear: true},
      render: (props, state) => (
        <View style={styles.column}>
          {controlled('Report period', MARCH_WEEK)(props, state)}
        </View>
      ),
    },
    {
      id: 'native-opt-in',
      label: 'Native range picker under a native opt-in',
      render: (props, state) => (
        <AstryxCapabilitiesProvider
          nativePresentation={{DateRangeInput: 'adaptive-native'}}>
          {controlled('Report period', MARCH_WEEK)(props, state)}
        </AstryxCapabilitiesProvider>
      ),
    },
  ],
});
