// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Slider (rn-library.md section 4). Never run.
import {Slider, type SliderProps} from './Slider';

const onChange = (_value: number) => undefined;

export const accepted: SliderProps[] = [
  {label: 'Volume', value: 50},
  {
    label: 'x',
    value: 2,
    onChange,
    onChangeEnd: onChange,
    min: 0,
    max: 10,
    step: 0.5,
    orientation: 'vertical',
    valueDisplay: 'text',
    marks: [{value: 0, label: 'Low'}, {value: 10}],
    isDisabled: true,
    disabledMessage: 'x',
    isOptional: true,
    isLabelHidden: false,
    description: 'x',
    status: {type: 'warning', message: 'x'},
    labelTooltip: 'x',
    id: 's',
    isHidden: false,
  },
];

const onRange = (_value: [number, number]) => undefined;

export const ranges: SliderProps[] = [
  {label: 'Price', value: [10, 20]},
  {
    label: 'x',
    value: [10, 20],
    onChange: onRange,
    onChangeEnd: onRange,
    minStepsBetweenThumbs: 1,
    valueText: ['$10', '$20'],
  },
];

export const rejected: SliderProps[] = [
  // prettier-ignore
  // @ts-expect-error value is required (controlled only)
  {label: 'x'},
  // prettier-ignore
  // @ts-expect-error a range has two values
  {label: 'x', value: [10, 20, 30]},
  // prettier-ignore
  // @ts-expect-error a range's onChange gets both values
  {label: 'x', value: [10, 20], onChange},
  // prettier-ignore
  // @ts-expect-error a range has words for each value
  {label: 'x', value: [10, 20], valueText: 'x'},
  // prettier-ignore
  // @ts-expect-error onChange gets one number
  {label: 'x', value: 1, onChange: (_value: [number, number]) => undefined},
  // prettier-ignore
  // @ts-expect-error formatValue is web-only (returns words)
  {label: 'x', value: 1, formatValue: (value: number) => String(value)},
  // prettier-ignore
  // @ts-expect-error orientation is a closed set
  {label: 'x', value: 1, orientation: 'diagonal'},
  // prettier-ignore
  // @ts-expect-error marks are {value, label?} records
  {label: 'x', value: 1, marks: [1, 2]},
  // prettier-ignore
  // @ts-expect-error htmlName is web-only
  {label: 'x', value: 1, htmlName: 'x'},
  // prettier-ignore
  // @ts-expect-error width is web-only
  {label: 'x', value: 1, width: 300},
  // prettier-ignore
  // @ts-expect-error onValueChange is RN's name, not core's
  {label: 'x', value: 1, onValueChange: () => undefined},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', value: 1, style: {}},
  // prettier-ignore
  // @ts-expect-error containerXstyle is web-only
  {label: 'x', value: 1, containerXstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {label: 'x', value: 1, className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {label: 'x', value: 1, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'x', value: 1, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {label: 'x', value: 1, accessibilityLabel: 'x'},
];

/** An inline callback takes the type its `value` implies. */
export const inline = () => [
  Slider({label: 'x', value: 1, onChange: next => next.toFixed()}),
  Slider({
    label: 'x',
    value: [1, 2],
    onChange: ([low, high]) => low + high,
    onChangeEnd: next => next.length,
  }),
];
