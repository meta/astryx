// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Avatar (rn-library.md section 4). No runtime.
import React from 'react';
import type {AvatarProps} from './Avatar';
import {AvatarStatusDot} from './AvatarStatusDot';

export const accepted: AvatarProps[] = [
  {},
  {
    name: 'Jane Doe',
    src: 'https://example.com/a.png',
    fallbackSrc: 'https://example.com/b.png',
    alt: 'Jane',
    size: 'xl',
    shape: 'rounded',
  },
  {
    name: 'Jane Doe',
    tooltip: false,
    href: 'https://example.com',
    onClick: () => undefined,
    id: 'a',
    isHidden: false,
  },
  {
    name: 'Jane Doe',
    tooltip: 'Jane Doe (she/her)',
    status: React.createElement(AvatarStatusDot, {label: 'Online'}),
  },
];

export const pixelSizes: AvatarProps[] = [
  {size: 64},
  {size: 96},
  {size: 16},
  {size: 180},
];

export const rejected: AvatarProps[] = [
  // prettier-ignore
  // @ts-expect-error only core's pixel sizes (16, 20, 24, 32, 36, 40, 48, 60, 64, 72, 96, 128, 144, 180)
  {size: 50},
  // prettier-ignore
  // @ts-expect-error shape is a closed set
  {shape: 'hexagon'},
  // prettier-ignore
  // @ts-expect-error target is web-only (HTML link target)
  {href: 'x', target: '_blank'},
  // prettier-ignore
  // @ts-expect-error rel is web-only (HTML link relationship)
  {href: 'x', rel: 'noopener'},
  // prettier-ignore
  // @ts-expect-error as is web-only (web element choice)
  {href: 'x', as: 'a'},
  // prettier-ignore
  // @ts-expect-error onClick takes no event
  {onClick: (event: string) => event},
  // onPress is the same press as onClick: either name type-checks
  {onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web styling
  {xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is web-only
  {className: 'x'},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {accessibilityLabel: 'x'},
];
