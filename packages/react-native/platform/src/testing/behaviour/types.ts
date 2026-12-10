// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Behaviour contract cases (`/testing`, test-only): navigation, back, presentation and insets behaviour written once
 * against the public JavaScript API and run by the iOS Simulator runner (a batched native pass on main). A case mounts
 * a fixture as the app's root (`ContractDriver.mount`), drives it through the host (`ContractDriver.host`: taps, back,
 * edge swipes, links, frames — whatever the runner's host can do that JavaScript cannot) and asserts with the contract
 * suites' `expect` subset. The host side is a mailbox (`globalThis.__astryxContractHost`) each runner pumps its own
 * way, so no runner needs native code of ours.
 *
 * Each runner keeps its own expectations file of known failures (`{caseId: {"<profile>" | "*": {reason, ref, owner}}}`,
 * `ref` a bug or commit reference); the gate fails on a new failure, an unexpected pass, a stale entry or an unknown id
 * (`platform/scripts/check-behaviour-expectations.mjs`). Nothing here is imported from the package entry: the cases
 * and the mailbox stay out of an app's Release graph.
 */
import type React from 'react';
import type {
  ContractExpectation,
  ContractReport,
  ContractTestReport,
} from '../../contracts/types';

/** The runner's device for a case (the Simulator maps these ids to its own devices). */
export type DeviceId =
  | 'iphone-17-pro'
  | 'iphone-duo-outer'
  | 'iphone-duo-inner'
  | 'iphone-se'
  | 'ipad'
  | (string & {});
export type Orientation = 'portrait' | 'landscape';

/**
 * The platform contract a case pins: a codegen component or TurboModule name (`AstryxStackScreen`), or a JavaScript
 * protocol (`AstryxRouter`), and the revision that introduced the behaviour. A build under test that declares an older
 * revision skips the case; a runner that lacks the revision fails it (a known failure, never a skip).
 */
export interface ContractRef {
  readonly name: string;
  readonly revision?: number;
  /** Needed only where a name is both a view and a module (the contracts manifest keys `view:`/`module:`/`protocol:<Name>`). */
  readonly kind?: 'view' | 'module' | 'protocol';
}

export interface BehaviourCase {
  /** Stable across revision bumps: `<area>.<slug>` (`nav.tab-switch-keeps-stack`). */
  readonly id: string;
  readonly title: string;
  readonly contract: ContractRef;
  /** The bug or commit reference this case pins. */
  readonly guards: string;
  /** The starting device (default `iphone-17-pro`). */
  readonly device?: DeviceId;
  readonly orientation?: Orientation;
  /** The starting layout direction, set at launch (no mid-case flip). */
  readonly layoutDirection?: 'ltr' | 'rtl';
  /**
   * The text size the app launches with (no mid-case change): a UIKit content size category name's short form
   * (`'AX-XXXL'` = accessibility extra-extra-extra-large; the Simulator runner passes
   * UIPreferredContentSizeCategoryName). Default: the system's (Large).
   */
  readonly contentSizeCategory?: 'AX-XXXL' | (string & {});
  /** Default `['ios']`. */
  readonly platforms?: readonly ('ios' | 'android')[];
  /** The oldest OS major version the behaviour exists on (`{ios: 26}`); an older OS skips the case. */
  readonly minimumOS?: {readonly ios?: number; readonly android?: number};
  /** Default `DEFAULT_CASE_TIMEOUT_MS`. */
  readonly timeoutMs?: number;
  run(driver: ContractDriver): Promise<void>;
}

