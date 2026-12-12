// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Code (rn-library.md section 4). No runtime.
import type {CodeProps} from './Code';

export const accepted: CodeProps[] = [
  {children: 'x'},
  {children: 'x', color: 'inherit', size: 'inherit', id: 'c', isHidden: false},
];

export const rejected: CodeProps[] = [
  // prettier-ignore
  // @ts-expect-error children are required
  {color: 'primary'},
  // prettier-ignore
  // @ts-expect-error the code is words (a text slot)
  {children: {}},
  // prettier-ignore
  // @ts-expect-error color is a closed set
  {children: 'x', color: 'accent'},
  // prettier-ignore
  // @ts-expect-error size takes only 'inherit'
  {children: 'x', size: 'sm'},
  // prettier-ignore
  // @ts-expect-error data-testid is web-only
  {children: 'x', 'data-testid': 'x'},
  // prettier-ignore
  // @ts-expect-error ref is web-only
  {children: 'x', ref: null},
  // prettier-ignore
  // @ts-expect-error className is web-only
  {children: 'x', className: 'x'},
  // prettier-ignore
  // @ts-expect-error style is web-only
  {children: 'x', style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web styling
  {children: 'x', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {children: 'x', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {children: 'x', accessibilityLabel: 'x'},
];
