// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TabBar as the library's own callers hand it data: the router's drawn tab bar passes the tabs as data (`items`), the
 * selected tab's key and the press, which the bar reads beside its children. Not an app API (apps pass `<TabBarItem>`
 * children with `value` / `onChange`); no entry exports it.
 */
import type {TabBarItemData} from '../TabBar.contract';
import type {TabBarProps} from '../TabBar';

export type TabBarInternalProps = TabBarProps & {
  items?: TabBarItemData[];
  selectedKey?: string;
  onSelect?: (key: string) => void;
};
