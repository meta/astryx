// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Icon (rn-library.md section 4). No runtime.
import type {IconProps} from './Icon';

export const accepted: IconProps[] = [
  {icon: 'search'},
  {
    icon: 'richtext:bold',
    color: 'warning',
    size: 'xsm',
    label: 'Bold',
    id: 'icon',
    isHidden: false,
  },
];

export const rejected: IconProps[] = [
  // prettier-ignore
  // @ts-expect-error icon is required
  {},
  // prettier-ignore
  // @ts-expect-error an unknown bare name is not an IconName (namespace it: library:name)
  {icon: 'rocket'},
  // prettier-ignore
  // @ts-expect-error an SVG component is web-only
  {icon: () => null},
  // prettier-ignore
  // @ts-expect-error variant is web-only (no portable IconVariant)
  {icon: 'search', variant: 'filled'},
  // prettier-ignore
  // @ts-expect-error palette colours are web-only
  {icon: 'search', color: 'blue'},
  // prettier-ignore
  // @ts-expect-error size is a closed set
  {icon: 'search', size: 'xl'},
  // prettier-ignore
  // @ts-expect-error style is web-only
  {icon: 'search', style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {icon: 'search', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is web-only
  {icon: 'search', className: 'x'},
  // prettier-ignore
  // @ts-expect-error ref is web-only
  {icon: 'search', ref: null},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {icon: 'search', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {icon: 'search', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is label
  {icon: 'search', accessibilityLabel: 'x'},
];
