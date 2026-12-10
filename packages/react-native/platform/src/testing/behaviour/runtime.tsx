// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The behaviour cases' runtime (test-only, `/testing`): the host mailbox, the probes a fixture publishes, the driver a
 * case scripts, `runBehaviourCases` and the root both runners render (`BehaviourContractsRoot`). See ./types.ts.
 */
import React from 'react';
import {Platform, View} from 'react-native';
import type {LayoutChangeEvent} from 'react-native';
import {contractExpect, describeFailure} from '../../contracts/runner';
import type {ContractTestReport} from '../../contracts/types';
import {DEFAULT_CASE_TIMEOUT_MS} from './types';
import type {
  BehaviourCase,
  BehaviourReport,
  BehaviourRunOptions,
  ContractDriver,
  ContractHostMailbox,
  HostBars,
  HostStep,
  HostWindow,
  NavigationRefLike,
  Rect,
} from './types';

// ---- Probes ------------------------------------------------------------------------------------------------------------

const probeValues = new Map<string, unknown>();
type ViewHandle = React.ComponentRef<typeof View>;
const probeViews = new Map<string, ViewHandle>();
const eventLog = new Map<string, unknown[]>();
let navigationRef: NavigationRefLike | null = null;

/** Clears every probe, event and the registered navigation ref (between cases). */
export function resetBehaviourProbes(): void {
  probeValues.clear();
  probeViews.clear();
  eventLog.clear();
  navigationRef = null;
}

/** Appends `value` to `channel` (a callback a case asserts on: `record('dismissAttempt', event)`). */
export function record(channel: string, value: unknown): void {
  const list = eventLog.get(channel);
  if (list) list.push(value);
  else eventLog.set(channel, [value]);
}

/** Registers the fixture's root navigation ref (pass the `createNavigationRef()` the fixture gives its `NavigationRoot`). */
export function registerBehaviourNavigation(ref: NavigationRefLike): void {
  navigationRef = ref;
}

export interface BehaviourProbeProps {
  readonly testID: string;
  /** Published on every commit where it changed (`driver.probe(testID)`). */
  readonly value?: unknown;
  readonly style?: React.ComponentProps<typeof View>['style'];
  readonly children?: React.ReactNode;
}

/** A view a case can find: its value (`probe`), JavaScript's measure of it (`measureInWindow`) and the host's (`nativeFrame`, by `testID`). */
export function BehaviourProbe({
  testID,
  value,
  style,
  children,
}: BehaviourProbeProps): React.JSX.Element {
  React.useEffect(() => {
    probeValues.set(testID, value);
  }, [testID, value]);
  React.useEffect(
    () => () => {
      probeValues.delete(testID);
      probeViews.delete(testID);
    },
    [testID],
  );
  const setRef = React.useCallback(
    (view: ViewHandle | null) => {
      if (view) probeViews.set(testID, view);
    },
    [testID],
  );
  return (
    <View ref={setRef} testID={testID} collapsable={false} style={style}>
      {children}
    </View>
  );
}

// ---- The host mailbox ------------------------------------------------------------------------------------------------

type Waiter = {
  readonly resolve: (value: unknown) => void;
  readonly reject: (error: Error) => void;
};

export interface BehaviourMailbox extends ContractHostMailbox {
  /** Enqueues a step; settles when the runner resolves or rejects it. */
  perform<R>(step: HostStep): Promise<R>;
  setState(state: 'idle' | 'running' | 'done', report?: BehaviourReport): void;
}

