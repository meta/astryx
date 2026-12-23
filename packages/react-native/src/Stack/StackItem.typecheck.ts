// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for StackItem (rn-library.md section 4). No runtime.
import type {StackItemProps} from './StackItem';

export const accepted: StackItemProps[] = [
  {},
  {
    size: 'fill',
    isScrollable: true,
    crossAlignSelf: 'center',
    children: null,
    id: 'item',
    isHidden: false,
  },
];

export const rejected: StackItemProps[] = [
  // prettier-ignore
  // @ts-expect-error style is web-only
  {style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is web-only
  {className: 'x'},
  // prettier-ignore
  // @ts-expect-error ref is web-only
  {ref: null},
  // prettier-ignore
  // @ts-expect-error as is web-only
  {as: 'section'},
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
  // @ts-expect-error size is static or fill
  {size: 'grow'},
  // prettier-ignore
  // @ts-expect-error crossAlignSelf has no baseline
  {crossAlignSelf: 'baseline'},
];
