// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for AppHeader (rn-library.md section 4). No runtime.
import {Animated} from 'react-native';
import {createChromeScroll} from '../platform/chromeScroll';
import type {AppHeaderProps} from './AppHeader';

const noop = () => undefined;

export const accepted: AppHeaderProps[] = [
  {title: 'Library'},
  {
    title: 'Library',
    variant: 'inline',
    subtitle: '24 files',
    titleMenu: [{label: 'All files'}],
    titleMenuTitle: 'Places',
    titleAccessibilityLabel: 'Library, places',
    leading: [{id: 'back', label: 'Back', icon: 'chevronLeft', onClick: noop}],
    trailing: [{id: 'more', type: 'menu', label: 'More', menu: [{label: 'A'}]}],
    search: {placeholder: 'Search', onPress: noop},
    scrollEdge: 'hard',
    scrollSource: createChromeScroll(),
    placement: 'inline',
    onHeightChange: (_height: number) => undefined,
    id: 'h',
  },
  {
    title: 'Library',
    variant: 'floating',
    controls: [{id: 'f', label: 'Filter', icon: 'funnel', onClick: noop}],
    mark: null,
    scrollY: new Animated.Value(0),
  },
];

export const rejected: AppHeaderProps[] = [
  // prettier-ignore
  // @ts-expect-error title is required
  {variant: 'large'},
  // prettier-ignore
  // @ts-expect-error variant is large, inline or floating
  {title: 'Library', variant: 'medium'},
  // prettier-ignore
  // @ts-expect-error scrollEdge is soft, hard or none
  {title: 'Library', scrollEdge: 'blur'},
];
