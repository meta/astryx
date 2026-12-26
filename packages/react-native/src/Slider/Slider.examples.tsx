// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {
  Slider,
  type SliderProps,
  type SliderRangeProps,
  type SliderSingleProps,
} from './Slider';
import {SLIDER_CONTRACT} from './Slider.contract';

export const examples = defineExamples<SliderProps>({
  name: 'Slider',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: "A range is always drawn, also where the platform's slider was asked for: UISlider has one thumb.",
    },
    {
      kind: 'platform',
      text: "formatValue is web-only (a callback that returns words); valueText takes the current value's words instead (a pair for a range; shown and read in place of the number).",
    },
    {
      kind: 'missing',
      text: "A release does not coast before onChangeEnd (core tracks UISlider's coast); onChangeEnd fires at the release.",
    },
    {
      kind: 'missing',
      text: 'Vertical sliders draw no mark labels, and the length of a vertical slider is a fixed token multiple (core sizes it from the container).',
    },
    {
      kind: 'missing',
      text: 'disabledMessage shows on a long press of the track and is the accessibility hint; core shows it on hover/keyboard focus.',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['valueDisplay'],
  examples: [
    {
      id: 'default',
      title: 'Volume',
      props: {...seed<SliderProps>('Slider', SLIDER_CONTRACT)},
      render: (props, state) => {
        const [value, setValue] = state.useValue(
          'value',
          typeof props.value === 'number' ? props.value : 50,
        );
        return (
          <Slider
            {...(props as Partial<SliderSingleProps>)}
            label={props.label ?? 'Volume'}
            value={typeof value === 'number' ? value : 50}
            onChange={next => setValue(next)}
          />
        );
      },
    },
    {
      id: 'marks-and-steps',
      title: 'Steps with labelled marks',
      description:
        'Filled marks take the fill colour; a tap on a mark sets the value.',
      props: {
        label: 'Quality',
        value: 50,
        step: 25,
        valueDisplay: 'text',
        marks: [
          {value: 0, label: 'Low'},
          {value: 25},
          {value: 50, label: 'Medium'},
          {value: 75},
          {value: 100, label: 'High'},
        ],
      },
      render: (props, state) => {
        const [value, setValue] = state.useValue(
          'value',
          typeof props.value === 'number' ? props.value : 50,
        );
        return (
          <Slider
            {...(props as Partial<SliderSingleProps>)}
            label={props.label ?? 'Quality'}
            value={typeof value === 'number' ? value : 50}
            onChange={next => setValue(next)}
          />
        );
      },
    },
    {
      id: 'range',
      title: 'Range',
      description:
        'A pair of values makes two thumbs; minStepsBetweenThumbs keeps them apart.',
      props: {
        label: 'Price',
        value: [20, 60],
        minStepsBetweenThumbs: 5,
        valueDisplay: 'text',
      },
      render: (props, state) => {
        const [value, setValue] = state.useValue(
          'value',
          Array.isArray(props.value) ? props.value : [20, 60],
        );
        return (
          <Slider
            {...(props as Partial<SliderRangeProps>)}
            label={props.label ?? 'Price'}
            value={Array.isArray(value) ? value : [20, 60]}
            onChange={next => setValue(next)}
          />
        );
      },
    },
    {
      id: 'vertical',
      title: 'Vertical',
      props: {
        label: 'Brightness',
        value: 70,
        orientation: 'vertical',
        valueDisplay: 'text',
      },
      render: (props, state) => {
        const [value, setValue] = state.useValue(
          'value',
          typeof props.value === 'number' ? props.value : 70,
        );
        return (
          <Slider
            {...(props as Partial<SliderSingleProps>)}
            label={props.label ?? 'Brightness'}
            value={typeof value === 'number' ? value : 70}
            onChange={next => setValue(next)}
          />
        );
      },
    },
  ],
  stories: [
    {
      id: 'range-min-steps',
      label: 'Range, thumbs at their closest',
      example: 'range',
      props: {value: [40, 50], step: 5, minStepsBetweenThumbs: 2},
    },
    {
      id: 'range-shared-value',
      label: 'Range, both thumbs on one value',
      example: 'range',
      props: {value: [50, 50]},
    },
    {
      id: 'range-vertical-marks',
      label: 'Range, vertical with marks',
      example: 'range',
      props: {
        orientation: 'vertical',
        step: 25,
        value: [25, 75],
        marks: [
          {value: 0},
          {value: 25},
          {value: 50},
          {value: 75},
          {value: 100},
        ],
      },
    },
    {
      id: 'range-disabled',
      label: 'Range, disabled',
      example: 'range',
      props: {isDisabled: true},
    },
    {
      id: 'description',
      label: 'Description',
      props: {description: 'Applies to every device'},
    },
    {id: 'required', label: 'Required', props: {isRequired: true}},
    {id: 'optional', label: 'Optional', props: {isOptional: true}},
    {id: 'label-hidden', label: 'Hidden label', props: {isLabelHidden: true}},
    {
      id: 'label-tooltip',
      label: 'Label tooltip',
      props: {labelTooltip: 'Media volume only'},
    },
    {
      id: 'disabled',
      label: 'Disabled',
      props: {isDisabled: true, disabledMessage: 'Muted by Do Not Disturb'},
    },
    {
      id: 'error',
      label: 'Error',
      props: {status: {type: 'error', message: 'Too loud for night mode'}},
    },
    // Edge cases.
    {
      id: 'at-minimum',
      label: 'At the minimum',
      props: {value: 0, valueDisplay: 'text'},
    },
    {
      id: 'at-maximum',
      label: 'At the maximum',
      props: {value: 100, valueDisplay: 'text'},
    },
    {
      id: 'beyond-maximum',
      label: 'Value past the maximum',
      props: {value: 150, valueDisplay: 'text'},
    },
    {
      id: 'negative-range',
      label: 'Range below zero',
      props: {
        label: 'Temperature offset',
        min: -50,
        max: 50,
        value: -20,
        valueDisplay: 'text',
      },
    },
    {
      id: 'large-numbers',
      label: 'Very large numbers',
      props: {
        label: 'Monthly budget',
        min: 0,
        max: 10_000_000,
        step: 50_000,
        value: 7_350_000,
        valueDisplay: 'text',
      },
    },
    {
      id: 'fractional-step',
      label: 'Fractional step',
      props: {
        label: 'Playback speed',
        min: 0.5,
        max: 2,
        step: 0.05,
        value: 1.25,
        valueDisplay: 'text',
      },
    },
    {
      id: 'value-text',
      label: 'Value in words',
      props: {value: 30, valueDisplay: 'text', valueText: 'Quiet'},
    },
    {
      id: 'long-value-text',
      label: 'Long value in words',
      props: {
        value: 30,
        valueDisplay: 'text',
        valueText: 'Quiet enough for a shared office',
      },
    },
    {
      id: 'accessibility-step',
      label: 'Larger screen-reader step',
      props: {step: 1, accessibilityStep: 10, valueDisplay: 'text'},
    },
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        label:
          'Volume for notifications, ringtones and alarms on every paired device',
        valueDisplay: 'text',
      },
    },
    {
      id: 'long-description',
      label: 'Long description',
      props: {
        description:
          'Applies to every device signed in to your account, including speakers and headphones connected over Bluetooth.',
      },
    },
    {
      id: 'non-latin',
      label: 'Chinese label, Arabic description',
      props: {
        label: '音量',
        description: 'ينطبق على جميع الأجهزة',
        valueDisplay: 'text',
      },
    },
    {
      id: 'warning',
      label: 'Warning',
      props: {
        value: 85,
        status: {
          type: 'warning',
          message: 'Listening at this level for long can harm hearing',
        },
      },
    },
    {
      id: 'success',
      label: 'Success',
      props: {status: {type: 'success', message: 'Saved for every device'}},
    },
    {
      id: 'disabled-error',
      label: 'Disabled with an error',
      props: {
        isDisabled: true,
        disabledMessage: 'Muted by Do Not Disturb',
        status: {type: 'error', message: 'Too loud for night mode'},
      },
    },
    {
      id: 'hidden-label-error',
      label: 'Hidden label with an error',
      props: {
        isLabelHidden: true,
        status: {type: 'error', message: 'Too loud for night mode'},
      },
    },
    {
      id: 'everything',
      label: 'Required, tooltip, description, value text and error',
      props: {
        isRequired: true,
        labelTooltip: 'Media volume only',
        description: 'Applies to every device',
        valueDisplay: 'text',
        status: {type: 'error', message: 'Too loud for night mode'},
      },
    },
    {
      id: 'marks-at-ends',
      label: 'Value on the first mark',
      example: 'marks-and-steps',
      props: {value: 0},
    },
    {
      id: 'many-marks',
      label: 'Twenty-one marks',
      example: 'marks-and-steps',
      props: {
        step: 5,
        marks: Array.from({length: 21}, (_, index) => ({
          value: index * 5,
          ...(index % 5 === 0 ? {label: `${index * 5}`} : null),
        })),
      },
    },
    {
      id: 'long-mark-labels',
      label: 'Long mark labels',
      example: 'marks-and-steps',
      props: {
        step: 50,
        marks: [
          {value: 0, label: 'Lowest quality, smallest files'},
          {value: 50, label: 'Balanced for most uploads'},
          {value: 100, label: 'Original quality, largest files'},
        ],
      },
    },
    {
      id: 'marks-disabled',
      label: 'Marks, disabled',
      example: 'marks-and-steps',
      props: {isDisabled: true},
    },
    {
      id: 'vertical-disabled',
      label: 'Vertical, disabled',
      example: 'vertical',
      props: {isDisabled: true},
    },
    {
      id: 'vertical-marks',
      label: 'Vertical with marks',
      example: 'vertical',
      props: {
        step: 25,
        marks: [
          {value: 0},
          {value: 25},
          {value: 50},
          {value: 75},
          {value: 100},
        ],
      },
    },
    {
      id: 'vertical-long-label',
      label: 'Vertical, long label',
      example: 'vertical',
      props: {label: 'Screen brightness for every display in the room'},
    },
  ],
});
