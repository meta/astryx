// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Heading (rn-library.md section 4). No runtime.
import type {HeadingProps} from './Heading';

export const accepted: HeadingProps[] = [
  {level: 1, children: 'Title'},
  {
    level: 4,
    type: 'display-2',
    weight: 'bold',
    children: 'Title',
    accessibilityLevel: 2,
    color: 'inherit',
    maxLines: 1,
    justify: 'center',
    hasStrikethrough: true,
    id: 'h',
    isHidden: false,
  },
];

export const rejected: HeadingProps[] = [
  // prettier-ignore
  // @ts-expect-error level is required
  {children: 'Title'},
  // prettier-ignore
  // @ts-expect-error level is 1–6
  {level: 7, children: 'Title'},
  // prettier-ignore
  // @ts-expect-error type is display-1..3 only
  {level: 1, type: 'body', children: 'Title'},
  // prettier-ignore
  // @ts-expect-error style is web-only
  {level: 1, children: 'Title', style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {level: 1, children: 'Title', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is web-only
  {level: 1, children: 'Title', className: 'x'},
  // prettier-ignore
  // @ts-expect-error ref is web-only
  {level: 1, children: 'Title', ref: null},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {level: 1, children: 'Title', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {level: 1, children: 'Title', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {level: 1, children: 'Title', accessibilityLabel: 'x'},
  // prettier-ignore
  // @ts-expect-error display is web-only
  {level: 1, children: 'Title', display: 'inline'},
  // prettier-ignore
  // @ts-expect-error hasTruncateTooltip is web-only
  {level: 1, children: 'Title', hasTruncateTooltip: true},
  // prettier-ignore
  // @ts-expect-error wordBreak is web-only
  {level: 1, children: 'Title', wordBreak: 'break-all'},
  // prettier-ignore
  // @ts-expect-error textWrap is web-only
  {level: 1, children: 'Title', textWrap: 'pretty'},
  // prettier-ignore
  // @ts-expect-error hasCapsize is web-only
  {level: 1, children: 'Title', hasCapsize: true},
];
