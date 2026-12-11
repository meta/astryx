// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {NumberInput, type NumberInputProps} from './NumberInput';
import {NUMBER_INPUT_CONTRACT} from './NumberInput.contract';

export const examples = defineExamples<NumberInputProps>({
  name: 'NumberInput',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: 'The field takes role adjustable (value, increment/decrement actions) on top of the platform text field; whether VoiceOver and TalkBack still offer text editing on it is not measured.',
    },
    {
      kind: 'platform',
      text: 'disabledMessage shows on a long press of the field and is the accessibility hint; core shows it on hover/keyboard focus.',
    },
    {
      kind: 'missing',
      text: 'Tapping the label does not focus the field (React Native has no label-for relation); a tap anywhere on the box does.',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['size'],
  examples: [
    {
      id: 'default',
      title: 'Quantity',
      props: {
        ...seed<NumberInputProps>('NumberInput', NUMBER_INPUT_CONTRACT),
        label: 'Quantity',
        value: 1,
        min: 1,
        max: 99,
        isIntegerOnly: true,
      },
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', props.value ?? 1);
        return (
          <NumberInput
            {...props}
            label={props.label ?? 'Quantity'}
            value={value ?? 1}
            onChange={setValue}
          />
        );
      },
    },
    {
      id: 'units-and-step',
      title: 'Units and decimal steps',
      description:
        'Units sit at the end; screen readers adjust by `step` with swipe up/down (increment/decrement).',
      props: {
        label: 'Storage',
        value: 2.5,
        min: 0,
        max: 100,
        step: 0.5,
        units: 'GB',
      },
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', props.value ?? 2.5);
        return (
          <NumberInput
            {...props}
            label={props.label ?? 'Storage'}
            value={value ?? 2.5}
            onChange={setValue}
          />
        );
      },
    },
  ],
  stories: [
    {
      id: 'steppers',
      label: 'With − and + steppers, 96 dp wide',
      props: {hasNumberSteppers: true, width: 120},
    },
    {
      id: 'empty-value',
      label: 'No value yet (null)',
      props: {value: null, placeholder: 'Any', min: 0},
    },
    {
      id: 'description',
      label: 'With a description',
      props: {description: 'Up to 99 per order'},
    },
    {id: 'required', label: 'Required', props: {isRequired: true}},
    {id: 'optional', label: 'Optional', props: {isOptional: true}},
    {id: 'label-hidden', label: 'Label hidden', props: {isLabelHidden: true}},
    {
      id: 'label-icon-and-tooltip',
      label: 'Label icon and tooltip',
      props: {labelIcon: 'info', labelTooltip: 'Bulk pricing starts at 10'},
    },
    {
      id: 'disabled',
      label: 'Disabled',
      props: {isDisabled: true, disabledMessage: 'Fixed for this plan'},
    },
    {id: 'read-only', label: 'Read-only', props: {isReadOnly: true}},
    {
      id: 'error',
      label: 'Error',
      props: {status: {type: 'error', message: 'Only 3 left in stock'}},
    },
    {
      id: 'warning-detached',
      label: 'Warning, detached message',
      props: {
        status: {type: 'warning', message: 'Large orders ship later'},
        statusVariant: 'detached',
      },
    },
    {
      id: 'success-tooltip',
      label: 'Success, message in a tooltip',
      props: {
        status: {type: 'success', message: 'In stock'},
        statusVariant: 'tooltip',
      },
    },
    {id: 'start-icon', label: 'Start icon', props: {startIcon: 'search'}},
    {id: 'auto-focus', label: 'Auto focus', props: {hasAutoFocus: true}},
    {id: 'zero', label: 'Zero', props: {value: 0, min: 0}},
    {
      id: 'negative',
      label: 'Negative value',
      props: {value: -273, min: -500, max: 500},
    },
    {id: 'at-minimum', label: 'At the minimum', props: {value: 1}},
    {id: 'at-maximum', label: 'At the maximum', props: {value: 99}},
    {id: 'out-of-range', label: 'Value above the maximum', props: {value: 150}},
    {
      id: 'min-equals-max',
      label: 'Minimum equals maximum',
      props: {value: 5, min: 5, max: 5},
    },
    {
      id: 'huge-value',
      label: 'Twelve-digit value',
      props: {value: 987_654_321_012, min: 0, max: 999_999_999_999},
    },
    {
      id: 'many-decimals',
      label: 'Many decimal places',
      example: 'units-and-step',
      props: {value: 3.14159265, step: 0.00000001},
    },
    {
      id: 'long-units',
      label: 'Long units',
      example: 'units-and-step',
      props: {units: 'kilograms per square metre'},
    },
    {
      id: 'chinese-units',
      label: 'Chinese units',
      example: 'units-and-step',
      props: {label: '重量', units: '公斤'},
    },
    {
      id: 'arabic-label',
      label: 'Arabic label',
      props: {label: 'مرحبا بالعالم'},
    },
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        label:
          'Number of seats to reserve for the regional planning offsite in the main hall',
      },
    },
    {
      id: 'long-description',
      label: 'Long description',
      props: {
        description:
          'Up to 99 per order; orders above 10 get bulk pricing, and orders above 50 ship in two boxes on separate days',
      },
    },
    {
      id: 'long-error',
      label: 'Long error message',
      props: {
        status: {
          type: 'error',
          message:
            'Only 3 left in stock at the nearest warehouse; the rest ship from the central depot in about two weeks',
        },
      },
    },
    {
      id: 'error-disabled',
      label: 'Error, disabled',
      props: {
        isDisabled: true,
        status: {type: 'error', message: 'Only 3 left in stock'},
      },
    },
    {
      id: 'read-only-units',
      label: 'Read-only, with units',
      example: 'units-and-step',
      props: {isReadOnly: true},
    },
    {
      id: 'required-description-error',
      label: 'Required, description and error',
      props: {
        isRequired: true,
        description: 'Up to 99 per order',
        status: {type: 'error', message: 'Enter a quantity'},
      },
    },
    {
      id: 'icons-units-tooltip',
      label: 'Start icon, label icon and units',
      example: 'units-and-step',
      props: {
        startIcon: 'search',
        labelIcon: 'info',
        labelTooltip: 'Includes backups',
      },
    },
    {
      id: 'label-hidden-units',
      label: 'Label hidden, with units',
      example: 'units-and-step',
      props: {isLabelHidden: true},
    },
  ],
});
