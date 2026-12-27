// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for TabMenu (rn-library.md section 4). No runtime.
import type {TabMenuProps} from './TabMenu';

export const accepted: TabMenuProps[] = [
  {label: 'More', options: []},
  {label: 'More', options: [{value: 'a', label: 'A'}], id: 'm', isHidden: true},
];

export const rejected: TabMenuProps[] = [
  // prettier-ignore
  // @ts-expect-error options are required
  {label: 'More'},
  // prettier-ignore
  // @ts-expect-error an option needs a label
  {label: 'More', options: [{value: 'a'}]},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'More', options: [], style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is not a prop
  {label: 'More', options: [], xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {label: 'More', options: [], className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {label: 'More', options: [], onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'More', options: [], testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {label: 'More', options: [], accessibilityLabel: 'x'},
];
