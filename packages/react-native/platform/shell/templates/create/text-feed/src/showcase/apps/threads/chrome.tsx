// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The app's chrome providers: the insets the enclosing screen provides (on iOS the Astryx router re-provides them
 * per screen), its own layer host (menus, the compose sheet), and
 * a one-line notice helper that shows the library's Toast ("Link copied", "Posted"). A notice may carry one action
 * (rulebook R38: never the only path — every notice's action is also reachable in the main UI).
 */
import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import {
  Button,
  InsetsProvider,
  LayerProvider,
  Toast,
  useChromeInsets,
  useInsets,
} from '@astryxdesign/react-native';
import {TabBarChromeHost} from '../../shared/tabBarChrome';

export interface NoticeAction {
  readonly label: string;
  readonly onPress: () => void;
}

type Notify = (message: string, action?: NoticeAction) => void;

const NoticeContext = createContext<{notify: Notify}>({notify: () => {}});
NoticeContext.displayName = 'TextFeedNotices';

export function useNotify(): Notify {
  return useContext(NoticeContext).notify;
}

function NoticeHost({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  const [notice, setNotice] = useState<{
    id: number;
    message: string;
    action?: NoticeAction;
  } | null>(null);
  const notify = useCallback<Notify>(
    (message, action) =>
      setNotice(current => ({
        id: (current?.id ?? 0) + 1,
        message,
        ...(action ? {action} : null),
      })),
    [],
  );
  const value = useMemo(() => ({notify}), [notify]);
  return (
    <NoticeContext.Provider value={value}>
      {children}
      {notice ? (
        <Toast
          key={notice.id}
          id="threads-notice"
          uniqueID="threads-notice"
          collisionBehavior="overwrite"
          body={notice.message}
          {...(notice.action
            ? {
                endContent: (
                  <Button
                    label={notice.action.label}
                    variant="secondary"
                    size="sm"
                    id="threads-notice-action"
                    onClick={() => {
                      notice.action?.onPress();
                      setNotice(null);
                    }}
                  />
                ),
              }
            : null)}
          // Cleared once the card has left (onHide), so its exit fade plays; clearing in onDismiss would remove it at once.
          onDismiss={() => undefined}
          onHide={() =>
            setNotice(current => (current?.id === notice.id ? null : current))
          }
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

export function TextFeedChrome({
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
