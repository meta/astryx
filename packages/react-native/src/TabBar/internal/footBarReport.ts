// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Where a bar laid over the foot of a set of screens reports its measured height (a drawn tab bar: `TabBar` with
 * `placement="screen"`, floating at the bottom with its own foot clear of the home indicator). The bar is absolutely
 * positioned, so its container measures 0; the router's drawn tabs view provides this report and passes the height to
 * every tab screen's insets (`useScreenInsets().bottom`, `useTabBarHeight()`, `ScreenScroll`), nested stacks included.
 * Outside such a view there is nowhere to report: the bar reports nothing. `null` withdraws the report (the bar left).
 * One floating bar per tabs view: a second one's reports (and its withdrawal) replace the first's.
 */
import {createContext} from 'react';

export const FootBarReportContext = createContext<
  ((height: number | null) => void) | null
>(null);

/**
 * Where that bar reports whether hide-on-scroll has slid it wholly away (Android's drawn bar). The height report keeps
 * the bar's full height, so the screens' insets do not jump while it slides. The drawn tabs view passes this report to
 * the screens as the bar's height on screen. `useTabBarHeight()` follows it. `false` when the bar leaves.
 */
export const FootBarAwayContext = createContext<
  ((isAway: boolean) => void) | null
>(null);
