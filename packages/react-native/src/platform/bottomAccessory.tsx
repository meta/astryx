// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/platform/bottomAccessory.ts
 * @input The window frames of docked bottom accessories (ChatLayout's composer dock), measured by the library itself
 * @output `BottomAccessoryProvider` (a host scope), `useBottomAccessoryTop()` (the highest accessory's top edge in window
 *   coordinates, or null), `useBottomAccessoryReport()` (what a docking library component spreads on its dock) and
 *   `useBottomAccessoryTopReport(top)` (a component that knows its resting top: InlineSheet)
 * @position Library addition (Showcase nub): a host's floating control keeps above a docked composer as it
 *   keeps above the keyboard, so a Chat thread's quoted reply that grows the composer past the nub's reserved
 *   bottom band does not leave the nub on the quote's ×.
 *
 * The keyboard is a frame the system reports; a composer docked on it (or on the home indicator) is the input accessory
 * the system does not report. Library components that dock a bar at the bottom report their own measured top here, so
 * a host overlay can read it like the keyboard's frame. No app code is involved and nothing an app passes can move a
 * host control: only the library's docking components report, inside a scope the host opens. Outside a provider
 * reporting does nothing and the top is null.
 *
 * Limits (lab): a docked accessory on a screen still mounted under a pushed one keeps reporting (the host
 * control then rests higher than needed there); a frame is re-measured on its own layout changes, not when an ancestor
 * moves it (a push animation).
 */
import React from 'react';
import type {HostInstance, LayoutChangeEvent} from 'react-native';

export interface BottomAccessoryStore {
  /** Sets (a number) or clears (null) accessory `id`'s top edge in window coordinates. */
  report(id: number, top: number | null): void;
  /** The highest reported top, or null with none. */
  top(): number | null;
  subscribe(listener: () => void): () => void;
}

export function createBottomAccessoryStore(): BottomAccessoryStore {
  const tops = new Map<number, number>();
  const listeners = new Set<() => void>();
  let highest: number | null = null;
  const recompute = () => {
    let next: number | null = null;
    tops.forEach(value => {
      if (next === null || value < next) {
        next = value;
      }
    });
    if (next === highest) {
      return;
    }
    highest = next;
    listeners.forEach(listener => listener());
  };
  return {
    report(id, top) {
      if (top === null || !Number.isFinite(top)) {
        tops.delete(id);
      } else {
        tops.set(id, Math.round(top));
      }
      recompute();
    },
    top: () => highest,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

const BottomAccessoryContext = React.createContext<BottomAccessoryStore | null>(
  null,
);

/** A host scope: docked accessories inside report here; a host control inside reads `useBottomAccessoryTop()`. */
export function BottomAccessoryProvider({
  children,
}: {
  children?: React.ReactNode;
}): React.JSX.Element {
  const [store] = React.useState(createBottomAccessoryStore);
  return (
    <BottomAccessoryContext.Provider value={store}>
      {children}
    </BottomAccessoryContext.Provider>
  );
}

const NONE = () => () => undefined;
const NULL_TOP = () => null;

/** The highest docked accessory's top in window coordinates inside the nearest provider, or null (none, or no provider). */
export function useBottomAccessoryTop(): number | null {
  const store = React.useContext(BottomAccessoryContext);
  return React.useSyncExternalStore(
    store ? store.subscribe : NONE,
    store ? store.top : NULL_TOP,
    store ? store.top : NULL_TOP,
  );
}

let nextId = 1;

/**
 * For a docking library component: spread `ref` and `onLayout` on the dock's host view. It measures the dock in the
 * window on each layout and reports its top while mounted; `isDocked` false clears it. Inert outside a provider.
 */
export function useBottomAccessoryReport(isDocked: boolean = true): {
  ref: React.RefObject<HostInstance | null>;
  onLayout: (event?: LayoutChangeEvent) => void;
} {
  const store = React.useContext(BottomAccessoryContext);
  const ref = React.useRef<HostInstance | null>(null);
  const [id] = React.useState(() => nextId++);
  const onLayout = React.useCallback(() => {
    if (!store) {
      return;
    }
    if (!isDocked) {
      store.report(id, null);
      return;
    }
    ref.current?.measureInWindow((_x, y, width, height) =>
      store.report(id, width > 0 && height > 0 ? y : null),
    );
  }, [store, id, isDocked]);
  React.useEffect(() => {
    if (!store) {
      return undefined;
    }
    if (!isDocked) {
      store.report(id, null);
    }
    return () => store.report(id, null);
  }, [store, id, isDocked]);
  return {ref, onLayout};
}

/**
 * For a library component that knows its own resting top (InlineSheet: its container's bottom minus its resting
 * height): reports `top` in window coordinates, or null (off screen, not resting there), while mounted. A host control
 * then keeps above it as above a docked composer. It is the resting top, not the live position during a drag (a dock
 * that should ride a drag needs a live, native-driven channel). Inert outside a provider.
 */
export function useBottomAccessoryTopReport(top: number | null): void {
  const store = React.useContext(BottomAccessoryContext);
  const [id] = React.useState(() => nextId++);
  React.useEffect(() => {
    store?.report(id, top);
  }, [store, id, top]);
  React.useEffect(() => () => store?.report(id, null), [store, id]);
}
