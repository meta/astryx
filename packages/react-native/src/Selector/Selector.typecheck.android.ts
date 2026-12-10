// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Selector, Android view (rn-library.md section 4): core props + menuStyle dropdown | bottomSheet. No runtime.
import type {SelectorProps} from './Selector.android';

const options = [{value: 'a'}];

export const accepted: SelectorProps[] = [
  {label: 'x', options, menuStyle: 'dropdown'},
  {label: 'x', options, menuStyle: 'bottomSheet'},
];

export const rejected: SelectorProps[] = [
  // prettier-ignore
  // @ts-expect-error popUp is an iOS menuStyle
  {label: 'x', options, menuStyle: 'popUp'},
  // prettier-ignore
  // @ts-expect-error pullDown is an iOS menuStyle
  {label: 'x', options, menuStyle: 'pullDown'},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', options, style: {}},
];
