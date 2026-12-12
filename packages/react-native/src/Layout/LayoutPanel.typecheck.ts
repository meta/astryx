// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for LayoutPanel (rn-library.md section 4). No runtime.
import type {LayoutPanelProps} from './LayoutPanel';

export const accepted: LayoutPanelProps[] = [
  {},
  {
    children: null,
    hasDivider: true,
    padding: 2,
    isScrollable: false,
    label: 'Panel',
    width: 200,
    id: 'p',
    isHidden: false,
  },
];

export const rejected: LayoutPanelProps[] = [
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
  // @ts-expect-error width is a dp number (CSS lengths are web-only)
  {width: '20rem'},
  // prettier-ignore
  // @ts-expect-error resizable is web-only
  {resizable: {}},
  // prettier-ignore
  // @ts-expect-error role is web-only
  {role: 'complementary'},
];
