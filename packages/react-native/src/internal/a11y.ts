// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/a11y.ts
 * @input Label parts, status messages, press-target refs
 * @output `composeLabel`, `useAnnounceOnChange`, `useBusyAnnouncement`, `useTargetAudit`
 *   and the audit registry the doc-site Audit screen reads;
 *   screen-reader focus: `setAccessibilityFocus`, `useAccessibilityFocus`, `useAccessibilityFocusReturn`,
 *   `AccessibilityFocusTargetContext`; `isScreenReaderRunning` (a one-off check)
 * @position Accessibility runtime (rn-library.md section 3.2, A §4.3, §4.5, §4.6). The only library file
 *   allowed to call AccessibilityInfo. These helpers set what the view exposes; they say nothing about what
 *   VoiceOver or TalkBack read.
 * Announcements: `polite` is React Native's announcement with the queue option (VoiceOver speaks it after current
 *   speech; TalkBack queues every announcement). `assertive` on iOS is the same announcement without the queue; on
 *   Android, where React Native drops the queue option, it changes the assertive live region of the nearest mounted
 *   LayerProvider (src/Layer/internal/announceRegion.tsx), which TalkBack reads at once, stopping its current speech; with
 *   no LayerProvider mounted it falls back to the queued announcement. Android gives an app no signal when TalkBack
 *   has finished speaking (iOS has React Native's `announcementFinished` event), so the library reports none.
 */
import React from 'react';
import {AccessibilityInfo, Platform} from 'react-native';
import type {HostInstance, Insets} from 'react-native';
import {writeAssertive} from '../Layer/internal/announceRegion';

/**
 * The part of the i18n strings `composeLabel` needs. Structural, so B02's `Strings` (src/i18n) passes as is
 * without src/internal importing src/i18n.
 * @since 0.1.0
 */
export interface LabelStrings {
  /** The locale's list separator, `', '` in en-US. */
  readonly listSeparator: string;
}

/** U+00AD SOFT HYPHEN: a line-break hint for drawn text ("Accessi\u00ADbility"); never part of what a screen reader says. */
const SOFT_HYPHEN = /\u00AD/g;

/** Words for a screen reader: drawn text without its soft hyphens (so VoiceOver and TalkBack read the word whole). */
export function spokenText(text: string): string {
  return text.replace(SOFT_HYPHEN, '');
}

/**
 * Joins the non-empty parts with the locale list separator, in the order given: core slot order, state words
 * last (A §4.3). Parts are trimmed; `false`, `null`, `undefined` and blank strings are skipped. Public on the root
 * API: an app's own control composes its accessibility label as the library's do.
 *
 *   const strings = useStrings();
 *   <Pressable accessibilityLabel={composeLabel(strings, [title, isSelected && strings.selected, count])} … />
 *
 * @since 0.1.0
 */
export function composeLabel(
  strings: LabelStrings,
  parts: ReadonlyArray<string | false | null | undefined>,
): string {
  const kept: string[] = [];
  for (const part of parts) {
    if (typeof part !== 'string') {
      continue;
    }
    const trimmed = spokenText(part).trim();
    if (trimmed) {
      kept.push(trimmed);
    }
  }
  return kept.join(strings.listSeparator);
}

/** @since 0.1.0 */
export interface AnnounceOptions {
  /**
   * `polite` waits for current speech (default); `assertive` interrupts it (on Android through the LayerProvider's
   * assertive live region; without a LayerProvider it waits like `polite`).
   */
  priority?: 'polite' | 'assertive';
}

/**
 * Whether a screen reader is running now (VoiceOver / TalkBack, React Native's `isScreenReaderEnabled`); false when the
 * answer fails. For one-off decisions at a moment (an auto focus at mount); a component that renders differently under
 * a screen reader uses `useScreenReaderEnabled`.
 */
export function isScreenReaderRunning(): Promise<boolean> {
  return Promise.resolve(AccessibilityInfo.isScreenReaderEnabled()).catch(
    () => false,
  );
}

/** Announces `message` now, queued after current speech as a polite region would (iOS); see useAnnounceOnChange for the hook. */
export function announcePolite(message: string): void {
  AccessibilityInfo.announceForAccessibilityWithOptions(message, {queue: true});
}

/** Announces `message` now: `polite` queued after current speech, `assertive` interrupting it. */
export function announce(
  message: string,
  priority: 'polite' | 'assertive' = 'polite',
): void {
  if (
    priority === 'assertive' &&
    Platform.select({android: true, default: false}) &&
    writeAssertive(message)
  ) {
    return;
  }
  AccessibilityInfo.announceForAccessibilityWithOptions(message, {
    queue: priority === 'polite',
  });
}

/**
 * Announces `message` once when it changes to a non-empty value after mount; never at mount (a message
 * present at load is not announced) and never again for the same words (A §4.5). Public on the root API
 * (src/helpers) under this name; the root `useAnnounce` is core's imperative hook (returns `announce`).
 *
 *   useAnnounceOnChange(isSaved ? 'Saved' : undefined);
 *   useAnnounceOnChange(error, {priority: 'assertive'});
 *
 * @since 0.1.0
 */
export function useAnnounceOnChange(
  message: string | undefined,
  options?: AnnounceOptions,
): void {
  const previous = React.useRef(message);
  const mounted = React.useRef(false);
  const priority = React.useRef(options?.priority ?? 'polite');
  priority.current = options?.priority ?? 'polite';
  React.useEffect(() => {
    const before = previous.current;
    previous.current = message;
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    if (!message || message === before) {
      return;
    }
    announce(message, priority.current);
  }, [message]);
}

/**
 * Announces `message` once for each busy start (core `useBusyAnnouncement`): a frame after `isBusy` turns true, so work
 * that settles in the same commit, or a layout effect after it, says nothing. A busy state that ends before the frame
 * announces nothing; staying busy never repeats it.
 */
export function useBusyAnnouncement(isBusy: boolean, message: string): void {
  React.useEffect(() => {
    if (!isBusy) {
      return undefined;
    }
    const frame = requestAnimationFrame(() =>
      AccessibilityInfo.announceForAccessibilityWithOptions(message, {
        queue: true,
      }),
    );
    return () => cancelAnimationFrame(frame);
  }, [isBusy, message]);
}

/**
 * Moves screen-reader focus to the view `node` holds (RN `AccessibilityInfo.sendAccessibilityEvent(node, 'focus')`,
 * which replaces the deprecated `setAccessibilityFocus(reactTag)`). A missing node does nothing. Whether VoiceOver or
 * TalkBack land there is not measured here; tests check only that the event is sent for the right view. Public on the
 * root API:
 *
 *   const heading = React.useRef<View>(null);
 *   React.useEffect(() => setAccessibilityFocus(heading.current), [step]);
 *
 * @since 0.1.0
 */
export function setAccessibilityFocus(
  node: HostInstance | null | undefined,
): void {
  if (!node) {
    return;
  }
  AccessibilityInfo.sendAccessibilityEvent(node, 'focus');
}

function useLatestNode(
  ref: React.RefObject<HostInstance | null> | (() => HostInstance | null),
) {
  const read = React.useRef(ref);
  read.current = ref;
  return React.useCallback(() => {
    const current = read.current;
    return typeof current === 'function' ? current() : current.current;
  }, []);
}

/**
 * Moves screen-reader focus to `ref`'s view each time `isActive` turns true (also when it is true at mount): initial
 * focus inside a surface that opens. The event is sent in a task after the commit (`delayMs` later, 0 by default),
 * so the view is mounted; its timing against a system Modal's presentation (which moves focus itself) is not measured
 * on a device. `ref` may be a getter for a node registered through `AccessibilityFocusTargetContext`.
 * `retryNextFrame` (round T1, Android surfaces drawn in the app's own window): the event is sent once more on the next
 * animation frame, read from the getter again, unless the surface closed. JavaScript cannot see where TalkBack's focus
 * landed, so the retry is not conditional on a failure; it covers a view that reached the native tree after the first
 * send. Whether TalkBack lands there is not measured.
 */
export function useAccessibilityFocus(
  ref: React.RefObject<HostInstance | null> | (() => HostInstance | null),
  isActive: boolean,
  delayMs = 0,
  options?: {retryNextFrame?: boolean},
): void {
  const node = useLatestNode(ref);
  const retry = options?.retryNextFrame === true;
  React.useEffect(() => {
    if (!isActive) {
      return undefined;
    }
    let frame: number | null = null;
    const timer = setTimeout(() => {
      setAccessibilityFocus(node());
      if (retry) {
        frame = requestAnimationFrame(() => setAccessibilityFocus(node()));
      }
    }, delayMs);
    return () => {
      clearTimeout(timer);
      if (frame !== null) {
        cancelAnimationFrame(frame);
      }
    };
  }, [isActive, node, delayMs, retry]);
}

/**
 * Returns screen-reader focus to `ref`'s view (the trigger) when `isOpen` turns from true to false: focus return
 * after a surface closes. Never at mount. `ref` may be a getter (read when the surface closes), for an owner whose
 * trigger is a node a press control reported through `AccessibilityFocusTargetContext`.
 */
export function useAccessibilityFocusReturn(
  ref: React.RefObject<HostInstance | null> | (() => HostInstance | null),
  isOpen: boolean,
): void {
  const node = useLatestNode(ref);
  const wasOpen = React.useRef(isOpen);
  React.useEffect(() => {
    const closed = wasOpen.current && !isOpen;
    wasOpen.current = isOpen;
    if (!closed) {
      return undefined;
    }
    const timer = setTimeout(() => setAccessibilityFocus(node()), 0);
    return () => clearTimeout(timer);
  }, [isOpen, node]);
}

const lastActivated: {current: HostInstance | null} = {current: null};

/**
 * A library press control (ButtonFrame, ToggleButton, Item) records its view as it is activated, before its handler
 * runs, so a surface the handler opens (a BottomSheet the app holds, with no ref to the opener) can return focus to it
 * when it closes. One slot for the whole app: the most recent activation.
 */
export function noteActivation(node: HostInstance | null): void {
  lastActivated.current = node;
}

/** The view of the library press control activated most recently (see noteActivation), or null. */
export function lastActivation(): HostInstance | null {
  return lastActivated.current;
}

/**
 * Lets an owner learn the host view of a library press control it renders but holds no ref to (components expose no
 * refs, DECISIONS A6). B03's ButtonFrame (Button, IconButton) reports its Pressable here on mount and `null` on
 * unmount; the owner passes the node to `useAccessibilityFocus`. Only the nearest provider hears it.
 */
export const AccessibilityFocusTargetContext = React.createContext<
  ((node: HostInstance | null) => void) | null
>(null);
AccessibilityFocusTargetContext.displayName =
  'AstryxAccessibilityFocusTargetContext';

/** Registers `ref`'s view with the nearest AccessibilityFocusTargetContext (used by press controls). */
export function useAccessibilityFocusTarget(
  ref: React.RefObject<HostInstance | null>,
): void {
  const report = React.useContext(AccessibilityFocusTargetContext);
  React.useEffect(() => {
    if (report === null) {
      return undefined;
    }
    report(ref.current);
    return () => report(null);
  }, [report, ref]);
}

export interface TargetAuditMeta {
  component: string;
  part?: string;
  /** The hitSlop the target carries (from `useHitSlop`), added to the measured rect by the Audit screen. */
  hitSlop?: Insets | undefined;
}

export interface TargetMeasurement {
  component: string;
  part?: string;
  width: number;
  height: number;
  hitSlop: Insets | undefined;
}

interface Entry {
  ref: React.RefObject<HostInstance | null>;
  meta: TargetAuditMeta;
}

const entries = new Map<symbol, Entry>();

function measure(entry: Entry): Promise<TargetMeasurement | null> {
  const view = entry.ref.current;
  if (!view || typeof view.measureInWindow !== 'function') {
    return Promise.resolve(null);
  }
  return new Promise(resolve => {
    view.measureInWindow((_x, _y, width, height) => {
      const result: TargetMeasurement = {
        component: entry.meta.component,
        width,
        height,
        hitSlop: entry.meta.hitSlop,
      };
      if (entry.meta.part !== undefined) {
        result.part = entry.meta.part;
      }
      resolve(result);
    });
  });
}

/** Press targets registered by `useTargetAudit` (development builds only). Read by the doc-site Audit screen. */
export const targetAuditRegistry: {
  measureAll(): Promise<ReadonlyArray<TargetMeasurement>>;
  /** How many targets are registered now. */
  size(): number;
} = {
  async measureAll() {
    const results = await Promise.all([...entries.values()].map(measure));
    return results.filter(
      (result): result is TargetMeasurement => result !== null,
    );
  },
  size() {
    return entries.size;
  },
};

/** `__DEV__` only: registers a press target for the doc-site Audit screen (A §4.6); unregisters on unmount. */
export function useTargetAudit(
  ref: React.RefObject<HostInstance | null>,
  meta: TargetAuditMeta,
): void {
  const id = React.useRef<symbol | null>(null);
  if (id.current === null) {
    id.current = Symbol(meta.component);
  }
  const {component, part, hitSlop} = meta;
  React.useEffect(() => {
    if (!__DEV__) {
      return undefined;
    }
    const key = id.current as symbol;
    const entryMeta: TargetAuditMeta = {component, hitSlop};
    if (part !== undefined) {
      entryMeta.part = part;
    }
    entries.set(key, {ref, meta: entryMeta});
    return () => {
      entries.delete(key);
    };
  }, [ref, component, part, hitSlop]);
}