export const DEFAULT_CASE_TIMEOUT_MS = 15000;

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface EdgeInsets {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

/** What the host's bars look like now (`{do: 'bars'}`). */
export interface HostBars {
  readonly navBar: Rect | null;
  readonly tabBar: Rect | null;
  /** The topmost hit target at the tab bar's centre is the tab bar (false when a presentation covers it, or no tab bar). */
  readonly tabBarHittable: boolean;
  /** The frontmost stack screen's back item is present and shown. */
  readonly backButton: boolean;
}

export interface HostWindow {
  readonly width: number;
  readonly height: number;
  readonly insets: EdgeInsets;
}

/**
 * A step only the host can take. A host that cannot take one rejects with `'<code>: <detail>'`: `no-back`,
 * `unsupported-mid-case`, `unsupported-step`, `not-found` (testID), `timeout`; the case fails with that message.
 */
export type HostStep =
  | {readonly do: 'tap'; readonly testID: string}
  /** The bar's Back button (iOS) or system back (Android); `no-back` when there is none. */
  | {readonly do: 'back'}
  /** A back-direction drag from the window's edge, or from the view's edge with `testID`; `leading` follows the layout direction. */
  | {
      readonly do: 'edgeSwipe';
      readonly edge: 'leading' | 'trailing';
      readonly testID?: string;
    }
  /** A horizontal drag across the view's middle in the back (or forward) direction, mirrored in right-to-left (a content swipe, not an edge pan). */
  | {
      readonly do: 'swipe';
      readonly testID: string;
      readonly direction: 'back' | 'forward';
    }
  /** A downward pull starting on the view (a sheet's content or grabber). */
  | {readonly do: 'swipeDown'; readonly testID: string}
  /**
   * A person's vertical pan on the view: from its centre by `dy` points, then the finger lifts with no fling (the content
   * settles where the pan left it, or bounces back past an edge). Positive `dy` moves the content up (the finger moves up,
   * as reading on); negative pulls it down. Resolves once the pan has ended.
   */
  | {readonly do: 'scroll'; readonly testID: string; readonly dy: number}
  /**
   * The scroll view's content offset as the host holds it (`{x, y}` in points; under iOS's automatic inset adjustment
   * the top rests at minus the adjusted inset); `not-found` when no scroll view has that testID.
   */
  | {readonly do: 'scrollOffset'; readonly testID: string}
  /** The accessibility escape (VoiceOver's two-finger Z) on the focused chain. */
  | {readonly do: 'accessibilityEscape'}
  /** A link from outside the app (Linking's `url` event; the screen is not reset). */
  | {readonly do: 'openURL'; readonly url: string}
  /** Mid-case: a fold (Duo inner ↔ outer) or an orientation change only; anything else `unsupported-mid-case`. */
  | {
      readonly do: 'setDevice';
      readonly device?: DeviceId;
      readonly orientation?: Orientation;
    }
  /** The view's frame as the host lays it out (window points), never JavaScript's measure: `Rect | null`. */
  | {readonly do: 'nativeFrame'; readonly testID: string}
  /** `HostBars`. */
  | {readonly do: 'bars'}
  /** `HostWindow`. */
  | {readonly do: 'window'}
  /**
   * Where the runner serves a fixture Preview project (`src/testing/behaviour/projects/<project>.tsx`, registered as
   * `AstryxContract<Project>`): `{bundleUrl, moduleName}`; `unsupported-step` from a runner that serves none.
   */
  | {readonly do: 'previewProject'; readonly project: string};

/** The mailbox a runner pumps: `globalThis.__astryxContractHost`. */
export interface ContractHostMailbox {
  /** This run's id: an outside driver echoes it in its answers (`run=`), so a stale answer from an earlier launch is dropped. */
  readonly run?: string;
  pending(): {readonly seq: number; readonly step: HostStep} | null;
  resolve(seq: number, result: unknown): void;
  reject(seq: number, message: string): void;
  state(): 'idle' | 'running' | 'done';
  /** The finished run's report (null until `state()` is `done`). */
  report(): BehaviourReport | null;
}

/** The root navigation ref a fixture registers (`createNavigationRef()`'s public reads). */
export interface NavigationRefLike {
  getRootState(): unknown;
  getCurrentRoute():
    | {readonly name: string; readonly key: string; readonly params?: unknown}
    | undefined;
  dispatch(action: object): void;
  canGoBack(): boolean;
}

export interface ContractDriver {
  readonly expect: (actual: unknown) => ContractExpectation;
  /** Renders `element` as the runner root (the fixture is the app's root: its own bars and window); resolves after its first layout and one frame. */
  mount(element: React.ReactElement): Promise<void>;
  /** The mounted fixture's root ref (`BehaviourNavigationRef`). */
  navigation(): NavigationRefLike;
  /** The latest value a `<BehaviourProbe testID value>` published. */
  probe<T = unknown>(testID: string): T | undefined;
  /** Values appended with `record(channel, value)` (callbacks such as `onDismissAttempt`), oldest first. */
  events<T = unknown>(channel: string): readonly T[];
  /** JavaScript's `measureInWindow` of the probe view with `testID`. */
  measureInWindow(testID: string): Promise<Rect | null>;
  waitFor(
    predicate: () => boolean | Promise<boolean>,
    options?: {readonly timeoutMs?: number; readonly message?: string},
  ): Promise<void>;
  wait(ms: number): Promise<void>;
  host<R = unknown>(step: HostStep): Promise<R>;
  press(testID: string): Promise<void>;
  back(): Promise<void>;
  edgeSwipe(edge: 'leading' | 'trailing', testID?: string): Promise<void>;
  swipe(testID: string, direction: 'back' | 'forward'): Promise<void>;
  /** `{do: 'scroll', testID, dy}`: a person's vertical pan (positive `dy` moves the content up). */
  scroll(testID: string, dy: number): Promise<void>;
  /** `{do: 'scrollOffset', testID}`: the host's content offset of that scroll view. */
  scrollOffset(
    testID: string,
  ): Promise<{readonly x: number; readonly y: number}>;
  openURL(url: string): Promise<void>;
  setDevice(device?: DeviceId, orientation?: Orientation): Promise<void>;
  /** `{window: measureInWindow, native: nativeFrame}`. */
  frame(
    testID: string,
  ): Promise<{readonly window: Rect | null; readonly native: Rect | null}>;
  bars(): Promise<HostBars>;
  window(): Promise<HostWindow>;
  /**
   * Ends the case as skipped: only when the build under test predates what the case pins (an export it does not have
   * yet), never for a runner gap (that is a failure and an expectations entry).
   */
  skip(reason: string): never;
}

/** A behaviour run's report: the contract report (its runner named as it is), the declared revisions and every case's contract. */
export interface BehaviourReport extends Omit<ContractReport, 'runner'> {
  /** `device` (the Simulator or a device), `doubles` (Jest); `stage` is deprecated (the retired desktop runner), kept for one minor. */
  readonly runner: 'stage' | 'device' | 'doubles';
  readonly declared: Readonly<Record<string, number>>;
  /** Every known case's contract (`{name, revision?}`), so a per-contract matrix reads the report alone. */
  readonly contracts: Readonly<Record<string, ContractRef>>;
  /** Every case id this bundle carries (selected or not), so the gate can name stale expectations. */
  readonly known: readonly string[];
  /** The ids a selection asked for (absent: every case), so the gate can name a selected case that never reported. */
  readonly selected?: readonly string[];
}

export interface BehaviourRunOptions {
  readonly runner: 'stage' | 'device' | 'jest';
  readonly platform: string;
  readonly packageVersion: string;
  /** Only these ids (a runner that relaunches per case passes one). Unknown ids fail the run. */
  readonly ids?: readonly string[];
  /**
   * The revisions the build under test declares, keyed `<kind>:<Name>` and, where a name is unique, `<Name>`
   * (`BEHAVIOUR_DECLARED` from `./testing/behaviour`, read from the package's generated contracts.json).
   */
  readonly declared: Readonly<Record<string, number>>;
  readonly onCase?: (report: ContractTestReport) => void;
}
