// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for TopNavHeading (rn-library.md section 4). No runtime.
import type {TopNavHeadingProps} from './TopNavHeading';

export const accepted: TopNavHeadingProps[] = [
  {},
  {
    logo: null,
    heading: 'h',
    headingHref: '/',
    superheading: 's',
    superheadingHref: '/',
    subheading: 'b',
    subheadingHref: '/',
    headerEndContent: null,
    menu: null,
    id: 'h',
    isHidden: false,
  },
];

export const rejected: TopNavHeadingProps[] = [
  // prettier-ignore
  // @ts-expect-error heading is words
  {heading: {}},
  // prettier-ignore
  // @ts-expect-error as is web-only
  {heading: 'h', as: 'a'},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {heading: 'h', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error there is no controlled open prop
  {heading: 'h', isOpen: true},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {heading: 'h', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {heading: 'h', style: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {heading: 'h', className: 'x'},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {heading: 'h', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {heading: 'h', accessibilityLabel: 'x'},
];
