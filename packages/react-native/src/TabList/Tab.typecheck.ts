// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Tab (rn-library.md section 4). No runtime.
import React from 'react';
import type {TabProps} from './Tab';

export const accepted: TabProps[] = [
  {value: 'a', label: 'A'},
  {
    value: 'a',
    label: 'A',
    isLabelHidden: true,
    href: 'https://example.com',
    icon: React.createElement('View'),
    selectedIcon: null,
    endContent: 'x',
    id: 't',
    isHidden: false,
  },
];

export const rejected: TabProps[] = [
  // prettier-ignore
  // @ts-expect-error value is required
  {label: 'A'},
  // prettier-ignore
  // @ts-expect-error label is required
  {value: 'a'},
  // prettier-ignore
  // @ts-expect-error panelId is web-only
  {value: 'a', label: 'A', panelId: 'p'},
  // prettier-ignore
  // @ts-expect-error as is web-only
  {value: 'a', label: 'A', as: 'a'},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {value: 'a', label: 'A', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {value: 'a', label: 'A', style: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {value: 'a', label: 'A', className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {value: 'a', label: 'A', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {value: 'a', label: 'A', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {value: 'a', label: 'A', accessibilityLabel: 'x'},
];
