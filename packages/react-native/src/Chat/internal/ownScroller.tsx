// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Makes a FlatList its own scroller wherever it sits. React Native treats a vertical list rendered inside another
 * vertical VirtualizedList (a doc page of sections, a settings list with an inline transcript) as a NESTED child: it
 * computes the child's render window from the parent's scroll metrics and hands the child the parent's scroll events
 * as its own — right for a list that scrolls with the page, wrong for one that scrolls itself: a transcript resting
 * at its end renders the rows at the top of its content for a viewport at the end (nothing visible), and reads the
 * page's rest offset as its own. What React Native's Modal does for the lists inside it, both halves: the list
 * context reset (`VirtualizedListContextResetter`: no parent list, so the window and the events are the list's own)
 * and the scroll-view context reset (`ScrollView.Context` null: no "nested inside a plain ScrollView of the same
 * orientation" error in development).
 */
import * as React from 'react';
import {ScrollView, VirtualizedList} from 'react-native';

// The resetter is an export of React Native's own list package (a dependency React Native pins to its version; an
// optional peer here at that version — only react and react-native are required peers, and React Native installs it);
// the package's exports sit on its default export (lazy getters) and carry no TypeScript declaration. Resolved at the
// FIRST RENDER, not at module load: at load, a module graph still initialising can hand back a partial module (an
// export read as undefined), which would leave the reset silently off for the whole session.
type Resetter = React.ComponentType<{children: React.ReactNode}>;
type ListsPackage = {
  VirtualizedListContextResetter?: Resetter;
  VirtualizedList?: unknown;
};
// A found resetter is kept; a miss is re-tried at the next render (the very state this guards against is transient),
// and warned about once per session.
let found: Resetter | null = null;
let warned = false;
function resolve(): Resetter | null {
  if (found !== null) {
    return found;
  }
  let lists: ListsPackage | null = null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const required = require('@react-native/virtualized-lists') as {
      default?: ListsPackage;
    } & ListsPackage;
    lists = required.default ?? required;
  } catch {
    lists = null;
  }
  const resetter =
    typeof lists?.VirtualizedListContextResetter === 'function'
      ? lists.VirtualizedListContextResetter
      : null;
  // The reset works only on the module instance React Native's FlatList uses: a second copy of the package (a stray
  // install) would make it a silent no-op.
  const sameInstance =
    lists !== null && lists.VirtualizedList === (VirtualizedList as unknown);
  if (resetter !== null && sameInstance) {
    found = resetter;
  }
  // Warned once, in development (`__DEV__` is read guarded: the module also loads in plain Node, where the bundler's
  // global does not exist).
  if (
    !warned &&
    (resetter === null || !sameInstance) &&
    typeof __DEV__ !== 'undefined' &&
    __DEV__
  ) {
    warned = true;
    console.warn(
      '@astryxdesign/react-native: @react-native/virtualized-lists is missing or duplicated; a ChatMessageList inside another list will not render as its own scroller. Install the version React Native depends on, once.',
    );
  }
  return resetter;
}

export function OwnScroller({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  const Resetter = resolve();
  // Read at render, as the resetter is: React Native's root exports are lazy getters too.
  const ScrollViewContext = ScrollView.Context;
  const content = (
    <ScrollViewContext.Provider value={null}>
      {children}
    </ScrollViewContext.Provider>
  );
  return Resetter ? <Resetter>{content}</Resetter> : content;
}

/** Test seam: forgets the resolution and the warning, so a test can stage the package's shape before a render. */
export function resetOwnScrollerForTests(): void {
  found = null;
  warned = false;
}
