// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for ClickableCard (rn-library.md section 4). No runtime.
import type {ClickableCardProps} from './ClickableCard';

export const accepted: ClickableCardProps[] = [
  {label: 'Open'},
  {label: 'Open', onClick: () => undefined, onLongPress: () => undefined},
  {
    label: 'Open',
    onClick: () => undefined,
    href: '/next',
    isDisabled: true,
    children: null,
    padding: 3,
    variant: 'muted',
    elevation: 'low',
    id: 'c',
    isHidden: false,
  },
];

export const rejected: ClickableCardProps[] = [
  // prettier-ignore
  // @ts-expect-error label is required
  {},
  // prettier-ignore
  // @ts-expect-error style is not a prop (web styling input)
  {label: 'x', style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {label: 'x', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {label: 'x', className: 'x'},
  // onPress is the same press as onClick: either name type-checks
  {label: 'x', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'x', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop (label is)
  {label: 'x', accessibilityLabel: 'x'},
  // prettier-ignore
  // @ts-expect-error target is web-only
  {label: 'x', target: '_blank'},
  // prettier-ignore
  // @ts-expect-error width is web-only
  {label: 'x', width: 100},
  // prettier-ignore
  // @ts-expect-error height is web-only
  {label: 'x', height: 100},
  // prettier-ignore
  // @ts-expect-error maxWidth is web-only
  {label: 'x', maxWidth: 100},
  // prettier-ignore
  // @ts-expect-error onClick takes no event object
  {label: 'x', onClick: (event: {nativeEvent: unknown}) => event},
];
