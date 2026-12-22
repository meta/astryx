// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The open-sheet stack (core BottomSheet "Stacking") and the replace handoff (core "Replacing a sheet"): every open
 * scrim sheet in open order, bottom first, drawn and native alike. Only the bottom sheet paints the scrim (a stack never
 * darkens per level); covered sheets recede by their depth from the top. A sheet reopened comes back on top. Module
 * state shared by every BottomSheet in the JS context; not exported. No-scrim sheets never join it (core).
 *
 * Replace (core bottomSheetStack.ts): when exactly one sheet closes and exactly one opens in the same update, and the
 * closing sheet was the top of the stack, the opening sheet replaces it instead of the close and the open running as
 * two motions. The replaced sheet is retained: it keeps its place (and the scrim, if it owns it) beneath the replacer,
 * is inert and hidden from assistive technology, and its exit does not run. The replacer rises above it; a taller
 * retained sheet moves down to meet the replacer's top edge at the same time (`aligning`); once both motions have
 * finished the retained sheet fades out (`fading`). It then stays retained, faded and holding its place and the scrim,
 * until its replacer closes without being replaced itself (the flow closes: the stack releases it and it leaves with
 * the replacer) or it opens again (Back: its retention ends, nothing new is retained, and it comes forward as the
 * replacer leaves). Core ends a replace after the fade; holding the sheet is the platform's need: on iOS a Modal (the
 * drawn sheet) or a presented sheet (the native one) presented over another is dismissed with the one beneath, so the
 * retained sheet must outlive its replacer. The replacer takes over the replaced sheet's opener, so focus returns to
 * the flow's opener when the flow closes.
 * Divergence: core also requires the move to come from inside the closing sheet (its last press); React Native has no
 * DOM containment to test, so any one-close-one-open update with the top sheet closing pairs.
 */
import React from 'react';

let order: readonly string[] = [];
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of [...listeners]) {
    listener();
  }
}

export type ReplacePhase = 'covered' | 'aligning' | 'fading';

export interface RetainedSheet {
  /** The sheet that replaced this one. */
  readonly replacer: string;
  readonly phase: ReplacePhase;
  /** How far the retained sheet moves down to meet the replacer's top edge (dp; 0 when it is not taller). */
  readonly offset: number;
  readonly isEntered: boolean;
  readonly isAligned: boolean;
}

let retained: ReadonlyMap<string, RetainedSheet> = new Map();
const openSheets = new Set<string>();
const visibleHeights = new Map<string, number>();
const openers = new Map<string, unknown>();

interface Batch {
  readonly top: string | undefined;
  readonly closed: string[];
  readonly opened: string[];
  pair: string | null;
}
let batch: Batch | null = null;

function setRetained(next: Map<string, RetainedSheet>): void {
  retained = next;
  emit();
}

function updateRetained(
  key: string,
  change: (entry: RetainedSheet) => RetainedSheet,
): void {
  const entry = retained.get(key);
  if (!entry) {
    return;
  }
  const next = change(entry);
  const phase: ReplacePhase =
    next.isEntered && next.isAligned ? 'fading' : next.phase;
  setRetained(new Map(retained).set(key, {...next, phase}));
}

/** Retained sheets whose replacer is neither open nor retained itself are released (the flow closed). */
function releaseOrphans(): void {
  const next = new Map(retained);
  // A chain (A replaced by B, B by C) releases from the top down once C closes.
  for (let changed = true; changed;) {
    changed = false;
    for (const [key, entry] of next) {
      if (!openSheets.has(entry.replacer) && !next.has(entry.replacer)) {
        next.delete(key);
        changed = true;
      }
    }
  }
  if (next.size !== retained.size) {
    setRetained(next);
  }
}

function resolveBatch(current: Batch): void {
  if (
    current.closed.length === 1 &&
    current.opened.length === 1 &&
    current.pair === null
  ) {
    const [replaced] = current.closed as [string];
    const [replacer] = current.opened as [string];
    if (current.top !== replaced) {
      return;
    }
    // Back to a sheet still retained beneath the closing one: it comes forward; nothing new is retained.
    if (retained.get(replacer)?.replacer === replaced) {
      const next = new Map(retained);
      next.delete(replacer);
      setRetained(next);
      current.pair = replacer;
      return;
    }
    if (openers.has(replaced)) {
      openers.set(replacer, openers.get(replaced));
    }
    current.pair = replaced;
    setRetained(
      new Map(retained).set(replaced, {
        replacer,
        phase: 'covered',
        offset: 0,
        isEntered: false,
        isAligned: false,
      }),
    );
  } else if (
    current.pair !== null &&
    (current.closed.length > 1 || current.opened.length > 1)
  ) {
    // More than one sheet moved in this update: not a replace after all (core: exactly one close and one open).
    const next = new Map(retained);
    next.delete(current.pair);
    current.pair = null;
    setRetained(next);
  }
}

/**
 * A modal sheet's open state changed (from a layout effect, so every sheet of one update reports before paint and
 * before the stack's passive effects run).
 */
export function noteSheetOpenChange(key: string, isOpen: boolean): void {
  if (isOpen) {
    openSheets.add(key);
  } else {
    openSheets.delete(key);
  }
  batch ??= {top: order[order.length - 1], closed: [], opened: [], pair: null};
  (isOpen ? batch.opened : batch.closed).push(key);
  resolveBatch(batch);
}

/**
 * The update that reported open changes has committed (a passive effect: it runs after every layout effect of that
 * commit): the batch ends, and sheets whose replacer has gone are released.
 */
export function endSheetBatch(): void {
  if (batch === null) {
    return;
  }
  batch = null;
  releaseOrphans();
}

