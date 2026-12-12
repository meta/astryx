// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The app's chrome providers: the insets the enclosing screen provides (on iOS the Astryx router re-provides them per
 * screen), its own layer host, a one-line notice helper that shows the
 * library's Toast ("Link copied") and the share sheet's open state (one share sheet for the whole app, rulebook R15:
 * one modal at a time).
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
NoticeContext.displayName = 'SocialFeedNotices';

export function useNotify(): (message: string) => void {
  return useContext(NoticeContext).notify;
}

interface ShareState {
  /** The post being shared, or null while the sheet is closed. */
  postId: string | null;
  openShare: (postId: string) => void;
  closeShare: () => void;
}

const ShareContext = createContext<ShareState>({
  postId: null,
  openShare: () => {},
  closeShare: () => {},
});
ShareContext.displayName = 'SocialFeedShare';

export function useShare(): ShareState {
  return useContext(ShareContext);
}

/**
 * The notice stays mounted until its exit has finished (`onHide`), so the card fades out rather than vanishing; nothing
 * else needs to happen when it is dismissed.
 */
const keepUntilHidden = (): void => {};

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
          id="social-notice"
          uniqueID="social-notice"
          collisionBehavior="overwrite"
          body={notice.message}
          onDismiss={keepUntilHidden}
          onHide={() => setNotice(null)}
        />
      ) : null}
    </NoticeContext.Provider>
  );
}

function ShareHost({children}: {children: React.ReactNode}): React.JSX.Element {
  const [postId, setPostId] = useState<string | null>(null);
  const openShare = useCallback((id: string) => setPostId(id), []);
  const closeShare = useCallback(() => setPostId(null), []);
  const value = useMemo(
    () => ({postId, openShare, closeShare}),
    [postId, openShare, closeShare],
  );
  return (
    <ShareContext.Provider value={value}>{children}</ShareContext.Provider>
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
        <NoticeHost>
          <ShareHost>{children}</ShareHost>
        </NoticeHost>
      </LayerProvider>
    </InsetsProvider>
  );
}

export function SocialChrome({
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
