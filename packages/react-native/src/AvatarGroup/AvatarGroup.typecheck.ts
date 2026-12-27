// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for AvatarGroup (rn-library.md section 4). No runtime.
import React from 'react';
import {Avatar} from '../Avatar/Avatar';
import type {AvatarGroupProps} from './AvatarGroup';

const child = React.createElement(Avatar, {name: 'Ada'});

export const accepted: AvatarGroupProps[] = [
  {children: child},
  {
    children: [child, child],
    size: 'xsm',
    shape: 'square',
    id: 'g',
    isHidden: false,
  },
];

export const pixelSizes: AvatarGroupProps[] = [{children: child, size: 64}];

export const rejected: AvatarGroupProps[] = [
  // prettier-ignore
  // @ts-expect-error children are required
  {size: 'md'},
  // prettier-ignore
  // @ts-expect-error only core's pixel sizes
  {children: child, size: 50},
  // prettier-ignore
  // @ts-expect-error shape is a closed set
  {children: child, shape: 'oval'},
  // prettier-ignore
  // @ts-expect-error data-testid is web-only; the base id is the test selector
  {children: child, 'data-testid': 'x'},
  // prettier-ignore
  // @ts-expect-error ref is web-only (no component forwards a ref except input fields)
  {children: child, ref: null},
  // prettier-ignore
  // @ts-expect-error xstyle is web styling
  {children: child, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {children: child, style: {}},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {children: child, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {children: child, accessibilityLabel: 'x'},
];
