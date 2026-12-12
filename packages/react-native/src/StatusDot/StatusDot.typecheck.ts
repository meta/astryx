// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for StatusDot (rn-library.md section 4). No runtime.
import type {StatusDotProps} from './StatusDot';

export const accepted: StatusDotProps[] = [
  {variant: 'success', label: 'Online'},
  {
    variant: 'error',
    label: 'Offline',
    isPulsing: true,
    tooltip: 'Since 9:00',
    icon: 'close',
    id: 'd',
    isHidden: false,
  },
];

export const rejected: StatusDotProps[] = [
  // prettier-ignore
  // @ts-expect-error variant is required
  {label: 'Online'},
  // prettier-ignore
  // @ts-expect-error label is required
  {variant: 'success'},
  // prettier-ignore
  // @ts-expect-error variant is a closed set
  {variant: 'info', label: 'x'},
  // prettier-ignore
  // @ts-expect-error the icon slot takes an icon name, not an element
  {variant: 'success', label: 'x', icon: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {variant: 'success', label: 'x', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {variant: 'success', label: 'x', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {variant: 'success', label: 'x', style: {}},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {variant: 'success', label: 'x', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop: label names the dot
  {variant: 'success', label: 'x', accessibilityLabel: 'x'},
];
