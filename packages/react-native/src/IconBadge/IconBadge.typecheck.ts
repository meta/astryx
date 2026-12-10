// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for IconBadge (rn-library.md section 4). No runtime.
import type {IconBadgeProps} from './IconBadge';

export const accepted: IconBadgeProps[] = [
  {children: null, count: 3},
  {
    children: null,
    count: 120,
    max: 99,
    variant: 'info',
    placement: 'bottom-start',
    label: 'Messages',
    onClick: () => undefined,
    id: 'b',
    isHidden: false,
  },
  {children: null, isDot: true, badgeLabel: 'Online'},
  {children: null, glyph: 'check', badgeLabel: 'Downloaded'},
];

export const rejected: IconBadgeProps[] = [
  // prettier-ignore
  // @ts-expect-error children (the anchor) are required
  {count: 3},
  // prettier-ignore
  // @ts-expect-error count is a number
  {children: null, count: '3'},
  // prettier-ignore
  // @ts-expect-error variant is core Badge's semantic set
  {children: null, count: 1, variant: 'purple'},
  // prettier-ignore
  // @ts-expect-error placement is a closed set of logical corners
  {children: null, count: 1, placement: 'top-right'},
  // prettier-ignore
  // @ts-expect-error glyph takes an icon name
  {children: null, glyph: {}},
  // prettier-ignore
  // @ts-expect-error onClick takes no event
  {children: null, onClick: (event: string) => event},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {children: null, style: {}},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop (label names the anchor)
  {children: null, accessibilityLabel: 'x'},
];
