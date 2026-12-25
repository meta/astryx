// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Center (rn-library.md section 4). No runtime.
import type {CenterProps} from './Center';

export const accepted: CenterProps[] = [
  {},
  {
    axis: 'vertical',
    padding: 0.5,
    paddingInline: 1,
    paddingInlineStart: 1.5,
    paddingInlineEnd: 2,
    paddingBlock: 3,
    paddingBlockStart: 4,
    paddingBlockEnd: 10,
    isInline: true,
    children: null,
    id: 'c',
    isHidden: false,
  },
];

export const rejected: CenterProps[] = [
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
  // @ts-expect-error width is web-only (a CSS length)
  {width: 240},
  // prettier-ignore
  // @ts-expect-error height is web-only
  {height: 120},
  // prettier-ignore
  // @ts-expect-error maxWidth is web-only
  {maxWidth: 1},
  // prettier-ignore
  // @ts-expect-error minHeight is web-only
  {minHeight: 1},
  // prettier-ignore
  // @ts-expect-error axis is a closed set
  {axis: 'row'},
  // prettier-ignore
  // @ts-expect-error padding is a spacing step
  {padding: 7},
];
