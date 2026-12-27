// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Selector, iOS view (rn-library.md section 4): core props + menuStyle popUp | pullDown. No runtime.
import type {SelectorProps} from './Selector.ios';

const options = [{value: 'a'}];

export const accepted: SelectorProps[] = [
  {label: 'x', options, menuStyle: 'popUp'},
  {label: 'x', options, menuStyle: 'pullDown'},
];

export const rejected: SelectorProps[] = [
  // prettier-ignore
  // @ts-expect-error bottomSheet is an Android menuStyle
  {label: 'x', options, menuStyle: 'bottomSheet'},
  // prettier-ignore
  // @ts-expect-error dropdown is an Android menuStyle
  {label: 'x', options, menuStyle: 'dropdown'},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', options, style: {}},
];
