// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {StyleSheet, View} from 'react-native';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {StageFill} from '../examples/internal/StageFill';
import type {ExampleState} from '../examples/types';
import {AstryxCapabilitiesProvider} from '../platform/capabilities/context';
import {VStack} from '../VStack/VStack';
import {DateTimeInput, type DateTimeInputProps} from './DateTimeInput';
import {DATE_TIME_INPUT_CONTRACT} from './DateTimeInput.contract';

function controlled(fallbackLabel: string, initial: string) {
  return (
    props: Partial<DateTimeInputProps>,
    state: ExampleState<DateTimeInputProps>,
  ) => {
    const [value, setValue] = state.useValue('value', props.value ?? initial);
    return (
      <DateTimeInput
        {...props}
        label={props.label ?? fallbackLabel}
        value={value ?? ''}
        onChange={setValue}
      />
    );
  };
}

/** The narrow columns of the Storybook's edge cases. */
const styles = StyleSheet.create({column: {width: 180}});

export const examples = defineExamples<DateTimeInputProps>({
  name: 'DateTimeInput',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'The default draws the Astryx segments (library default `adaptive-bottom-sheet`; core’s is `adaptive-native`); the OS picker shows only where a theme (`native.presentation`, iOS Default) or the provider’s `nativePresentation` opts in, or `presentation` asks. It comes from the platform package: on iOS one UIDatePicker in date-and-time mode in a native sheet, opened from the Astryx field (the inline calendar with its time row), on Android Material’s date then time dialogs from the field. Without it, with hasSeconds, or a timeIncrement the picker cannot step by (Android: anything but 1), the Astryx segments draw: on touch the date is one press target that opens the Astryx bottom-sheet calendar from a tap anywhere on it, with no virtual keyboard (with a mouse or trackpad the date is typed and its calendar is a popover), and the time is typed (core’s touch sheet has time wheels).',
    },
    {
      kind: 'missing',
      text: 'timeOptionInterval (the fine-pointer preset-time list), dateConstraints and changeAction are web-only.',
    },
    {
      kind: 'platform',
      text: 'onChange fires only when both the date and the time are set; a lone part waits inside the field (and clearing either part reports `’’`). Core reports undefined on clear.',
    },
    {
      kind: 'missing',
      text: 'weekStartsOn takes the numbers 0–6 only. The closed date shows core’s `date` format (DateTimeInput has no format prop).',
    },
    {
      kind: 'missing',
      text: 'A status border and icon are drawn on both segments; the message sits below the row instead of sliding under it.',
    },
    {
      kind: 'missing',
      text: 'disabledMessage shows on a long press of a segment and is the accessibility hint; core shows it on hover/keyboard focus. Tapping the label does not focus a segment.',
    },
    {
      kind: 'missing',
      text: 'The time segment’s default name is the field’s label followed by “time”, and the typed date’s calendar button’s is “Choose date,” followed by the label, in English until the strings catalog has the words.',
    },
  ],
  nativeAdditions: ['native OS picker'],
  platforms: ['ios', 'android'],
  grid: ['size'],
  examples: [
    {
      id: 'default',
      title: 'Event start',
      props: {
        ...seed<DateTimeInputProps>('DateTimeInput', DATE_TIME_INPUT_CONTRACT),
        label: 'Event start',
        value: '2026-03-21T14:30',
      },
      render: controlled('Event start', '2026-03-21T14:30'),
    },
    {
      id: 'presentation',
      title: 'Presentation',
      description:
        'Astryx draws by default; adaptive-native asks for one OS date-and-time picker.',
      props: {},
      source: [
        '<VStack',
        '  gap={3}',
        '>',
        '  <DateTimeInput',
        '    label="Default (Astryx)"',
        '    value="2026-03-21T08:00"',
        '    onChange={setValue}',
        '  />',
        '  <DateTimeInput',
        '    presentation="adaptive-native"',
        '    label="OS picker"',
        '    value="2026-03-21T08:00"',
        '    onChange={setValue}',
        '  />',
        '  <DateTimeInput',
        '    presentation="adaptive-native"',
        '    pickerStyle="inline"',
        '    label="Inline calendar in a sheet"',
        '    value="2026-03-21T08:00"',
        '    onChange={setValue}',
        '  />',
        '</VStack>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', '2026-03-21T08:00');
        return (
          <StageFill>
            <VStack gap={3}>
              <DateTimeInput
                {...props}
                label="Default (Astryx)"
                value={value ?? ''}
                onChange={setValue}
              />
              <DateTimeInput
                {...props}
                presentation="adaptive-native"
                label="OS picker"
                value={value ?? ''}
                onChange={setValue}
              />
              <DateTimeInput
                {...props}
                presentation="adaptive-native"
                pickerStyle="inline"
                label="Inline calendar in a sheet"
                value={value ?? ''}
                onChange={setValue}
              />
            </VStack>
          </StageFill>
        );
      },
    },
    {
      id: 'deadline-window',
      title: 'Deadline inside a window',
      description:
        'min and max bound the date, and the time on their own days; times step by 15 minutes.',
      props: {
        label: 'Deadline',
        value: '2026-03-20T17:00',
        min: '2026-03-16T09:00',
        max: '2026-03-27T18:00',
        timeIncrement: 15,
        hourFormat: '24h',
        description: 'Submissions close at this time',
        labelTooltip: 'In the venue’s time zone',
        status: {type: 'warning', message: 'Late in the day'},
      },
      render: controlled('Deadline', '2026-03-20T17:00'),
    },
    {
      id: 'custom-time-label',
      title: 'Custom time label and placeholders',
      props: {
        label: 'Pickup',
        value: '',
        timeLabel: 'Pickup hour',
        placeholder: 'Day',
        timePlaceholder: 'Hour',
        numberOfMonths: 2,
        weekStartsOn: 1,
        presentation: 'bottom-sheet',
      },
      render: controlled('Pickup', ''),
    },
  ],
  stories: [
    {id: 'empty', label: 'Empty', props: {value: ''}},
    {id: 'required', label: 'Required', props: {isRequired: true}},
    {id: 'optional', label: 'Optional', props: {isOptional: true}},
    {id: 'label-hidden', label: 'Hidden label', props: {isLabelHidden: true}},
    {
      id: 'disabled',
      label: 'Disabled',
      props: {isDisabled: true, disabledMessage: 'Published events are locked'},
    },
    {id: 'loading', label: 'Loading', props: {isLoading: true}},
    {id: 'clear', label: 'Clear button', props: {hasClear: true}},
    {
      id: 'seconds',
      label: 'With seconds',
      props: {hasSeconds: true, value: '2026-03-21T14:30:15'},
    },
    {
      id: 'error',
      label: 'Error',
      props: {status: {type: 'error', message: 'Starts in the past'}},
    },
    {
      id: 'description',
      label: 'With a description',
      props: {description: 'Guests see it in their own time zone'},
    },
    {
      id: 'label-tooltip',
      label: 'Label tooltip',
      props: {labelTooltip: 'In the venue’s time zone'},
    },
    {
      id: 'placeholders',
      label: 'Empty with placeholders',
      props: {value: '', placeholder: 'Day', timePlaceholder: 'Time'},
    },
    {
      id: 'warning',
      label: 'Warning',
      props: {
        status: {type: 'warning', message: 'Overlaps with another event'},
      },
    },
    {
      id: 'success',
      label: 'Success',
      props: {status: {type: 'success', message: 'The room is free'}},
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
        status: {type: 'error', message: 'Starts in the past'},
      },
    },
    {
      id: 'disabled-empty',
      label: 'Disabled and empty',
      props: {isDisabled: true, value: ''},
    },
    {
      id: 'date-only',
      label: 'Date set, time missing',
      props: {value: '2026-03-21'},
    },
    {
      id: 'hour-24',
      label: '24-hour clock',
      props: {hourFormat: '24h', value: '2026-03-21T23:45'},
    },
    {
      id: 'midnight-12h',
      label: 'Midnight, 12-hour clock',
      props: {hourFormat: '12h', value: '2026-03-21T00:00'},
    },
    {
      id: 'seconds-24h-clear',
      label: 'Seconds, 24-hour clock and clear button',
      props: {
        hasSeconds: true,
        hourFormat: '24h',
        hasClear: true,
        value: '2026-03-21T23:59:59',
      },
    },
    {
      id: 'increment-30',
      label: 'Times step by 30 minutes',
      props: {timeIncrement: 30},
    },
    {
      id: 'outside-bounds',
      label: 'Value outside min and max',
      props: {
        value: '2026-01-05T08:00',
        min: '2026-03-16T09:00',
        max: '2026-03-27T18:00',
      },
    },
    {
      id: 'far-dates',
      label: 'Far future date',
      props: {value: '2099-12-31T23:59'},
    },
    {
      id: 'small-everything',
      label: 'Small, clear button and error',
      props: {
        size: 'sm',
        hasClear: true,
        status: {type: 'error', message: 'Starts in the past'},
      },
    },
    {
      id: 'large-everything',
      label: 'Large, required, description and tooltip',
      props: {
        size: 'lg',
        isRequired: true,
        description: 'Guests see it in their own time zone',
        labelTooltip: 'In the venue’s time zone',
      },
    },
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        label:
          'Start of the all-hands meeting in the main auditorium, including the livestream for remote offices',
      },
    },
    {
      id: 'long-time-label',
      label: 'Long time label',
      props: {
        timeLabel:
          'Time the doors open for registration and badge pickup in the lobby',
      },
    },
    {
      id: 'long-description',
      label: 'Long description',
      props: {
        description:
          'Guests see the start in their own time zone; reminders go out a day before and again an hour before the doors open.',
      },
    },
    {
      id: 'long-error',
      label: 'Long error message',
      props: {
        status: {
          type: 'error',
          message:
            'This start time is before the venue opens at 9 AM and overlaps the setup window that facilities reserved for the stage.',
        },
      },
    },
    {
      id: 'unbroken-label',
      label: 'Unbroken label',
      props: {label: 'all_hands_auditorium_livestream_start_datetime_pacific'},
    },
    {
      id: 'chinese',
      label: 'Chinese label',
      props: {
        label: '活动开始',
        timeLabel: '开始时间',
        description: '按场馆时区',
        placeholder: '日期',
        timePlaceholder: '时间',
      },
    },
    {
      id: 'arabic',
      label: 'Arabic label',
      props: {
        label: 'بداية الحدث',
        timeLabel: 'وقت البدء',
        description: 'بتوقيت المكان',
      },
    },
    {
      id: 'mixed-scripts',
      label: 'Mixed scripts',
      props: {
        label: 'Start 开始 البداية',
        status: {type: 'error', message: 'Starts in the past 已过期 في الماضي'},
      },
    },
    {
      id: 'bottom-sheet',
      label: 'Astryx segments',
      props: {presentation: 'bottom-sheet'},
    },
    {
      id: 'two-months-monday',
      label: 'Two months, Monday first',
      props: {numberOfMonths: 2, weekStartsOn: 1, presentation: 'bottom-sheet'},
    },
    {
      id: 'japanese-calendar',
      label: 'Japanese calendar system',
      props: {calendar: 'japanese'},
    },
    {
      id: 'narrow',
      label: 'Very narrow (180 wide)',
      props: {hasClear: true},
      render: (props, state) => (
        <View style={styles.column}>
          {controlled('Event start', '2026-03-21T14:30')(props, state)}
        </View>
      ),
    },
    {
      id: 'native-opt-in',
      label: 'OS picker under a native opt-in',
      render: (props, state) => (
        <AstryxCapabilitiesProvider
          nativePresentation={{DateTimeInput: 'adaptive-native'}}>
          {controlled('Event start', '2026-03-21T14:30')(props, state)}
        </AstryxCapabilitiesProvider>
      ),
    },
  ],
});
