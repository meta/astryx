// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * AppHeader as the library's own callers hand it data: the router's drawn header and a screen's bar pass the bar's
 * items, a search description, the title menu's separate title, the collapsed title menu and the scroll to follow,
 * which the header reads beside its content props. Not an app API (apps pass elements: `startContent`, `endContent`,
 * `search`, `collapseWith`); no entry exports it.
 */
import type * as React from 'react';
import type {Animated} from 'react-native';
import type {BarButtonItem} from '../../BarButton/internal/props';
import type {DropdownMenuOption} from '../../DropdownMenu/DropdownMenu.contract';
import type {ChromeScroll} from '../../platform/chromeScroll';
import type {AppHeaderProps} from '../AppHeader';
import type {HeaderSearchData} from './search';

export type AppHeaderInternalProps = Omit<
  AppHeaderProps,
  'search' | 'controls' | 'variant'
> & {
  /** Also `large` / `inline`: the router's drawn header names the title display mode this way. */
  variant?: NonNullable<AppHeaderProps['variant']> | 'large' | 'inline';
  leading?: BarButtonItem[];
  trailing?: BarButtonItem[];
  controls?: React.ReactNode | BarButtonItem[];
  mark?: React.ReactNode;
  titleMenuTitle?: string;
  collapsedTitleMenu?: DropdownMenuOption[];
  scrollSource?: ChromeScroll;
  scrollY?: Animated.Value;
  search?: React.ReactElement | HeaderSearchData;
};
