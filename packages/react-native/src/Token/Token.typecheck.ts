// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Token (rn-library.md section 4). No runtime.
import type {TokenProps} from './Token';

// The selectable variants (the chip look): filter, assist, suggestion and input.
export const selectable: TokenProps[] = [
  {
    label: 'Open now',
    variant: 'filter',
    isSelected: true,
    onSelectedChange: (on: boolean) => on,
  },
  {
    label: 'Directions',
    variant: 'assist',
    icon: 'check',
    onClick: () => undefined,
  },
  {label: 'Nearby', value: 'nearby'},
];

export const accepted: TokenProps[] = [
  {label: 'Design'},
  {
    label: 'Design',
    size: 'lg',
    color: 'gray',
    icon: 'check',
    isDisabled: true,
    onRemove: () => undefined,
    onClick: () => undefined,
    href: 'https://example.com',
  },
  {
    label: 'Design',
    description: 'Category',
    endContent: null,
    isLabelHidden: true,
    id: 't',
    isHidden: false,
  },
];

export const rejected: TokenProps[] = [
  // prettier-ignore
  // @ts-expect-error a selectable token takes no colour (the chip look is neutral)
  {label: 'x', variant: 'filter', color: 'red'},
  // prettier-ignore
  // @ts-expect-error label is required
  {color: 'red'},
  // prettier-ignore
  // @ts-expect-error color is a closed set
  {label: 'x', color: 'brand'},
  // prettier-ignore
  // @ts-expect-error size is a closed set
  {label: 'x', size: 'xl'},
  // prettier-ignore
  // @ts-expect-error the icon slot takes an icon name
  {label: 'x', icon: {}},
  // prettier-ignore
  // @ts-expect-error onRemove takes no event
  {label: 'x', onRemove: (event: string) => event},
  // prettier-ignore
  // @ts-expect-error xstyle is web styling
  {label: 'x', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', style: {}},
  // onPress is the same press as onClick: either name type-checks
  {label: 'x', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'x', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {label: 'x', accessibilityLabel: 'x'},
];
