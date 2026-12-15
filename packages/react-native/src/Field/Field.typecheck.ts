// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Field (rn-library.md section 4). No runtime.
import React from 'react';
import type {FieldProps} from './Field';

const control = React.createElement(React.Fragment);

export const accepted: FieldProps[] = [
  {label: 'Email', children: control},
  {
    label: 'Email',
    children: control,
    labelID: 'email-label',
    description: 'Work address',
    descriptionID: 'email-help',
    isOptional: true,
    labelIcon: 'info',
    labelTooltip: 'x',
    status: {type: 'error', message: 'Required', messageID: 'email-status'},
    statusVariant: 'detached',
    isDisabled: false,
    isLabelHidden: false,
    id: 'f',
    isHidden: false,
  },
];

export const rejected: FieldProps[] = [
  // prettier-ignore
  // @ts-expect-error children is required
  {label: 'x'},
  // prettier-ignore
  // @ts-expect-error label is required
  {children: control},
  // prettier-ignore
  // @ts-expect-error inputID is web-only (RN labels cannot point at a control)
  {label: 'x', children: control, inputID: 'x'},
  // prettier-ignore
  // @ts-expect-error isGroupLabel is web-only
  {label: 'x', children: control, isGroupLabel: true},
  // prettier-ignore
  // @ts-expect-error width is web-only (CSS length)
  {label: 'x', children: control, width: 200},
  // prettier-ignore
  // @ts-expect-error statusVariant is a closed set
  {label: 'x', children: control, statusVariant: 'inline'},
  // prettier-ignore
  // @ts-expect-error status type is a closed set
  {label: 'x', children: control, status: {type: 'info'}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', children: control, style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {label: 'x', children: control, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is web-only
  {label: 'x', children: control, className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {label: 'x', children: control, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'x', children: control, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {label: 'x', children: control, accessibilityLabel: 'x'},
];
