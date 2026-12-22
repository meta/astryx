// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for TopNavMegaMenuFeaturedCard (rn-library.md section 4). No runtime.
import type {TopNavMegaMenuFeaturedCardProps} from './TopNavMegaMenuFeaturedCard';

export const accepted: TopNavMegaMenuFeaturedCardProps[] = [
  {title: 'New'},
  {
    title: 'New',
    description: 'd',
    image: 'https://example.com/a.png',
    imageAlt: 'a',
    linkLabel: 'More',
    linkHref: 'https://example.com',
    children: null,
    id: 'c',
    isHidden: false,
  },
];

export const rejected: TopNavMegaMenuFeaturedCardProps[] = [
  // prettier-ignore
  // @ts-expect-error title is required
  {description: 'd'},
  // prettier-ignore
  // @ts-expect-error image is a URL string
  {title: 'x', image: {uri: 'x'}},
  // prettier-ignore
  // @ts-expect-error onClick is not part of the contract
  {title: 'x', onClick: () => undefined},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {title: 'x', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {title: 'x', style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is not a prop
  {title: 'x', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {title: 'x', className: 'x'},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {title: 'x', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {title: 'x', accessibilityLabel: 'x'},
];