/** A fresh mailbox (the root installs one as `globalThis.__astryxContractHost`). */
export function createBehaviourMailbox(): BehaviourMailbox {
  const run = `${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
  let seq = 0;
  let state: 'idle' | 'running' | 'done' = 'idle';
  let report: BehaviourReport | null = null;
  const queue: Array<{seq: number; step: HostStep}> = [];
  const waiters = new Map<number, Waiter>();
  const settle = (id: number): Waiter | undefined => {
    const waiter = waiters.get(id);
    waiters.delete(id);
    const index = queue.findIndex(entry => entry.seq === id);
    if (index >= 0) queue.splice(index, 1);
    return waiter;
  };
  return {
    run,
    pending: () => queue[0] ?? null,
    resolve: (id, result) => settle(id)?.resolve(result),
    reject: (id, message) => settle(id)?.reject(new Error(message)),
    state: () => state,
    report: () => (state === 'done' ? report : null),
    perform<R>(step: HostStep): Promise<R> {
      seq += 1;
      const id = seq;
      queue.push({seq: id, step});
      return new Promise<R>((resolve, reject) => {
        waiters.set(id, {resolve: value => resolve(value as R), reject});
      });
    },
    setState(next, finished) {
      state = next;
      if (finished) report = finished;
    },
  };
}

const MAILBOX_GLOBAL = '__astryxContractHost';

function installMailbox(mailbox: BehaviourMailbox): () => void {
  const scope = globalThis as unknown as Record<string, unknown>;
  scope[MAILBOX_GLOBAL] = mailbox;
  return () => {
    if (scope[MAILBOX_GLOBAL] === mailbox) delete scope[MAILBOX_GLOBAL];
  };
}

// ---- The Simulator's host channel ------------------------------------------------------------------------------------

/**
 * A runner outside the app that cannot call JavaScript (XCUITest) answers a step by opening a link
 * `<scheme>://behaviour-host/resolve?seq=<n>&result=<JSON>` or `<scheme>://behaviour-host/reject?seq=<n>&message=<text>`
 * (any scheme the app registers); the dev runner hands it to the mailbox. Fixtures' linking configs filter these out.
 */
export function isBehaviourHostURL(url: string): boolean {
  // Anything aimed at the host channel, malformed included, so a driver's typo never routes into a fixture.
  return /^[a-z][a-z0-9+.-]*:\/\/behaviour-host(?:[/?#]|$)/i.test(url);
}

export type BehaviourHostAnswer = (
  | {readonly kind: 'resolve'; readonly seq: number; readonly result: unknown}
  | {readonly kind: 'reject'; readonly seq: number; readonly message: string}
) & {readonly run?: string};

/** The answer a host-channel link carries, or null for any other link or a malformed one. */
export function parseBehaviourHostURL(url: string): BehaviourHostAnswer | null {
  const match =
    /^[a-z][a-z0-9+.-]*:\/\/behaviour-host\/(resolve|reject)\?(.*)$/i.exec(url);
  if (!match) return null;
  const params = new Map<string, string>();
  for (const pair of match[2]!.split('&')) {
    const at = pair.indexOf('=');
    if (at <= 0) continue;
    try {
      params.set(
        pair.slice(0, at),
        decodeURIComponent(pair.slice(at + 1).replace(/\+/g, ' ')),
      );
    } catch {
      return null;
    }
  }
  const seq = Number(params.get('seq'));
  if (!Number.isInteger(seq) || seq < 1) return null;
  const run = params.get('run');
  const tag = run === undefined ? null : {run};
  if (match[1] === 'reject')
    return {
      kind: 'reject',
      seq,
      message: params.get('message') ?? 'rejected',
      ...tag,
    };
  const raw = params.get('result');
  if (raw === undefined) return {kind: 'resolve', seq, result: null, ...tag};
  try {
    return {kind: 'resolve', seq, result: JSON.parse(raw) as unknown, ...tag};
  } catch {
    return null;
  }
}

/**
 * Delivers a host-channel link to the installed mailbox (`globalThis.__astryxContractHost`); false when it is not one,
 * or when it carries another run's id (`run`, the pending element's `run`: a stale answer from an earlier launch).
 */
export function deliverBehaviourHostURL(url: string): boolean {
  const answer = parseBehaviourHostURL(url);
  const mailbox = (
    globalThis as unknown as Record<string, ContractHostMailbox | undefined>
  )[MAILBOX_GLOBAL];
  if (!answer || !mailbox) return false;
  if (
    answer.run !== undefined &&
    mailbox.run !== undefined &&
    answer.run !== mailbox.run
  )
    return false;
  if (answer.kind === 'resolve') mailbox.resolve(answer.seq, answer.result);
  else mailbox.reject(answer.seq, answer.message);
  return true;
}

// ---- The driver ------------------------------------------------------------------------------------------------------

/** Thrown by `driver.skip(reason)`: the runner reports the case as skipped with that reason. */
export class BehaviourSkip extends Error {
  override readonly name: string = 'BehaviourSkip';
}

const sleep = (ms: number): Promise<void> =>
  new Promise(resolve => setTimeout(resolve, ms));
const nextFrame = (): Promise<void> =>
  new Promise(resolve =>
    typeof requestAnimationFrame === 'function'
      ? requestAnimationFrame(() => resolve())
      : setTimeout(resolve, 16),
  );

function measure(view: ViewHandle | undefined): Promise<Rect | null> {
  if (!view) return Promise.resolve(null);
  return new Promise(resolve => {
    try {
      view.measureInWindow(
        (x: number, y: number, width: number, height: number) =>
          resolve({x, y, width, height}),
      );
    } catch {
      resolve(null);
    }
  });
}

/** What the root gives the driver: render an element as the root (null: nothing) and resolve after its first layout. */
export type MountFunction = (
  element: React.ReactElement | null,
) => Promise<void>;

export function createContractDriver(
  mailbox: BehaviourMailbox,
  mount: MountFunction,
): ContractDriver {
  const host = <R,>(step: HostStep): Promise<R> => mailbox.perform<R>(step);
  const driver: ContractDriver = {
    expect: contractExpect,
    mount: element => mount(element),
    navigation() {
      if (!navigationRef)
        throw new Error(
          'No navigation ref: the fixture did not call registerBehaviourNavigation',
        );
      return navigationRef;
    },
    probe: <T,>(testID: string) => probeValues.get(testID) as T | undefined,
    events: <T,>(channel: string) =>
      (eventLog.get(channel) ?? []) as readonly T[],
    measureInWindow: testID => measure(probeViews.get(testID)),
    async waitFor(predicate, options) {
      // Counted in timer ticks, not wall time: a host may run timers on its own frame clock.
      const timeoutMs = options?.timeoutMs ?? 5000;
      for (let waited = 0; ; waited += 50) {
        if (await predicate()) return;
        if (waited >= timeoutMs)
          throw new Error(
            `timeout: ${options?.message ?? 'waitFor'} (${timeoutMs} ms)`,
          );
        await sleep(50);
      }
    },
    wait: sleep,
    host,
    press: testID => host({do: 'tap', testID}),
    back: () => host({do: 'back'}),
    edgeSwipe: (edge, testID) =>
      host(
        testID === undefined
          ? {do: 'edgeSwipe', edge}
          : {do: 'edgeSwipe', edge, testID},
      ),
    swipe: (testID, direction) => host({do: 'swipe', testID, direction}),
    scroll: (testID, dy) => host({do: 'scroll', testID, dy}),
    scrollOffset: testID =>
      host<{readonly x: number; readonly y: number}>({
        do: 'scrollOffset',
        testID,
      }),
    openURL: url => host({do: 'openURL', url}),
    setDevice: (device, orientation) =>
      host({
        do: 'setDevice',
        ...(device === undefined ? null : {device}),
        ...(orientation === undefined ? null : {orientation}),
      }),
    async frame(testID) {
      const [window, native] = await Promise.all([
        measure(probeViews.get(testID)),
        host<Rect | null>({do: 'nativeFrame', testID}),
      ]);
      return {window, native};
    },
    bars: () => host<HostBars>({do: 'bars'}),
    window: () => host<HostWindow>({do: 'window'}),
    skip(reason: string): never {
      throw new BehaviourSkip(reason);
    },
  };
  return driver;
}

// ---- Running cases ---------------------------------------------------------------------------------------------------

/** The running OS's major version (`Platform.Version`: iOS a string such as '18.4', Android the API level). */
export function osMajorVersion(): number {
  const major = Number.parseInt(String(Platform.Version), 10);
  return Number.isFinite(major) ? major : 0;
}

/** Why a case is skipped under these declared revisions, this platform and OS major version, or null when it runs. */
export function skipReason(
  test: BehaviourCase,
  declared: Readonly<Record<string, number>>,
  platform: string,
  osMajor?: number,
): string | null {
  const platforms = test.platforms ?? ['ios'];
  if (!platforms.includes(platform as 'ios' | 'android'))
    return `platform: ${platform} is not one of ${platforms.join(', ')}`;
  const minimum = test.minimumOS?.[platform as 'ios' | 'android'];
  if (
    minimum !== undefined &&
    osMajor !== undefined &&
    osMajor > 0 &&
    osMajor < minimum
  )
    return `os: ${platform} ${osMajor} is below the case's ${platform} ${minimum}`;
  const {name, revision, kind} = test.contract;
  if (revision === undefined) return null;
  const key = kind === undefined ? name : `${kind}:${name}`;
  const has = declared[key];
  if (has === undefined)
    return `revision: the build under test does not declare ${key}`;
  if (has < revision)
    return `revision: the build under test declares ${key} r${has}, the case needs r${revision}`;
  return null;
}

function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    work,
    new Promise<T>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error(`timeout: the case did not finish in ${ms} ms`)),
        ms,
      );
    }),
  ]).finally(() => {
    if (timer !== undefined) clearTimeout(timer);
  });
}

