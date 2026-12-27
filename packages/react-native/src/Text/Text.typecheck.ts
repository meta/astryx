// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Text (rn-library.md section 4). No runtime.
import type {TextProps} from './Text';

export const accepted: TextProps[] = [
  {children: 'Words'},
  {
    children: 'Words',
    type: 'inherit',
    size: '2xl',
    color: 'accent',
    weight: 'bold',
    maxLines: 2,
    justify: 'end',
    hasStrikethrough: true,
    hasTabularNumbers: true,
    id: 'text',
    isHidden: false,
  },
];

export const rejected: TextProps[] = [
  // prettier-ignore
  // @ts-expect-error children (the words) are required
  {type: 'body'},
  // prettier-ignore
  // @ts-expect-error children are words, not elements (a text slot)
  {children: {}},
  // prettier-ignore
  // @ts-expect-error type is a closed set
  {children: 'x', type: 'heading'},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {children: 'x', style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {children: 'x', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {children: 'x', className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {children: 'x', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {children: 'x', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {children: 'x', accessibilityLabel: 'x'},
  // prettier-ignore
  // @ts-expect-error display is web-only
  {children: 'x', display: 'block'},
  // prettier-ignore
  // @ts-expect-error as is web-only
  {children: 'x', as: 'p'},
  // prettier-ignore
  // @ts-expect-error hasTruncateTooltip is web-only
  {children: 'x', hasTruncateTooltip: false},
  // prettier-ignore
  // @ts-expect-error wordBreak is web-only
  {children: 'x', wordBreak: 'break-all'},
  // prettier-ignore
  // @ts-expect-error textWrap is web-only
  {children: 'x', textWrap: 'balance'},
  // prettier-ignore
  // @ts-expect-error hasCapsize is web-only
  {children: 'x', hasCapsize: true},
];
