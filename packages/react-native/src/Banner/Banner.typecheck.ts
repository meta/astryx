// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Banner (rn-library.md section 4). No runtime.
import type {BannerProps} from './Banner';

export const accepted: BannerProps[] = [
  {status: 'info', title: 'Hello'},
  {
    status: 'error',
    title: 'x',
    description: 'y',
    icon: 'warning',
    isDismissable: true,
    onDismiss: () => undefined,
    dismissLabel: 'Close',
    endContent: null,
  },
  {
    status: 'success',
    title: 'x',
    container: 'section',
    elevation: 'high',
    children: 'More',
    collapsible: false,
    id: 'b',
    isHidden: false,
  },
];

export const rejected: BannerProps[] = [
  // prettier-ignore
  // @ts-expect-error status is required
  {title: 'x'},
  // prettier-ignore
  // @ts-expect-error title is required
  {status: 'info'},
  // prettier-ignore
  // @ts-expect-error status is a closed set
  {status: 'neutral', title: 'x'},
  // prettier-ignore
  // @ts-expect-error the title is words
  {status: 'info', title: {}},
  // prettier-ignore
  // @ts-expect-error collapsible takes a boolean only (core's config object is a mixed union)
  {status: 'info', title: 'x', collapsible: {defaultIsOpen: true}},
  // prettier-ignore
  // @ts-expect-error elevation is a closed set
  {status: 'info', title: 'x', elevation: 2},
  // prettier-ignore
  // @ts-expect-error xstyle is web styling
  {status: 'info', title: 'x', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {status: 'info', title: 'x', style: {}},
  // prettier-ignore
  // @ts-expect-error role is not a prop (Banner never sets a live region)
  {status: 'info', title: 'x', role: 'alert'},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {status: 'info', title: 'x', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {status: 'info', title: 'x', accessibilityLabel: 'x'},
];
