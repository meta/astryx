// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for SearchBar (rn-library.md section 4). No runtime.
import {Animated} from 'react-native';
import type {SearchBarProps} from './SearchBar';

export const accepted: SearchBarProps[] = [
  {placeholder: 'Search', onClick: () => undefined},
  {
    placeholder: 'Search',
    value: '',
    onChange: (_value: string) => undefined,
    onSubmit: (_value: string) => undefined,
    isCollapsed: true,
    collapseEdge: 'start',
    id: 's',
  },
  {placeholder: 'Search', collapseProgress: new Animated.Value(0)},
  {
    placeholder: 'Search',
    value: '',
    onChange: (_value: string) => undefined,
    onCancel: () => undefined,
    autoCapitalize: 'words',
    cancelLabel: 'Done',
    hasAutoFocus: true,
  },
];

export const rejected: SearchBarProps[] = [
  // prettier-ignore
  // @ts-expect-error placeholder is required
  {onClick: () => undefined},
  // prettier-ignore
  // @ts-expect-error collapseEdge is start or end
  {placeholder: 'Search', collapseEdge: 'left'},
  // prettier-ignore
  // @ts-expect-error autoCapitalize is none, words, sentences or characters
  {placeholder: 'Search', value: '', autoCapitalize: 'upper'},
];
