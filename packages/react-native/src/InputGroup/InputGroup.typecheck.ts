// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for InputGroup (rn-library.md section 4). No runtime.
import React from 'react';
import type {InputGroupProps} from './InputGroup';

const parts = React.createElement(React.Fragment);

export const accepted: InputGroupProps[] = [
  {label: 'Website', children: parts},
  {
    label: 'Price',
    children: parts,
    size: 'lg',
    description: 'x',
    isDisabled: true,
    isOptional: true,
    isRequired: false,
    status: {type: 'warning', message: 'x'},
    labelTooltip: 'x',
    isLabelHidden: false,
    id: 'g',
    isHidden: false,
  },
];

export const rejected: InputGroupProps[] = [
  // prettier-ignore
  // @ts-expect-error label is required
  {children: parts},
  // prettier-ignore
  // @ts-expect-error children is required
  {label: 'x'},
  // prettier-ignore
  // @ts-expect-error size is a closed set
  {label: 'x', children: parts, size: 'xl'},
  // prettier-ignore
  // @ts-expect-error data-testid is web-only (use id)
  {label: 'x', children: parts, 'data-testid': 'x'},
  // prettier-ignore
  // @ts-expect-error statusVariant is not an InputGroup prop (the status is attached)
  {label: 'x', children: parts, statusVariant: 'detached'},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', children: parts, style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {label: 'x', children: parts, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {label: 'x', children: parts, className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {label: 'x', children: parts, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'x', children: parts, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {label: 'x', children: parts, accessibilityLabel: 'x'},
];
