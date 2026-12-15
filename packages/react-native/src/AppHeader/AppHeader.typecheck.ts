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
    titleDisplayMode: 'inline',
    subtitle: '24 files',
    titleMenu: [{label: 'All files'}],
    titleAccessibilityLabel: 'Library, places',
    scrollEdge: 'hard',
    placement: 'inline',
    onHeightChange: (_height: number) => undefined,
    id: 'h',
  },
  {
    title: 'Library',
    variant: 'floating',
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
