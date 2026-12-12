// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The app's chrome providers: the insets the enclosing screen provides (on iOS the Astryx router re-provides them per
 * screen), plus the mini player's clearance,
 * its own layer host, a one-line notice helper that shows the library's Toast ("Link copied", "Saved to Watch later")
 * with an optional action (Undo), and the mini player's clearance (how much room the docked mini player takes at the
 * bottom, so lists end above it).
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

interface NoticeAction {
  readonly label: string;
  readonly onPress: () => void;
}

type Notify = (message: string, action?: NoticeAction) => void;

const NoticeContext = createContext<Notify>(() => {});
NoticeContext.displayName = 'VideoNotices';

export function useNotify(): Notify {
  return useContext(NoticeContext);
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
  return (
    <NoticeContext.Provider value={notify}>
      {children}
      {notice ? (
        <Toast
          key={notice.id}
          id="video-notice"
          uniqueID="video-notice"
          collisionBehavior="overwrite"
          body={notice.message}
          endContent={
            notice.action ? (
              <Button
                label={notice.action.label}
                variant="ghost"
                size="sm"
                onClick={() => {
                  notice.action?.onPress();
                  setNotice(null);
                }}
                id="video-notice-action"
              />
            ) : undefined
          }
          onDismiss={() => setNotice(null)}
        />
      ) : null}
    </NoticeContext.Provider>
  );
}

/** The docked mini player's height above the bottom safe area (0 while it is not shown). */
interface MiniClearance {
  readonly clearance: number;
  readonly setClearance: (height: number) => void;
}
const MiniClearanceContext = createContext<MiniClearance>({
  clearance: 0,
  setClearance: () => {},
});
MiniClearanceContext.displayName = 'VideoMiniClearance';

export function useMiniClearance(): MiniClearance {
  return useContext(MiniClearanceContext);
}

function Chrome({children}: {children: React.ReactNode}): React.JSX.Element {
  // iOS (Astryx router): the enclosing screen already provides the window insets and the chrome beyond them.
  const insets = useInsets();
  const chrome = useChromeInsets();
  const [clearance, setClearance] = useState(0);
  const mini = useMemo(() => ({clearance, setClearance}), [clearance]);
  return (
    <InsetsProvider
      insets={insets}
      chrome={{...chrome, bottom: (chrome.bottom ?? 0) + clearance}}>
      <LayerProvider>
        <MiniClearanceContext.Provider value={mini}>
          <NoticeHost>{children}</NoticeHost>
        </MiniClearanceContext.Provider>
      </LayerProvider>
    </InsetsProvider>
  );
}

export function VideoChrome({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return <Chrome>{children}</Chrome>;
}
