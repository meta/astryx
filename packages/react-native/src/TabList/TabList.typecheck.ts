// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for TabList (rn-library.md section 4). No runtime.
import type {TabListProps} from './TabList';

const onChange = (value: string) => value;

export const accepted: TabListProps[] = [
  {value: 'a', onChange, children: null},
  {
    value: 'a',
    onChange,
    children: 'x',
    size: 'lg',
    layout: 'fill',
    hasDivider: true,
    isFullBleed: true,
    overflow: 'visible',
    id: 'l',
    isHidden: false,
  },
];

export const rejected: TabListProps[] = [
  // prettier-ignore
  // @ts-expect-error onChange is required
  {value: 'a', children: null},
  // prettier-ignore
  // @ts-expect-error value is required
  {onChange, children: null},
  // prettier-ignore
  // @ts-expect-error layout is a closed set
  {value: 'a', onChange, children: null, layout: 'stretch'},
  // prettier-ignore
  // @ts-expect-error overflow is a closed set
  {value: 'a', onChange, children: null, overflow: 'wrap'},
  // prettier-ignore
  // @ts-expect-error role is web-only
  {value: 'a', onChange, children: null, role: 'tablist'},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {value: 'a', onChange, children: null, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {value: 'a', onChange, children: null, style: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {value: 'a', onChange, children: null, className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {value: 'a', onChange, children: null, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {value: 'a', onChange, children: null, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {value: 'a', onChange, children: null, accessibilityLabel: 'x'},
];
