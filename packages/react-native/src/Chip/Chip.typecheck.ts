// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Chip (rn-library.md section 4). No runtime.
import type {ChipProps} from './Chip';

export const accepted: ChipProps[] = [
  {label: 'Open now'},
  {
    label: 'Jazz',
    variant: 'filter',
    isSelected: true,
    onSelectedChange: (_on: boolean) => undefined,
    value: 'jazz',
    size: 'sm',
  },
  {
    label: 'Directions',
    variant: 'assist',
    icon: 'arrowUp',
    onClick: () => undefined,
    href: 'https://example.com',
    description: 'Opens maps',
  },
  {
    label: 'Ada',
    variant: 'input',
    onRemove: () => undefined,
    endContent: null,
    isDisabled: true,
    id: 'c',
    isHidden: false,
  },
];

export const rejected: ChipProps[] = [
  // prettier-ignore
  // @ts-expect-error label is required
  {variant: 'filter'},
  // prettier-ignore
  // @ts-expect-error variant is a closed set
  {label: 'x', variant: 'choice'},
  // prettier-ignore
  // @ts-expect-error Token's color is not offered on Chip
  {label: 'x', color: 'blue'},
  // prettier-ignore
  // @ts-expect-error onSelectedChange receives the new state
  {label: 'x', onSelectedChange: (event: string) => event},
  // prettier-ignore
  // @ts-expect-error the icon slot takes an icon name
  {label: 'x', icon: {}},
  // onPress is the same press as onClick: either name type-checks
  {label: 'x', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', style: {}},
];
