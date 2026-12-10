// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for BarButtonGroup (rn-library.md section 4). No runtime.
import type {BarButtonGroupProps} from './BarButtonGroup';

const noop = () => undefined;

export const accepted: BarButtonGroupProps[] = [
  {items: [{id: 'a', label: 'A', icon: 'share', onClick: noop}]},
  {
    items: [
      {id: 'a', label: 'A', onClick: noop},
      {id: 's', type: 'spacer', width: 'flexible'},
      {id: 'm', type: 'menu', label: 'M', menu: [{label: 'X'}]},
    ],
    drawnSize: 'compact',
    id: 'g',
  },
];

export const rejected: BarButtonGroupProps[] = [
  // prettier-ignore
  // @ts-expect-error items is required
  {},
  // prettier-ignore
  // @ts-expect-error an item needs its id
  {items: [{label: 'A', onClick: noop}]},
  // prettier-ignore
  // @ts-expect-error a spacer's width is flexible or a number
  {items: [{id: 's', type: 'spacer', width: 'wide'}]},
];
