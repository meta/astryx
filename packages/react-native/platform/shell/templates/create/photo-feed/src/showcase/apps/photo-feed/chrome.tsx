// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The app's chrome providers: the insets the enclosing screen provides (on iOS the Astryx router re-provides them
 * per screen), its own layer host, and a one-line notice helper
 * that shows the library's Toast ("Link copied", "Your post is shared").
 */
import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import {
  InsetsProvider,
  LayerProvider,
  Toast,
  useChromeInsets,
  useInsets,
} from '@astryxdesign/react-native';
import {TabBarChromeHost} from '../../shared/tabBarChrome';

interface Notices {
  notify: (message: string) => void;
}

const NoticeContext = createContext<Notices>({notify: () => {}});
NoticeContext.displayName = 'PhotoFeedNotices';

export function useNotify(): (message: string) => void {
  return useContext(NoticeContext).notify;
}

function NoticeHost({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  const [notice, setNotice] = useState<{id: number; message: string} | null>(
    null,
  );
  const notify = useCallback(
    (message: string) =>
      setNotice(current => ({id: (current?.id ?? 0) + 1, message})),
    [],
  );
  const value = useMemo(() => ({notify}), [notify]);
  return (
    <NoticeContext.Provider value={value}>
      {children}
      {notice ? (
        <Toast
          key={notice.id}
          id="photo-notice"
          uniqueID="photo-notice"
          collisionBehavior="overwrite"
          body={notice.message}
          onDismiss={() => setNotice(null)}
        />
      ) : null}
    </NoticeContext.Provider>
  );
}

function Chrome({
  children,
  tabBar,
}: {
  children: React.ReactNode;
  tabBar: number;
}): React.JSX.Element {
  // iOS (Astryx router): the enclosing screen provides the window insets and the chrome beyond them; the app's own tab
  // bar (reported by its tabs) joins that chrome so root layers such as the toast clear it.
  const insets = useInsets();
  const parent = useChromeInsets();
  const chrome = useMemo(
    () => ({...parent, bottom: (parent.bottom ?? 0) + tabBar}),
    [parent, tabBar],
  );
  return (
    <InsetsProvider insets={insets} chrome={chrome}>
      <LayerProvider>
        <NoticeHost>{children}</NoticeHost>
      </LayerProvider>
    </InsetsProvider>
  );
}

export function PhotoChrome({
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
