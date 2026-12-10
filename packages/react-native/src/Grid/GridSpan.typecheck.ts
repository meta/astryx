// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for GridSpan (rn-library.md section 4). No runtime.
import type {GridSpanProps} from './GridSpan';

export const accepted: GridSpanProps[] = [
  {},
  {columns: 2, rows: 3, children: null, id: 's', isHidden: false},
];

export const rejected: GridSpanProps[] = [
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
  // @ts-expect-error 'full' is not offered (type override: number)
  {columns: 'full'},
  // prettier-ignore
  // @ts-expect-error ref is web-only
  {ref: null},
];
