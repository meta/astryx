// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import type {ExampleState} from '../examples/types';
import {AstryxCapabilitiesProvider} from '../platform/capabilities/context';
import {VStack} from '../VStack/VStack';
import {TimeInput, type TimeInputProps} from './TimeInput';
import {TIME_INPUT_CONTRACT} from './TimeInput.contract';

function controlled(fallbackLabel: string, initial: string) {
  return (
    props: Partial<TimeInputProps>,
    state: ExampleState<TimeInputProps>,
  ) => {
    const [value, setValue] = state.useValue('value', props.value ?? initial);
    return (
      <TimeInput
        {...props}
        label={props.label ?? fallbackLabel}
        value={value ?? ''}
        onChange={setValue}
      />
    );
  };
}

export const examples = defineExamples<TimeInputProps>({
  name: 'TimeInput',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'The default draws the Astryx field (library default `adaptive-bottom-sheet`; core’s is `adaptive-native`); the OS time picker shows only where a theme (`native.presentation`, iOS Default) or the provider’s `nativePresentation` opts in, or `presentation` asks. It comes from the platform package (iOS UIDatePicker, Android’s Material time picker); without it, and with hasSeconds, an increment the picker cannot step by (iOS: a divisor of 60 up to 30; Android: 1) or, on Android, a min/max (Material’s time picker takes no bounds), the typed field draws. Core’s touch time wheels are not built: every Astryx surface (`bottom-sheet`, `popover`, `adaptive-bottom-sheet`, `text-input`) is the typed field.',
    },
    {
      kind: 'platform',
      text: 'iOS native: the Astryx field opens a real UIDatePicker in a native sheet with Cancel and Done: the wheels by default, a time list with `pickerStyle="inline"`; the field never shows the system’s compact time pill. Android: MaterialTimePicker takes no bounds, so a TimeInput with min/max keeps the typed field (as for an increment).',
    },
    {
      kind: 'missing',
      text: 'changeAction is web-only (a promise-returning action is not a portable callback); clearing reports `’’` (core: undefined).',
    },
    {
      kind: 'missing',
      text: 'No format hint replaces the placeholder while the field is focused and empty (core shows one).',
    },
    {
      kind: 'missing',
      text: 'An entry outside min/max reverts on blur instead of showing a message.',
    },
    {
      kind: 'missing',
      text: 'disabledMessage shows on a long press of the field and is the accessibility hint; core shows it on hover/keyboard focus.',
    },
    {
      kind: 'missing',
      text: 'Tapping the label does not focus the field (React Native has no label-for relation); a tap anywhere on the box does.',
    },
    {
      kind: 'platform',
      text: 'The hour cycle and day-period words come from Intl; where the engine resolves no hour cycle it is read from how the locale writes 13:00, and AM/PM are English where formatToParts is missing.',
    },
  ],
  nativeAdditions: ['native OS picker'],
  platforms: ['ios', 'android'],
  grid: ['size'],
  examples: [
    {
      id: 'default',
      title: 'Start time',
      props: {
        ...seed<TimeInputProps>('TimeInput', TIME_INPUT_CONTRACT),
        label: 'Start time',
        value: '14:30',
      },
      render: controlled('Start time', '14:30'),
    },
    {
      id: 'presentation',
      title: 'Presentation',
      description:
        'Astryx draws by default; adaptive-native asks for the OS picker, pickerStyle for what its iOS sheet shows.',
      props: {},
      source: [
        '<VStack',
        '  gap={3}',
        '>',
        '  <TimeInput',
        '    label="Default (Astryx)"',
        '    value="08:00"',
        '    onChange={setValue}',
        '  />',
        '  <TimeInput',
        '    presentation="adaptive-native"',
        '    label="OS picker"',
        '    value="08:00"',
        '    onChange={setValue}',
        '  />',
        '  <TimeInput',
        '    presentation="adaptive-native"',
        '    pickerStyle="wheels"',
        '    label="Wheels"',
        '    value="08:00"',
        '    onChange={setValue}',
        '  />',
        '  <TimeInput',
        '    presentation="text-input"',
        '    label="Typed field"',
        '    value="08:00"',
        '    onChange={setValue}',
        '  />',
        '</VStack>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', '08:00');
        return (
          <VStack gap={3}>
            <TimeInput
              {...props}
              label="Default (Astryx)"
              value={value ?? ''}
              onChange={setValue}
            />
            <TimeInput
              {...props}
              presentation="adaptive-native"
              label="OS picker"
              value={value ?? ''}
              onChange={setValue}
            />
            <TimeInput
              {...props}
              presentation="adaptive-native"
              pickerStyle="wheels"
              label="Wheels"
              value={value ?? ''}
              onChange={setValue}
            />
            <TimeInput
              {...props}
              presentation="text-input"
              label="Typed field"
              value={value ?? ''}
              onChange={setValue}
            />
          </VStack>
        );
      },
    },
    {
      id: 'hour-formats',
      title: '12-hour and 24-hour',
      description:
        'Unset, the hour cycle follows the InternationalizationProvider locale.',
      props: {},
      source: [
        '<VStack',
        '  gap={3}',
        '>',
        '  <TimeInput',
        '    label="12h"',
        '    hourFormat="12h"',
        '    value="09:05"',
        '    onChange={setValue}',
        '  />',
        '  <TimeInput',
        '    label="24h"',
        '    hourFormat="24h"',
        '    value="09:05"',
        '    onChange={setValue}',
        '  />',
        '</VStack>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', '09:05');
        return (
          <VStack gap={3}>
            <TimeInput
              {...props}
              label="12h"
              hourFormat="12h"
              value={value ?? ''}
              onChange={setValue}
            />
            <TimeInput
              {...props}
              label="24h"
              hourFormat="24h"
              value={value ?? ''}
              onChange={setValue}
            />
          </VStack>
        );
      },
    },
    {
      id: 'office-hours',
      title: 'Office hours, 15-minute steps',
      description:
        'Screen readers adjust by 15 minutes (swipe up/down); min and max bound typing and stepping.',
      props: {
        label: 'Meeting',
        value: '10:00',
        min: '09:00',
        max: '17:00',
        increment: 15,
        hasClear: true,
        description: 'Office hours only',
        labelTooltip: 'Meetings start on the quarter hour',
        status: {type: 'success', message: 'Room is free'},
        statusVariant: 'tooltip',
      },
      render: controlled('Meeting', '10:00'),
    },
    {
      id: 'sizes',
      title: 'Sizes',
      description: 'The typed field (presentation="text-input") at each size.',
      props: {presentation: 'text-input'},
      source: [
        '<VStack',
        '  gap={3}',
        '>',
        '  <TimeInput',
        '    presentation="text-input"',
        '    size="sm"',
        '    label="Small"',
        '    value="08:00"',
        '    onChange={setValue}',
        '  />',
        '  <TimeInput',
        '    presentation="text-input"',
        '    size="md"',
        '    label="Medium"',
        '    value="08:00"',
        '    onChange={setValue}',
        '  />',
        '  <TimeInput',
        '    presentation="text-input"',
        '    size="lg"',
        '    label="Large"',
        '    value="08:00"',
        '    onChange={setValue}',
        '  />',
        '</VStack>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', '08:00');
        return (
          <VStack gap={3}>
            <TimeInput
              {...props}
              size="sm"
              label="Small"
              value={value ?? ''}
              onChange={setValue}
            />
            <TimeInput
              {...props}
              size="md"
              label="Medium"
              value={value ?? ''}
              onChange={setValue}
            />
            <TimeInput
              {...props}
              size="lg"
              label="Large"
              value={value ?? ''}
              onChange={setValue}
            />
          </VStack>
        );
      },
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
      props: {isDisabled: true, disabledMessage: 'Set by the organizer'},
    },
    {id: 'loading', label: 'Loading', props: {isLoading: true}},
    {id: 'clear', label: 'Clear button', props: {hasClear: true}},
    {
      id: 'seconds',
      label: 'With seconds',
      props: {hasSeconds: true, value: '14:30:15'},
    },
    {
      id: 'bounded',
      label: 'Between 9:00 and 17:00',
      props: {
        min: '09:00',
        max: '17:00',
        description: 'Office hours, 9:00 to 17:00',
      },
    },
    {
      id: 'error',
      label: 'Error message',
      props: {status: {type: 'error', message: 'Outside office hours'}},
    },
    {
      id: 'typed-field',
      label: 'Typed field',
      props: {presentation: 'text-input'},
    },
    {
      id: 'typed-empty',
      label: 'Typed field, empty with a placeholder',
      props: {
        presentation: 'text-input',
        value: '',
        placeholder: 'Pick a start time',
      },
    },
    {
      id: 'typed-seconds-12h',
      label: 'Typed field, 12-hour with seconds',
      props: {
        presentation: 'text-input',
        hourFormat: '12h',
        hasSeconds: true,
        value: '23:59:59',
      },
    },
    {
      id: 'typed-error',
      label: 'Typed field, error message',
      props: {
        presentation: 'text-input',
        status: {type: 'error', message: 'Outside office hours'},
      },
    },
    {
      id: 'typed-disabled',
      label: 'Typed field, disabled',
      props: {presentation: 'text-input', isDisabled: true},
    },
    {
      id: 'typed-clear-loading',
      label: 'Typed field, clear button and loading',
      props: {presentation: 'text-input', hasClear: true, isLoading: true},
    },
    {
      id: 'midnight-12h',
      label: 'Midnight, 12-hour',
      props: {value: '00:00', hourFormat: '12h'},
    },
    {
      id: 'end-of-day-12h',
      label: 'One minute to midnight, 12-hour',
      props: {value: '23:59', hourFormat: '12h'},
    },
    {
      id: 'outside-bounds',
      label: 'Value outside the bounds',
      props: {
        min: '09:00',
        max: '17:00',
        value: '18:30',
        presentation: 'text-input',
      },
    },
    {
      id: 'increment-30',
      label: '30-minute steps',
      props: {increment: 30, value: '14:30'},
    },
    {
      id: 'warning-detached',
      label: 'Warning, detached message',
      props: {
        status: {type: 'warning', message: 'Overlaps with lunch'},
        statusVariant: 'detached',
      },
    },
    {
      id: 'success',
      label: 'Success message',
      props: {status: {type: 'success', message: 'Room is free'}},
    },
    {
      id: 'error-disabled',
      label: 'Error and disabled',
      props: {
        isDisabled: true,
        status: {type: 'error', message: 'Outside office hours'},
      },
    },
    {
      id: 'label-tooltip',
      label: 'Label tooltip',
      props: {labelTooltip: 'Times are in your local time zone'},
    },
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        label:
          'Start time for the weekly design review with the platform and research teams',
      },
    },
    {
      id: 'long-description',
      label: 'Long description',
      props: {
        description:
          'Pick a time inside office hours; attendees in other time zones see it converted to their own local time.',
      },
    },
    {
      id: 'long-error',
      label: 'Long error message',
      props: {
        status: {
          type: 'error',
          message:
            'This time is outside office hours for at least one attendee; choose a time between 9:00 and 17:00',
        },
      },
    },
    {
      id: 'arabic',
      label: 'Arabic label',
      props: {label: 'وقت البدء', description: 'ساعات العمل فقط'},
    },
    {
      id: 'chinese',
      label: 'Chinese label',
      props: {label: '开始时间 · 李小龍'},
    },
    {
      id: 'inline-picker',
      label: 'Inline picker style',
      props: {presentation: 'adaptive-native', pickerStyle: 'inline'},
    },
    {
      id: 'native-opt-in',
      label: 'OS picker under a native opt-in',
      render: (props, state) => (
        <AstryxCapabilitiesProvider
          nativePresentation={{TimeInput: 'adaptive-native'}}>
          {controlled('Start time', '14:30')(props, state)}
        </AstryxCapabilitiesProvider>
      ),
    },
    {
      id: 'bottom-sheet',
      label: 'Bottom sheet presentation',
      props: {presentation: 'bottom-sheet'},
    },
    {
      id: 'everything',
      label:
        'Description, required, tooltip, clear, seconds and error together',
      props: {
        description: 'Office hours only',
        isRequired: true,
        labelTooltip: 'Times are in your local time zone',
        hasClear: true,
        hasSeconds: true,
        value: '18:30:00',
        status: {type: 'error', message: 'Outside office hours'},
      },
    },
  ],
});