export interface RunBehaviourCasesArgs extends BehaviourRunOptions {
  readonly cases: readonly BehaviourCase[];
  readonly mailbox: BehaviourMailbox;
  readonly mount: MountFunction;
}

/** Runs the selected cases one at a time (mounting each, unmounting after), and returns the report the gate reads. */
export async function runBehaviourCases({
  cases,
  mailbox,
  mount,
  runner,
  platform,
  packageVersion,
  ids,
  declared,
  onCase,
}: RunBehaviourCasesArgs): Promise<BehaviourReport> {
  const startedAt = new Date().toISOString();
  const tests: ContractTestReport[] = [];
  const known = new Set(cases.map(test => test.id));
  const unknown = (ids ?? []).filter(id => !known.has(id));
  const selected = ids ? cases.filter(test => ids.includes(test.id)) : cases;
  mailbox.setState('running');
  for (const id of unknown) {
    const report: ContractTestReport = {
      name: id,
      status: 'failed',
      message: `unknown case id ${JSON.stringify(id)}`,
      durationMs: 0,
    };
    tests.push(report);
    onCase?.(report);
  }
  const driver = createContractDriver(mailbox, mount);
  for (const test of selected) {
    const reason = skipReason(test, declared, platform, osMajorVersion());
    let report: ContractTestReport;
    if (reason !== null) {
      report = {name: test.id, status: 'skipped', reason, durationMs: 0};
    } else {
      const started = Date.now();
      resetBehaviourProbes();
      try {
        await withTimeout(
          test.run(driver),
          test.timeoutMs ?? DEFAULT_CASE_TIMEOUT_MS,
        );
        report = {
          name: test.id,
          status: 'passed',
          durationMs: Date.now() - started,
        };
      } catch (error) {
        report =
          error instanceof BehaviourSkip
            ? {
                name: test.id,
                status: 'skipped',
                reason: `build: ${error.message}`,
                durationMs: Date.now() - started,
              }
            : {
                name: test.id,
                status: 'failed',
                message: describeFailure(error),
                durationMs: Date.now() - started,
              };
      }
      try {
        await mount(null);
      } catch {
        // The next case mounts over whatever is left.
      }
    }
    tests.push(report);
    onCase?.(report);
  }
  const contracts = Object.fromEntries(
    cases.map(test => [test.id, test.contract]),
  );
  const finished: BehaviourReport = {
    runner: runner === 'jest' ? 'doubles' : runner,
    platform,
    packageVersion,
    startedAt,
    declared,
    contracts,
    known: cases.map(test => test.id),
    ...(ids === undefined ? null : {selected: [...ids]}),
    suites: [{name: 'behaviour', tests}],
  };
  mailbox.setState('done', finished);
  return finished;
}

