// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Layer/internal/announceRegion.tsx
 * @input The words of an `assertive` announcement on Android (from src/internal/a11y.ts)
 * @output `AnnounceRegion`: an assertive live region each LayerProvider mounts on Android (a one-point View with
 *   `accessibilityLiveRegion="assertive"` whose accessibility label is the words); `AnnounceDepthContext`; `writeAssertive(message)`, which puts
 *   the words in the region of the deepest, most recently mounted provider and says whether a region took them
 * @position Android only. React Native sends an Android announcement as one queued event and drops the queue option,
 *   so TalkBack speaks an `assertive` message after its current speech. A change in an assertive live region makes
 *   TalkBack stop that speech and read the region's words. Core writes to its own assertive region the same way.
 *   The region stays mounted, so a change is a change of words in a region that is already in the tree. Each message
 *   first clears the region and writes its words on the next frame, so the same words again are a change. Messages
 *   of one frame are joined, in order, and an identical repeat is kept once. The words are cleared CLEAR_DELAY_MS
 *   after the last message, so a swipe through the screen later does not find stale words.
 * Routing: a LayerProvider inside a modal window (ModalWindow, a sheet's window) is deeper than the page's, so the
 *   window on top takes the words; between providers at one depth the most recently mounted one does.
 */
import React from 'react';
import {Platform, StyleSheet, View} from 'react-native';

const CLEAR_DELAY_MS = 2000;

/** How many LayerProviders enclose a subtree (0 outside any); each provider gives its children and layers one more. */
export const AnnounceDepthContext = React.createContext(0);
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
  clearTimer = setTimeout(() => {
    clearTimer = null;
    written?.write('');
    written = null;
  }, CLEAR_DELAY_MS);
}

/**
 * Puts `message` in the current assertive region (Android). Returns false when no region is mounted, so the caller
 * speaks it another way.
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

/**
 * The assertive live region of one LayerProvider, `depth` providers deep (rendered on Android only; nothing
 * elsewhere).
 */
export function AnnounceRegion({
  depth,
}: {
  depth: number;
}): React.JSX.Element | null {
  const isAndroid = Platform.select({android: true, default: false});
  const [words, setWords] = React.useState('');
  React.useEffect(() => {
    if (!isAndroid) {
      return undefined;
    }
    mountOrder += 1;
    const region: Region = {depth, order: mountOrder, write: setWords};
    regions.add(region);
    return () => {
      regions.delete(region);
      if (written === region) {
        written = null;
      }
    };
  }, [isAndroid, depth]);
  if (!isAndroid) {
    return null;
  }
  // The words are the region's own label: TalkBack reads a live region's children only when they are visible to the
  // user, which a clipped text is not. `collapsable={false}`: a View with no paint of its own is otherwise left out
  // of the native tree, and the live region with it.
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

// One point at the provider's top start corner: TalkBack reads a live region only while it is on screen.
const styles = StyleSheet.create({
  region: {
    position: 'absolute',
    top: 0,
    start: 0,
    width: 1,
    height: 1,
  },
});
