// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for SideNavHeading (rn-library.md section 4). No runtime.
import type {SideNavHeadingProps} from './SideNavHeading';

export const accepted: SideNavHeadingProps[] = [
  {heading: 'A'},
  {
    heading: 'A',
    icon: null,
    headingHref: 'h',
    superheading: 's',
    superheadingHref: 'h',
    subheading: 's',
    subheadingHref: 'h',
    menu: null,
    headerEndContent: null,
    id: 'h',
    isHidden: false,
  },
];

export const rejected: SideNavHeadingProps[] = [
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {heading: 'A', style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is not a prop
  {heading: 'A', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {heading: 'A', className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {heading: 'A', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {heading: 'A', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {heading: 'A', accessibilityLabel: 'x'},
  // prettier-ignore
  // @ts-expect-error heading is required
  {subheading: 's'},
];
