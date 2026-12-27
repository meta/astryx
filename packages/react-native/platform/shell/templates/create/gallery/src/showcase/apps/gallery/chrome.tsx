// Copyright (c) Meta Platforms, Inc. and affiliates.

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  InsetsProvider,
  LayerProvider,
  useChromeInsets,
  useInsets,
} from '@astryxdesign/react-native';
import {TabBarChromeHost} from '../../shared/tabBarChrome';

const TOAST = {position: 'bottom'} as const;

/** The longest a reserved tab bar waits for the re-shown bar's report (a bar that never comes back gives it up). */
export const TAB_BAR_RESERVE_MS = 1000;

const ReserveTabBarContext = createContext<() => void>(() => {});
ReserveTabBarContext.displayName = 'GalleryReserveTabBar';

/**
 * Keeps the tab bar's last reported height in the bottom chrome until the bar reports again: call it in the same tick
 * as the change that shows a hidden bar (its height reaches the chrome only once the shown bar is laid out, a frame or
 * two later). A no-op outside the Gallery's chrome.
 */
export function useReserveGalleryTabBar(): () => void {
  return useContext(ReserveTabBarContext);
}

function Chrome({
  children,
  tabBar,
}: {
  children: React.ReactNode;
  tabBar: number;
}): React.JSX.Element {
  const insets = useInsets();
  const parent = useChromeInsets();
  const last = useRef(0);
  useEffect(() => {
    if (tabBar > 0) {
      last.current = tabBar;
    }
  }, [tabBar]);
  const [reserved, setReserved] = useState(0);
  const reserve = useCallback(() => setReserved(last.current), []);
  useEffect(() => {
    if (reserved === 0) {
      return undefined;
    }
    if (tabBar > 0) {
      setReserved(0);
      return undefined;
    }
    const timer = setTimeout(() => setReserved(0), TAB_BAR_RESERVE_MS);
    return () => clearTimeout(timer);
  }, [reserved, tabBar]);
  const bar = tabBar > 0 ? tabBar : reserved;
  const chrome = useMemo(
    () => ({...parent, bottom: (parent.bottom ?? 0) + bar}),
    [parent, bar],
  );
  return (
    <InsetsProvider insets={insets} chrome={chrome}>
      {/* Centred at the bottom, as Photos' and Material's undo toasts sit. */}
      <LayerProvider toast={TOAST}>
        <ReserveTabBarContext.Provider value={reserve}>
          {children}
        </ReserveTabBarContext.Provider>
      </LayerProvider>
    </InsetsProvider>
  );
}

export function GalleryChrome({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <TabBarChromeHost>
      {tabBar => <Chrome tabBar={tabBar}>{children}</Chrome>}
    </TabBarChromeHost>
  );
}