/** The replacer has finished rising (drawn) or been presented (native). */
export function reportReplacerEntered(replacer: string): void {
  for (const [key, entry] of retained) {
    if (entry.replacer === replacer && !entry.isEntered) {
      updateRetained(key, value => ({...value, isEntered: true}));
    }
  }
}

/** The retained sheet starts moving down by `offset` to the replacer's top edge. */
export function reportAligning(key: string, offset: number): void {
  updateRetained(key, value => ({...value, phase: 'aligning', offset}));
}

/** The retained sheet's alignment finished, or it needed none. */
export function reportAligned(key: string): void {
  updateRetained(key, value =>
    value.isAligned ? value : {...value, isAligned: true},
  );
}

/** The retained sheet has faded: the replace is over and it leaves the stack. */
export function finishReplace(key: string): void {
  if (!retained.has(key)) {
    return;
  }
  const next = new Map(retained);
  next.delete(key);
  setRetained(next);
}

/** The visible height of an open sheet (dp), for the alignment of a sheet it replaces. */
export function reportVisibleHeight(key: string, height: number): void {
  if (visibleHeights.get(key) === height) {
    return;
  }
  visibleHeights.set(key, height);
  emit();
}

export function forgetSheet(key: string): void {
  visibleHeights.delete(key);
  openers.delete(key);
}

/** The control focus returns to when the sheet leaves; a replacer inherits its replaced sheet's (core). */
export function setSheetOpener(key: string, opener: unknown): void {
  openers.set(key, opener);
}

export function sheetOpener(key: string): unknown {
  return openers.get(key) ?? null;
}

export function pushSheet(key: string): void {
  // A retained sheet keeps its place beneath its replacer.
  if (retained.has(key) && order.includes(key)) {
    return;
  }
  order = [...order.filter(entry => entry !== key), key];
  emit();
}

export function popSheet(key: string): void {
  if (!order.includes(key) || retained.has(key)) {
    return;
  }
  order = order.filter(entry => entry !== key);
  emit();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

let nextSheet = 0;

/** A key unique to one sheet instance for its lifetime. */
export function useSheetKey(prefix: string): string {
  return React.useState(() => `${prefix}-${(nextSheet += 1)}`)[0];
}

/** For tests: a sheet's retained state. */
export function retainedSheetForTesting(key: string): RetainedSheet | null {
  return retained.get(key) ?? null;
}

/** For tests: the stack, bottom first. */
export function stackOrderForTesting(): readonly string[] {
  return order;
}

/** For tests: forget every sheet. */
export function resetSheetStackForTesting(): void {
  order = [];
  retained = new Map();
  openSheets.clear();
  visibleHeights.clear();
  openers.clear();
  batch = null;
  emit();
}

/** The sheet's place in the stack: depth from the top (0 = top) and whether it paints the scrim. */
export function useSheetStack(
  key: string,
  isInStack: boolean,
): {depth: number; paintsScrim: boolean} {
  const stack = React.useSyncExternalStore(
    subscribe,
    () => order,
    () => order,
  );
  React.useEffect(() => {
    if (!isInStack) {
      return undefined;
    }
    pushSheet(key);
    return () => popSheet(key);
  }, [key, isInStack]);
  const index = stack.indexOf(key);
  // Whether it painted the scrim when it was last in the stack (a sheet not yet in it counts as the bottom).
  const wasBottom = React.useRef(true);
  if (index >= 0) {
    wasBottom.current = index === 0;
  }
  // A sheet that has left the stack (closing, its exit still running) paints the scrim only if it was the bottom and no
  // sheet stays open: one that closes over others (Back to a retained sheet, the top of a stack) leaves the scrim to the
  // sheet beneath, and a bottom sheet that closes under an open one has handed the scrim on. Otherwise its own scrim,
  // fading out on its exit, doubled the one that stays (a dark flash at the start of the exit).
  if (index < 0) {
    return {depth: 0, paintsScrim: wasBottom.current && stack.length === 0};
  }
  return {depth: stack.length - 1 - index, paintsScrim: index === 0};
}

/** Whether the sheet is the replacer of a sheet still retained beneath it (the native path holds it presented). */
export function useHoldsRetained(key: string): boolean {
  return React.useSyncExternalStore(
    subscribe,
    () => {
      for (const entry of retained.values()) {
        if (entry.replacer === key) {
          return true;
        }
      }
      return false;
    },
    () => false,
  );
}

/**
 * The replace handoff for one modal sheet: reports its open changes (layout phase) and returns its retained state
 * (null unless another sheet replaced it and the replace is still running) and the replacer's visible height.
 */
export function useSheetReplace(
  key: string,
  isOpen: boolean,
  isModal: boolean,
): {retained: RetainedSheet | null; replacerHeight: number | undefined} {
  const entry = React.useSyncExternalStore(
    subscribe,
    () => retained.get(key) ?? null,
    () => null,
  );
  const replacerHeight = React.useSyncExternalStore(
    subscribe,
    () => (entry ? visibleHeights.get(entry.replacer) : undefined),
    () => undefined,
  );
  const reported = React.useRef(false);
  React.useLayoutEffect(() => {
    if (!isModal) {
      return;
    }
    if (isOpen === reported.current) {
      return;
    }
    reported.current = isOpen;
    noteSheetOpenChange(key, isOpen);
  }, [key, isOpen, isModal]);
  React.useEffect(() => endSheetBatch(), [isOpen]);
  React.useEffect(
    () => () => {
      if (reported.current) {
        noteSheetOpenChange(key, false);
      }
      finishReplace(key);
      forgetSheet(key);
      endSheetBatch();
    },
    [key],
  );
  return {retained: entry, replacerHeight};
}
