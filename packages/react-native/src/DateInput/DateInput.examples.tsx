// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {StyleSheet, View} from 'react-native';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Calendar} from '../Calendar/Calendar';
import {StageFill} from '../examples/internal/StageFill';
import type {ExampleState} from '../examples/types';
import {InputGroup} from '../InputGroup/InputGroup';
import {InputGroupText} from '../InputGroup/InputGroupText';
import {AstryxCapabilitiesProvider} from '../platform/capabilities/context';
import {VStack} from '../VStack/VStack';
import {DateInput, type DateInputProps} from './DateInput';
import {DATE_INPUT_CONTRACT} from './DateInput.contract';

function controlled(fallbackLabel: string, initial: string) {
  return (
    props: Partial<DateInputProps>,
    state: ExampleState<DateInputProps>,
  ) => {
    const [value, setValue] = state.useValue('value', props.value ?? initial);
    return (
      <DateInput
        {...props}
        label={props.label ?? fallbackLabel}
        value={value ?? ''}
        onChange={setValue}
      />
    );
  };
}

/** The narrow columns of the Storybook's edge cases. */
const styles = StyleSheet.create({column: {width: 140}});

export const examples = defineExamples<DateInputProps>({
  name: 'DateInput',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: 'The default draws the Astryx field and calendar (library default `adaptive-bottom-sheet`; core’s is `adaptive-native`). The OS picker shows only where a theme (`native.presentation`, iOS Default) or the provider’s `nativePresentation` opts in, or `presentation` asks; it comes from the native controls, which every app links with the platform (iOS UIDatePicker in a native sheet, Android’s Material date picker, each opened from the Astryx field), and without the native platform (Jest, the web, an app without the native code) `native` and `adaptive-native` open the Astryx bottom-sheet calendar, the popover on a fine pointer.',
    },
    {
      kind: 'platform',
      text: 'iOS native: the Astryx field (it shows `format`) opens a real UIDatePicker in a native sheet with Cancel and Done: the inline calendar by default, the wheels with `pickerStyle="wheels"` (a library prop); the calendar draws the system’s own styles and the field never shows the system’s compact pill. Android native: Material 3 colours, not the Astryx accent.',
    },
    {
      kind: 'missing',
      text: '`calendar` (core main) decides the presentation only: a non-Gregorian calendar never uses the native picker, but the Astryx calendar still draws Gregorian months. Inside an InputGroup the field is always the Astryx field.',
    },
    {
      kind: 'missing',
      text: 'dateConstraints and changeAction are web-only (a predicate and a promise-returning action are not portable callbacks); format keeps its named values (the formatter function arm is not offered).',
    },
    {
      kind: 'missing',
      text: 'Clearing reports `’’` (core: undefined); weekStartsOn takes the numbers 0–6 only.',
    },
    {
      kind: 'missing',
      text: 'On touch the Astryx field is one press target (the calendar glyph and the date, role button) that opens the calendar from a tap anywhere on it, with no virtual keyboard; a date is typed once a mouse or trackpad is used on the field (core’s field takes typed text where it opens the popover, on every pointer, and none where it opens the bottom sheet). Typed dates read the locale’s numeric order, month names in the locale or English, and ISO; other spellings revert on blur. An entry outside min/max reverts instead of showing a message.',
    },
    {
      kind: 'platform',
      text: 'disabledMessage shows on a long press of the field and is the accessibility hint; core shows it on hover/keyboard focus.',
    },
    {
      kind: 'missing',
      text: 'Tapping the label does not open or focus the field (React Native has no label-for relation); a tap anywhere on the box does.',
    },
    {
      kind: 'missing',
      text: 'The typed field’s calendar button is named “Choose date,” followed by the field’s label, in English until the strings catalog has the words; the month actions use Intl.RelativeTimeFormat and are English where the engine lacks it.',
    },
  ],
  nativeAdditions: ['native OS picker'],
  platforms: ['ios', 'android'],
  grid: ['size'],
  examples: [
    {
      id: 'default',
      title: 'Due date',
      props: {
        ...seed<DateInputProps>('DateInput', DATE_INPUT_CONTRACT),
        label: 'Due date',
        value: '2026-03-21',
      },
      render: controlled('Due date', '2026-03-21'),
    },
    {
      id: 'presentation',
      title: 'Presentation',
      description:
        'Astryx draws by default; adaptive-native asks for the OS picker, pickerStyle picks the iOS one.',
      props: {},
      source: [
        '<VStack',
        '  gap={3}',
        '>',
        '  <DateInput',
        '    label="Default (Astryx)"',
        '    value="2026-03-21"',
        '    onChange={setValue}',
        '  />',
        '  <DateInput',
        '    presentation="adaptive-native"',
        '    label="OS picker"',
        '    value="2026-03-21"',
        '    onChange={setValue}',
        '  />',
        '  <DateInput',
        '    presentation="adaptive-native"',
        '    pickerStyle="inline"',
        '    label="Inline calendar in a sheet"',
        '    value="2026-03-21"',
        '    onChange={setValue}',
        '  />',
        '  <DateInput',
        '    presentation="adaptive-native"',
        '    pickerStyle="wheels"',
        '    label="Wheels in a sheet"',
        '    value="2026-03-21"',
        '    onChange={setValue}',
        '  />',
        '  <DateInput',
        '    presentation="popover"',
        '    label="Astryx popover"',
        '    value="2026-03-21"',
        '    onChange={setValue}',
        '  />',
        '</VStack>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', '2026-03-21');
        return (
          <StageFill>
            <VStack gap={3}>
              <DateInput
                {...props}
                label="Default (Astryx)"
                value={value ?? ''}
                onChange={setValue}
              />
              <DateInput
                {...props}
                presentation="adaptive-native"
                label="OS picker"
                value={value ?? ''}
                onChange={setValue}
              />
              <DateInput
                {...props}
                presentation="adaptive-native"
                pickerStyle="inline"
                label="Inline calendar in a sheet"
                value={value ?? ''}
                onChange={setValue}
              />
              <DateInput
                {...props}
                presentation="adaptive-native"
                pickerStyle="wheels"
                label="Wheels in a sheet"
                value={value ?? ''}
                onChange={setValue}
              />
              <DateInput
                {...props}
                presentation="popover"
                label="Astryx popover"
                value={value ?? ''}
                onChange={setValue}
              />
            </VStack>
          </StageFill>
        );
      },
    },
    {
      id: 'formats',
      title: 'Display formats',
      description:
        'The Astryx field shows the format, with the native presentation too.',
      props: {presentation: 'bottom-sheet'},
      source: [
        '<VStack',
        '  gap={3}',
        '>',
        '  <DateInput',
        '    presentation="bottom-sheet"',
        '    value="2026-03-21"',
        '    onChange={setValue}',
        '    label="date"',
        '    format="date"',
        '  />',
        '  <DateInput',
        '    presentation="bottom-sheet"',
        '    value="2026-03-21"',
        '    onChange={setValue}',
        '    label="date_long"',
        '    format="date_long"',
        '  />',
        '  <DateInput',
        '    presentation="bottom-sheet"',
        '    value="2026-03-21"',
        '    onChange={setValue}',
        '    label="date_weekday"',
        '    format="date_weekday"',
        '  />',
        '  <DateInput',
        '    presentation="bottom-sheet"',
        '    value="2026-03-21"',
        '    onChange={setValue}',
        '    label="system_date"',
        '    format="system_date"',
        '  />',
        '</VStack>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', '2026-03-21');
        const shared = {...props, value: value ?? '', onChange: setValue};
        return (
          <StageFill>
            <VStack gap={3}>
              <DateInput {...shared} label="date" format="date" />
              <DateInput {...shared} label="date_long" format="date_long" />
              <DateInput
                {...shared}
                label="date_weekday"
                format="date_weekday"
              />
              <DateInput {...shared} label="system_date" format="system_date" />
            </VStack>
          </StageFill>
        );
      },
    },
    {
      id: 'bounded',
      title: 'Bounded booking window',
      description:
        'min and max bound typing, stepping and the calendar; a typed date outside them reverts.',
      props: {
        label: 'Check-in',
        value: '2026-03-21',
        min: '2026-03-10',
        max: '2026-04-20',
        hasClear: true,
        description: 'Between March 10 and April 20',
        labelTooltip: 'Check-in opens at 3 PM',
        status: {type: 'warning', message: 'Weekend rates apply'},
        statusVariant: 'detached',
      },
      render: controlled('Check-in', '2026-03-21'),
    },
    {
      id: 'calendar-options',
      title: 'Two months, Monday first',
      description:
        'The calendar the field opens (the iOS system picker keeps the system’s week).',
      props: {
        label: 'Start date',
        value: '2026-03-30',
        numberOfMonths: 2,
        weekStartsOn: 1,
        presentation: 'bottom-sheet',
      },
      source: [
        '<VStack',
        '  gap={3}',
        '>',
        '  <DateInput',
        '    label="Start date"',
        '    value="2026-03-30"',
        '    numberOfMonths={2}',
        '    weekStartsOn={1}',
        '    presentation="bottom-sheet"',
        '    onChange={setValue}',
        '  />',
        '  <Calendar',
        '    value="2026-03-30"',
        '    onChange={setValue}',
        '    numberOfMonths={2}',
        '    weekStartsOn={1}',
        '  />',
        '</VStack>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue(
          'value',
          props.value ?? '2026-03-30',
        );
        return (
          <StageFill>
            <VStack gap={3}>
              <DateInput
                {...props}
                label={props.label ?? 'Start date'}
                value={value ?? ''}
                onChange={setValue}
              />
              <Calendar
                value={value ?? ''}
                onChange={setValue}
                numberOfMonths={props.numberOfMonths ?? 2}
                weekStartsOn={props.weekStartsOn ?? 1}
              />
            </VStack>
          </StageFill>
        );
      },
    },
    {
      id: 'input-group',
      title: 'In an InputGroup',
      description: 'A short static prefix joins the date field’s border.',
      props: {},
      source: [
        '<InputGroup',
        '  label="Deadline"',
        '>',
        '  <InputGroupText>Due</InputGroupText>',
        '  <DateInput',
        '    label="Date"',
        '    value="2026-03-21"',
        '    onChange={setValue}',
        '  />',
        '</InputGroup>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', '2026-03-21');
        return (
          <InputGroup label="Deadline">
            <InputGroupText>Due</InputGroupText>
            <DateInput
              {...props}
              label="Date"
              value={value ?? ''}
              onChange={setValue}
            />
          </InputGroup>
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
      props: {isDisabled: true, disabledMessage: 'Set by your manager'},
    },
    {id: 'loading', label: 'Loading', props: {isLoading: true}},
    {id: 'clear', label: 'Clear button', props: {hasClear: true}},
    {
      id: 'error',
      label: 'Error',
      props: {status: {type: 'error', message: 'Pick a weekday'}},
    },
    {
      id: 'description',
      label: 'With a description',
      props: {description: 'The task moves to overdue the next morning'},
    },
    {
      id: 'label-tooltip',
      label: 'Label tooltip',
      props: {labelTooltip: 'In your time zone'},
    },
    {
      id: 'placeholder',
      label: 'Empty with a placeholder',
      props: {value: '', placeholder: 'Pick a date'},
    },
    {
      id: 'warning-detached',
      label: 'Warning, detached message',
      props: {
        status: {type: 'warning', message: 'This is a public holiday'},
        statusVariant: 'detached',
      },
    },
    {
      id: 'success-tooltip',
      label: 'Success, tooltip message',
      props: {
        status: {type: 'success', message: 'Everyone is free that day'},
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
        status: {type: 'error', message: 'Pick a weekday'},
      },
    },
    {
      id: 'disabled-empty',
      label: 'Disabled and empty',
      props: {isDisabled: true, value: ''},
    },
    {
      id: 'loading-clear',
      label: 'Loading with a clear button',
      props: {isLoading: true, hasClear: true},
    },
    {
      id: 'empty-clear',
      label: 'Empty with a clear button',
      props: {value: '', hasClear: true},
    },
    {
      id: 'small-everything',
      label: 'Small, clear button and error',
      props: {
        size: 'sm',
        hasClear: true,
        status: {type: 'error', message: 'Pick a weekday'},
      },
    },
    {
      id: 'large-everything',
      label: 'Large, required, description and tooltip',
      props: {
        size: 'lg',
        isRequired: true,
        description: 'The task moves to overdue the next morning',
        labelTooltip: 'In your time zone',
      },
    },
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        label:
          'Date the signed contract must be returned to the procurement team before the renewal',
      },
    },
    {
      id: 'long-description',
      label: 'Long description',
      props: {
        description:
          'Pick the last working day before the quarter closes; the finance team needs two business days to process the payment after the contract arrives.',
      },
    },
    {
      id: 'long-error',
      label: 'Long error message',
      props: {
        status: {
          type: 'error',
          message:
            'This date falls inside the office closure between December 24 and January 2, so nobody will be able to sign for the delivery.',
        },
      },
    },
    {
      id: 'long-placeholder',
      label: 'Long placeholder',
      props: {
        value: '',
        placeholder:
          'Pick the day the signed contract is due back with procurement',
      },
    },
    {
      id: 'unbroken-label',
      label: 'Unbroken label',
      props: {
        label: 'contract_renewal_signature_return_deadline_procurement_team',
      },
    },
    {
      id: 'chinese',
      label: 'Chinese label',
      props: {
        label: '截止日期',
        description: '请选择工作日',
        placeholder: '选择日期',
      },
    },
    {
      id: 'arabic',
      label: 'Arabic label',
      props: {label: 'تاريخ الاستحقاق', description: 'اختر يوم عمل'},
    },
    {
      id: 'mixed-scripts',
      label: 'Mixed scripts',
      props: {
        label: 'Due 截止 الاستحقاق',
        status: {type: 'error', message: 'Pick a weekday 请选择工作日'},
      },
    },
    {
      id: 'long-format',
      label: 'Longest month and weekday format',
      props: {
        value: '2026-09-30',
        format: 'date_weekday',
        presentation: 'bottom-sheet',
      },
    },
    {
      id: 'far-past',
      label: 'Far past date',
      props: {
        value: '1900-01-01',
        format: 'date_long',
        presentation: 'bottom-sheet',
      },
    },
    {
      id: 'far-future',
      label: 'Far future date',
      props: {
        value: '2099-12-31',
        format: 'date_long',
        presentation: 'bottom-sheet',
      },
    },
    {
      id: 'outside-bounds',
      label: 'Value outside min and max',
      props: {value: '2026-01-15', min: '2026-03-10', max: '2026-04-20'},
    },
    {
      id: 'single-day-window',
      label: 'Min equals max',
      props: {value: '2026-03-21', min: '2026-03-21', max: '2026-03-21'},
    },
    {
      id: 'persian-calendar',
      label: 'Persian calendar system',
      props: {calendar: 'persian'},
    },
    {id: 'popover', label: 'Astryx popover', props: {presentation: 'popover'}},
    {
      id: 'wheels',
      label: 'iOS wheels picker',
      props: {presentation: 'adaptive-native', pickerStyle: 'wheels'},
    },
    {
      id: 'native-opt-in',
      label: 'OS picker under a native opt-in',
      render: (props, state) => (
        <AstryxCapabilitiesProvider
          nativePresentation={{DateInput: 'adaptive-native'}}>
          {controlled('Due date', '2026-03-21')(props, state)}
        </AstryxCapabilitiesProvider>
      ),
    },
    {
      id: 'narrow',
      label: 'Very narrow (140 wide)',
      props: {hasClear: true},
      render: (props, state) => (
        <View style={styles.column}>
          {controlled('Due date', '2026-03-21')(props, state)}
        </View>
      ),
    },
  ],
});
