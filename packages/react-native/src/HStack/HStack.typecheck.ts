// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for HStack (rn-library.md section 4). No runtime.
import type {HStackProps} from './HStack';

export const accepted: HStackProps[] = [
  {},
  {
    gap: 2,
    padding: 4,
    paddingInline: 1,
    paddingInlineStart: 1.5,
    paddingInlineEnd: 2,
    paddingBlock: 3,
    paddingBlockStart: 4,
    paddingBlockEnd: 5,
    isScrollable: true,
    hAlign: 'around',
    vAlign: 'center',
    justify: 'evenly',
    align: 'end',
    wrap: 'wrap',
    children: null,
    id: 's',
    isHidden: false,
  },
];

export const rejected: HStackProps[] = [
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
  // @ts-expect-error width is web-only (a CSS length)
  {width: 200},
  // prettier-ignore
  // @ts-expect-error height is web-only
  {height: 200},
  // prettier-ignore
  // @ts-expect-error maxWidth is web-only
  {maxWidth: 200},
  // prettier-ignore
  // @ts-expect-error minHeight is web-only
  {minHeight: 200},
  // prettier-ignore
  // @ts-expect-error gap is a spacing step, not dp
  {gap: 7},
  // prettier-ignore
  // @ts-expect-error gap is a number step, not a string
  {gap: '4'},
  // prettier-ignore
  // @ts-expect-error HStack has no direction
  {direction: 'horizontal'},
  // prettier-ignore
  // @ts-expect-error the cross axis takes no distribution value
  {vAlign: 'between'},
];
