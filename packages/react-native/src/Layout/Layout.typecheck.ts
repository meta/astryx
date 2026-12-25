// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Layout (rn-library.md section 4). No runtime.
import type {LayoutProps} from './Layout';

export const accepted: LayoutProps[] = [
  {},
  {
    content: null,
    header: null,
    footer: null,
    start: null,
    end: null,
    height: 'auto',
    padding: 2,
    defaultHasDividers: true,
    id: 'l',
    isHidden: false,
  },
];

export const rejected: LayoutProps[] = [
  // prettier-ignore
  // @ts-expect-error style is not a prop (web styling input)
  {style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is web-only
  {className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {accessibilityLabel: 'x'},
  // prettier-ignore
  // @ts-expect-error contentWidth is web-only (a CSS length)
  {contentWidth: 640},
  // prettier-ignore
  // @ts-expect-error height is a closed set
  {height: 'full'},
  // prettier-ignore
  // @ts-expect-error children is not in the contract (use content)
  {children: null},
];
