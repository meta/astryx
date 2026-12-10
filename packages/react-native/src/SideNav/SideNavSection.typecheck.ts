// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for SideNavSection (rn-library.md section 4). No runtime.
import type {SideNavSectionProps} from './SideNavSection';

export const accepted: SideNavSectionProps[] = [
  {title: 'A'},
  {
    title: 'A',
    subtitle: 's',
    children: null,
    endContent: null,
    isHeaderHidden: true,
    id: 's',
    isHidden: false,
  },
];

export const rejected: SideNavSectionProps[] = [
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {title: 'A', style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is not a prop
  {title: 'A', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {title: 'A', className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {title: 'A', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {title: 'A', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {title: 'A', accessibilityLabel: 'x'},
  // prettier-ignore
  // @ts-expect-error title is required
  {subtitle: 's'},
];
