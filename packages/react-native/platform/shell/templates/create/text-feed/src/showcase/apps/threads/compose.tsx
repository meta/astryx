// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The compose sheet's open state, shared app-wide: the Compose tab, a post's Reply and Quote, and a thread page's
 * "Reply to …" bar all open the one sheet (the library BottomSheet, `screens/ComposeSheet`), which sits above the tabs.
 * One modal at a time (rulebook R15): opening it while it is open only changes nothing.
 */
import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import type {ComposeMode} from './store';

interface Composer {
  readonly mode: ComposeMode | null;
  readonly open: (mode: ComposeMode) => void;
  readonly close: () => void;
}

const ComposerContext = createContext<Composer>({
  mode: null,
  open: () => {},
  close: () => {},
});
ComposerContext.displayName = 'TextFeedComposer';

export function ComposerProvider({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  const [mode, setMode] = useState<ComposeMode | null>(null);
  const open = useCallback(
    (next: ComposeMode) => setMode(current => current ?? next),
    [],
  );
  const close = useCallback(() => setMode(null), []);
  const value = useMemo(() => ({mode, open, close}), [mode, open, close]);
  return (
    <ComposerContext.Provider value={value}>
      {children}
    </ComposerContext.Provider>
  );
}

export function useComposer(): Composer {
  return useContext(ComposerContext);
}
