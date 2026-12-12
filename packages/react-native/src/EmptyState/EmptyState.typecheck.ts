// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for EmptyState (rn-library.md section 4). No runtime.
import type {EmptyStateProps} from './EmptyState';

export const accepted: EmptyStateProps[] = [
  {title: 'Nothing here'},
  {
    title: 'x',
    description: 'y',
    icon: 'search',
    actions: null,
    headingLevel: 2,
    isCompact: true,
    id: 'e',
    isHidden: false,
  },
];

export const rejected: EmptyStateProps[] = [
  // prettier-ignore
  // @ts-expect-error title is required
  {description: 'y'},
  // prettier-ignore
  // @ts-expect-error the title is words
  {title: {}},
  // prettier-ignore
  // @ts-expect-error headingLevel is 1–6
  {title: 'x', headingLevel: 7},
  // prettier-ignore
  // @ts-expect-error the icon slot takes an icon name
  {title: 'x', icon: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web styling
  {title: 'x', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {title: 'x', style: {}},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {title: 'x', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {title: 'x', accessibilityLabel: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {title: 'x', onPress: () => undefined},
];
