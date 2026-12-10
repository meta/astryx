// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Section (rn-library.md section 4). No runtime.
import type {SectionProps} from './Section';

export const accepted: SectionProps[] = [
  {},
  {
    variant: 'muted',
    dividers: ['top', 'bottom', 'start', 'end'],
    padding: 0,
    paddingInline: 1,
    paddingInlineStart: 1.5,
    paddingInlineEnd: 2,
    paddingBlock: 3,
    paddingBlockStart: 4,
    paddingBlockEnd: 5,
    children: null,
    id: 's',
    isHidden: false,
  },
];

export const rejected: SectionProps[] = [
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
  // @ts-expect-error variant is a closed set
  {variant: 'card'},
  // prettier-ignore
  // @ts-expect-error dividers name logical sides
  {dividers: ['left']},
  // prettier-ignore
  // @ts-expect-error width is web-only
  {width: 1},
  // prettier-ignore
  // @ts-expect-error height is web-only
  {height: 1},
];
