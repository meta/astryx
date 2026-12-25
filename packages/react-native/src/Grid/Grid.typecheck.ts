// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Grid (rn-library.md section 4). No runtime.
import type {GridProps} from './Grid';

export const accepted: GridProps[] = [
  {},
  {
    columns: 3,
    gap: 2,
    rowGap: 0.5,
    columnGap: 10,
    rowHeight: 48,
    align: 'stretch',
    justify: 'end',
    children: null,
    id: 'g',
    isHidden: false,
  },
];

export const rejected: GridProps[] = [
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
  // @ts-expect-error the auto-fit columns object needs minWidth
  {children: null, columns: {max: 4}},
  // prettier-ignore
  // @ts-expect-error width is web-only
  {width: 1},
  // prettier-ignore
  // @ts-expect-error gap is a spacing step
  {gap: 7},
  // prettier-ignore
  // @ts-expect-error align is a closed set
  {align: 'between'},
];
