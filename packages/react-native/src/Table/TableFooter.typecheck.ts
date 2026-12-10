// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for TableFooter (rn-library.md section 4). No runtime.
import type {TableFooterProps} from './TableFooter';

export const accepted: TableFooterProps[] = [
  {children: null},
  {children: null, id: 's', isHidden: false},
];

export const rejected: TableFooterProps[] = [
  // prettier-ignore
  // @ts-expect-error children is required
  {id: 'x'},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {children: null, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {children: null, style: {}},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {children: null, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {children: null, accessibilityLabel: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {children: null, onPress: () => undefined},
];
