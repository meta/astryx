// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for SizeProvider (rn-library.md section 4). No runtime.
import type {SizeProviderProps} from './SizeProvider';

export const accepted: SizeProviderProps[] = [
  {value: 'sm', children: null},
  {value: 'lg', id: 'sizes', isHidden: false, children: null},
  {value: null, children: null},
  {value: 'md'},
];

export const rejected: SizeProviderProps[] = [
  // prettier-ignore
  // @ts-expect-error value is required
  {children: null},
  {
    // prettier-ignore
    // @ts-expect-error size is not core's prop name (SizeContext.Provider takes value)
    size: 'md',
    value: 'md',
  },
  {
    // prettier-ignore
    // @ts-expect-error value is a closed set
    value: 'xl',
    children: null,
  },
  {
    value: 'md',
    children: null,
    // prettier-ignore
    // @ts-expect-error style is not a prop
    style: {},
  },
  {
    value: 'md',
    children: null,
    // prettier-ignore
    // @ts-expect-error xstyle is web-only
    xstyle: {},
  },
  {
    value: 'md',
    children: null,
    // prettier-ignore
    // @ts-expect-error className is web-only
    className: 'x',
  },
  {
    value: 'md',
    children: null,
    // prettier-ignore
    // @ts-expect-error onPress is not a core event name
    onPress: () => undefined,
  },
  {
    value: 'md',
    children: null,
    // prettier-ignore
    // @ts-expect-error testID comes from id
    testID: 'x',
  },
  {
    value: 'md',
    children: null,
    // prettier-ignore
    // @ts-expect-error accessibilityLabel is not a platform override
    accessibilityLabel: 'x',
  },
];
