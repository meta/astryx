// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Badge (rn-library.md section 4). No runtime.
import type {BadgeProps} from './Badge';

export const accepted: BadgeProps[] = [
  {label: 'New'},
  {label: 'Beta', appearance: 'outline'},
  {label: 'x', variant: 'teal', appearance: 'filled'},
  {label: 'Failed', variant: 'error', icon: 'error', id: 'b', isHidden: false},
];

// The anchored mode: a count, dot or glyph on its children.
export const anchored: BadgeProps[] = [
  {children: null, count: 3},
  {
    children: null,
    count: 120,
    max: 99,
    label: 'Inbox',
    onClick: () => undefined,
    placement: 'top-start',
    variant: 'info',
  },
  {children: null, isDot: true, badgeLabel: 'New'},
  {
    children: null,
    glyph: 'check',
    badgeLabel: 'Done',
    onPress: () => undefined,
  },
];

export const rejected: BadgeProps[] = [
  // prettier-ignore
  // @ts-expect-error the anchored mode takes the semantic variants only
  {children: null, count: 1, variant: 'teal'},
  // prettier-ignore
  // @ts-expect-error a count belongs to the anchored mode (pass children)
  {label: 'x', count: 3},
  // prettier-ignore
  // @ts-expect-error label is required
  {variant: 'info'},
  // prettier-ignore
  // @ts-expect-error the label is words (a text slot)
  {label: {}},
  // prettier-ignore
  // @ts-expect-error variant is a closed set (theme-added names are upstream gap G10)
  {label: 'x', variant: 'brand'},
  // prettier-ignore
  // @ts-expect-error the icon slot takes an icon name, not an element
  {label: 'x', icon: {}},
  // prettier-ignore
  // @ts-expect-error badges are read-only: no press handler
  {label: 'x', onClick: () => undefined},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {label: 'x', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', style: {}},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'x', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error appearance is a closed set
  {label: 'x', appearance: 'ghost'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is a string
  {label: 'x', accessibilityLabel: 3},
];
