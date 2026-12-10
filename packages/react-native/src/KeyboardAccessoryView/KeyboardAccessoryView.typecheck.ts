// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for KeyboardAccessoryView (rn-library.md section 4). No runtime.
import React from 'react';
import {View} from 'react-native';
import type {KeyboardAccessoryViewProps} from './KeyboardAccessoryView';

const composer = React.createElement(View);

export const accepted: KeyboardAccessoryViewProps[] = [
  {children: composer},
  {
    children: composer,
    restsAboveSafeArea: false,
    id: 'composer-dock',
    isHidden: false,
  },
];

export const rejected: KeyboardAccessoryViewProps[] = [
  // prettier-ignore
  // @ts-expect-error children (the composer) are required
  {restsAboveSafeArea: true},
  // prettier-ignore
  // @ts-expect-error restsAboveSafeArea is a boolean
  {children: composer, restsAboveSafeArea: 'always'},
  // prettier-ignore
  // @ts-expect-error style is not a prop (the frame pads itself; wrap the content for its look)
  {children: composer, style: {}},
  // prettier-ignore
  // @ts-expect-error followsKeyboard is the platform host's prop: the accessory reads the screen's focus itself
  {children: composer, followsKeyboard: false},
];
