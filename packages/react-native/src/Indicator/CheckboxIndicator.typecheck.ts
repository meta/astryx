// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for CheckboxIndicator (rn-library.md section 4). No runtime.
import React from 'react';
import type {CheckboxIndicatorProps} from './CheckboxIndicator';

export const accepted: CheckboxIndicatorProps[] = [
  {state: 'checked'},
  {
    state: 'unchecked',
    size: 'sm',
    isDisabled: true,
    id: 'i',
    isHidden: false,
    children: React.createElement('View'),
  },
];

export const rejected: CheckboxIndicatorProps[] = [
  // prettier-ignore
  // @ts-expect-error state is required
  {size: 'md'},
  // prettier-ignore
  // @ts-expect-error state is a closed set
  {state: 'mixed'},
  // prettier-ignore
  // @ts-expect-error size is sm | md
  {state: 'checked', size: 'lg'},
  // prettier-ignore
  // @ts-expect-error indicators are decorative: no press handler
  {state: 'checked', onClick: () => undefined},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {state: 'checked', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error className is web-only
  {state: 'checked', className: 'x'},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {state: 'checked', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {state: 'checked', style: {}},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {state: 'checked', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop: the owner names the control
  {state: 'checked', accessibilityLabel: 'x'},
];
