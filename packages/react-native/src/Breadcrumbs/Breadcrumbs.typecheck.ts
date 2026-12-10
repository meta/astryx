// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Breadcrumbs (rn-library.md section 4). No runtime.
import type {BreadcrumbsProps} from './Breadcrumbs';

export const accepted: BreadcrumbsProps[] = [
  {children: null},
  {
    children: 'x',
    separator: '›',
    variant: 'supporting',
    label: 'Path',
    id: 'b',
    isHidden: false,
  },
];

export const rejected: BreadcrumbsProps[] = [
  // prettier-ignore
  // @ts-expect-error children are required
  {},
  // prettier-ignore
  // @ts-expect-error variant is a closed set
  {children: null, variant: 'large'},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {children: null, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {children: null, style: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {children: null, className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {children: null, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {children: null, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop (label names the trail)
  {children: null, accessibilityLabel: 'x'},
];
