// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for CollapsibleGroup (rn-library.md section 4). No runtime.
import type {CollapsibleGroupProps} from './CollapsibleGroup';

export const accepted: CollapsibleGroupProps[] = [
  {children: null},
  {
    children: null,
    type: 'multiple',
    defaultValue: ['a'],
    value: ['a', 'b'],
    onChange: (value: ReadonlyArray<string>) => value.length,
    hasDividers: true,
    density: 'compact',
    chevronPosition: 'start',
    id: 'g',
    isHidden: false,
  },
];

export const rejected: CollapsibleGroupProps[] = [
  // prettier-ignore
  // @ts-expect-error children is required
  {},
  // prettier-ignore
  // @ts-expect-error value is a list in both modes (type override, DECISIONS I2)
  {children: null, value: 'a'},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {children: null, style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {children: null, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is web-only
  {children: null, className: 'x'},
  // prettier-ignore
  // @ts-expect-error ref is not a prop
  {children: null, ref: null},
  // prettier-ignore
  // @ts-expect-error data-testid is web-only
  {children: null, 'data-testid': 'x'},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {children: null, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {children: null, accessibilityLabel: 'x'},
  // prettier-ignore
  // @ts-expect-error density is a closed set
  {children: null, density: 'dense'},
];