// ---- The root --------------------------------------------------------------------------------------------------------

export interface BehaviourContractsRootProps {
  readonly cases: readonly BehaviourCase[];
  readonly runner: 'stage' | 'device';
  readonly platform: string;
  readonly packageVersion: string;
  /** `'1'`/`'all'` or a comma list of ids (the `astryxBehaviourContracts` launch setting). */
  readonly selection: string;
  /** The revisions the build under test declares (`BEHAVIOUR_DECLARED`, read from the package's contracts.json). */
  readonly declared: Readonly<Record<string, number>>;
  readonly onReport?: (report: BehaviourReport) => void;
}

/** Parses the launch setting: every case, or the listed ids. */
export function parseBehaviourSelection(
  selection: string,
): readonly string[] | undefined {
  const trimmed = selection.trim();
  if (
    trimmed === '' ||
    trimmed === '1' ||
    trimmed === 'all' ||
    trimmed === 'true'
  )
    return undefined;
  return trimmed
    .split(',')
    .map(id => id.trim())
    .filter(id => id !== '');
}

/** The app root under the behaviour runner: installs the mailbox, mounts each case's fixture as the whole app, runs, reports. */
export function BehaviourContractsRoot({
  cases,
  runner,
  platform,
  packageVersion,
  selection,
  declared,
  onReport,
}: BehaviourContractsRootProps): React.JSX.Element {
  const [element, setElement] = React.useState<React.ReactElement | null>(null);
  const [generation, setGeneration] = React.useState(0);
  const layoutWaiter = React.useRef<(() => void) | null>(null);
  const started = React.useRef(false);

  const mount = React.useCallback<MountFunction>(next => {
    return new Promise<void>(resolve => {
      layoutWaiter.current =
        next === null ? null : () => void nextFrame().then(resolve);
      setElement(next);
      setGeneration(value => value + 1);
      if (next === null) void nextFrame().then(resolve);
    });
  }, []);

  React.useEffect(() => {
    if (started.current) return undefined;
    started.current = true;
    const mailbox = createBehaviourMailbox();
    const uninstall = installMailbox(mailbox);
    const ids = parseBehaviourSelection(selection);
    void runBehaviourCases({
      cases,
      mailbox,
      mount,
      runner,
      platform,
      packageVersion,
      ...(ids === undefined ? null : {ids}),
      declared,
    }).then(report => onReport?.(report));
    // The mailbox stays installed after the run so the runner can read report(); the next mount replaces it.
    return uninstall;
  }, [
    cases,
    declared,
    mount,
    onReport,
    packageVersion,
    platform,
    runner,
    selection,
  ]);

  const onLayout = React.useCallback((_event: LayoutChangeEvent) => {
    const waiter = layoutWaiter.current;
    layoutWaiter.current = null;
    waiter?.();
  }, []);

  return (
    <View
      key={generation}
      style={{flex: 1}}
      onLayout={onLayout}
      testID="behaviour-contracts-root">
      {element}
    </View>
  );
}
