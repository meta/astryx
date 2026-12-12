// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Link (rn-library.md section 4). No runtime.
import type {LinkProps} from './Link';

export const accepted: LinkProps[] = [
  {children: 'Learn more'},
  {
    children: 'Docs',
    href: '/docs',
    onClick: () => undefined,
    label: 'Documentation',
    isExternalLink: true,
    newTabLabel: '(opens in browser)',
    hasUnderline: true,
    isDisabled: false,
    tooltip: 'x',
    isStandalone: true,
    size: 'sm',
    weight: 'bold',
    color: 'inherit',
    display: 'block',
    maxLines: 1,
    id: 'l',
    isHidden: false,
  },
];

export const rejected: LinkProps[] = [
  // prettier-ignore
  // @ts-expect-error children (the words) are required
  {href: '/x'},
  // prettier-ignore
  // @ts-expect-error the words are a text slot
  {children: {}},
  // prettier-ignore
  // @ts-expect-error target is web-only
  {children: 'x', target: '_blank'},
  // prettier-ignore
  // @ts-expect-error rel is web-only
  {children: 'x', rel: 'noopener'},
  // prettier-ignore
  // @ts-expect-error download is web-only
  {children: 'x', download: true},
  // prettier-ignore
  // @ts-expect-error referrerPolicy is web-only
  {children: 'x', referrerPolicy: 'no-referrer'},
  // prettier-ignore
  // @ts-expect-error as is web-only
  {children: 'x', as: 'a'},
  // prettier-ignore
  // @ts-expect-error onClick receives no event
  {children: 'x', onClick: (event: {nativeEvent: unknown}) => event},
  // prettier-ignore
  // @ts-expect-error color is a closed set
  {children: 'x', color: 'link'},
  // onPress is the same press as onClick: either name type-checks
  {children: 'x', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {children: 'x', style: {}},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {children: 'x', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop: label names an icon-only link
  {children: 'x', accessibilityLabel: 'x'},
];
