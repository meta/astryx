// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for ScrollableArea (rn-library.md section 4). No runtime.
import type {ScrollableAreaProps} from './ScrollableArea';

export const accepted: ScrollableAreaProps[] = [
  {label: 'x'},
  {
    axis: 'both',
    label: 'Area',
    overscroll: 'contain',
    stickyContainment: 'always',
    padding: 1,
    paddingInline: 2,
    paddingInlineStart: 3,
    paddingInlineEnd: 4,
    paddingBlock: 5,
    paddingBlockStart: 6,
    paddingBlockEnd: 8,
    isFullBleed: true,
    children: null,
    id: 's',
    isHidden: false,
  },
];

export const rejected: ScrollableAreaProps[] = [
  // prettier-ignore
  // @ts-expect-error style is not a prop (web styling input)
  {label: 'x', style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {label: 'x', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is web-only
  {label: 'x', className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {label: 'x', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'x', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {label: 'x', accessibilityLabel: 'x'},
  // prettier-ignore
  // @ts-expect-error label is required
  {axis: 'block'},
  // prettier-ignore
  // @ts-expect-error role is web-only
  {label: 'x', role: 'region'},
  // prettier-ignore
  // @ts-expect-error axis is logical (inline/block/both)
  {label: 'x', axis: 'horizontal'},
  // prettier-ignore
  // @ts-expect-error height is web-only
  {label: 'x', height: 1},
];
