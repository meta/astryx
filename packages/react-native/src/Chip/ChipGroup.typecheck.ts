// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for ChipGroup (rn-library.md section 4). No runtime.
import type {ChipGroupProps} from './ChipGroup';

export const accepted: ChipGroupProps[] = [
  {children: null, label: 'Genres'},
  {
    children: null,
    label: 'Genres',
    type: 'multiple',
    value: ['jazz'],
    onChange: (_value: ReadonlyArray<string>) => undefined,
    size: 'lg',
    isDisabled: true,
    layout: 'scroll',
    id: 'g',
    isHidden: false,
  },
];

export const rejected: ChipGroupProps[] = [
  // prettier-ignore
  // @ts-expect-error label is required (core ToggleButtonGroup)
  {children: null},
  // prettier-ignore
  // @ts-expect-error value is a list of strings in both modes
  {children: null, label: 'x', value: 'jazz'},
  // prettier-ignore
  // @ts-expect-error layout is a closed set
  {children: null, label: 'x', layout: 'grid'},
  // prettier-ignore
  // @ts-expect-error orientation (core ToggleButtonGroup) is not offered
  {children: null, label: 'x', orientation: 'vertical'},
  // prettier-ignore
  // @ts-expect-error xstyle is web styling
  {children: null, label: 'x', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {children: null, label: 'x', style: {}},
];
