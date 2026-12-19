// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Layer/internal/announceRegion.tsx
 * @input The words of an `assertive` announcement on Android (from src/internal/a11y.ts)
 * @output `AnnounceWindow` (an assertive live region beside its children, on Android only) and `writeAssertive`
 * @position A window's announcement channel on Android. React Native's Android announcement drops the queue option, so
 *   TalkBack queues it. A change in an assertive live region stops TalkBack's current speech instead. LayerProvider and
 *   each Android window that has no LayerProvider (Lightbox, the AppShell drawer) wrap their content in one.
 * Routing: the deepest window takes the words; between windows at one depth, the one mounted last does.
 */
import React from 'react';
import {Platform, StyleSheet, View} from 'react-native';

const CLEAR_DELAY_MS = 2000;

const AnnounceDepthContext = React.createContext(0);
AnnounceDepthContext.displayName = 'AstryxAnnounceDepthContext';

interface Region {
  readonly depth: number;
  readonly order: number;
  readonly write: (text: string) => void;
}

const regions = new Set<Region>();
let mountOrder = 0;
let pending: string[] = [];
let frame: number | null = null;
let clearTimer: ReturnType<typeof setTimeout> | null = null;
let written: Region | null = null;

function currentRegion(): Region | null {
  let best: Region | null = null;
  for (const region of regions) {
    if (
      best === null ||
      region.depth > best.depth ||
      (region.depth === best.depth && region.order > best.order)
    ) {
      best = region;
    }
  }
  return best;
}

function scheduleClear(): void {
  if (clearTimer !== null) {
    clearTimeout(clearTimer);
  }
  // Empties the region after the last message, so a later swipe through the screen does not find old words.
  clearTimer = setTimeout(() => {
    clearTimer = null;
    written?.write('');
    written = null;
  }, CLEAR_DELAY_MS);
}

/**
 * Puts `message` in the current window's region. Returns false when no region is mounted, so the caller speaks it
 * another way.
 */
export function writeAssertive(message: string): boolean {
  const target = currentRegion();
  if (target === null) {
    return false;
  }
  if (!pending.includes(message)) {
    pending.push(message);
  }
  if (frame === null) {
    // Clear now and write on the next frame: the same words again are then a change that TalkBack reads.
    if (written !== null && written !== target) {
      written.write('');
    }
    target.write('');
    written = target;
    frame = requestAnimationFrame(() => {
      frame = null;
      const text = pending.join(' ');
      pending = [];
      const region = currentRegion();
      if (region !== null) {
        region.write(text);
        written = region;
      }
    });
  }
  scheduleClear();
  return true;
}

function AnnounceRegion({depth}: {depth: number}): React.JSX.Element {
  const [words, setWords] = React.useState('');
  React.useEffect(() => {
    mountOrder += 1;
    const region: Region = {depth, order: mountOrder, write: setWords};
    regions.add(region);
    return () => {
      regions.delete(region);
      if (written === region) {
        written = null;
      }
    };
  }, [depth]);
  // TalkBack reads a live region's children only when they are visible, so the words are the region's own label.
  // `collapsable={false}` keeps a View with no paint in the native tree.
  return (
    <View
      accessibilityLabel={words === '' ? undefined : words}
      accessibilityLiveRegion="assertive"
      collapsable={false}
      pointerEvents="none"
      style={styles.region}
      testID="astryx-announce-assertive"
    />
  );
}

/** `children` one window deeper, and on Android the window's assertive region after them. */
export function AnnounceWindow({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  const depth = React.useContext(AnnounceDepthContext) + 1;
  const isAndroid = Platform.select({android: true, default: false});
  return (
    <AnnounceDepthContext.Provider value={depth}>
      {children}
      {isAndroid ? <AnnounceRegion depth={depth} /> : null}
    </AnnounceDepthContext.Provider>
  );
}

// One point at the parent's top start corner: TalkBack reads a live region only while it is on screen.
const styles = StyleSheet.create({
  region: {
    position: 'absolute',
    top: 0,
    start: 0,
    width: 1,
    height: 1,
  },
});
