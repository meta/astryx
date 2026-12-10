// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The behaviour cases' own checks under Jest: every case is well formed (a unique `<area>.<slug>` id, a contract the
 * package declares or a protocol, a pinned bug, a known starting device), the fixture app mounts over the JS stand-in
 * hosts and registers its probes and navigation ref, and one case (`nav.push-pop`) runs end to end against a scripted
 * host that presses the fixture's buttons. The cases' real verdicts come from the Simulator.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {mockNavigationHosts} from '../../../platform/src/testing';
import type {NavigationHostsMock} from '../../../platform/src/testing';
import {
  createBehaviourMailbox,
  createContractDriver,
  resetBehaviourProbes,
  runBehaviourCases,
} from '../../../platform/src/testing/behaviour/runtime';
import type {BehaviourMailbox} from '../../../platform/src/testing/behaviour/runtime';
import type {HostStep} from '../../../platform/src/testing/behaviour/types';
import {BEHAVIOUR_CASES} from './cases';
import {BEHAVIOUR_DECLARED, declaredRevisions} from './declared';
import {ContractApp, LATE_LIST_MS, LargeTitleApp, stackNames} from './fixtures';

const PROTOCOLS = new Set(['AstryxRouter']);
const DEVICES = new Set([
  'iphone-17-pro',
  'iphone-duo-outer',
  'iphone-duo-inner',
  'iphone-se',
  'ipad',
]);
/** The launch text sizes the runners map (UIKit content size categories, short form); a typo would launch at the default on one runner and fail on another. */
const TEXT_SIZES = new Set([
  'XS',
  'S',
  'M',
  'L',
  'XL',
  'XXL',
  'XXXL',
  'AX-M',
  'AX-L',
  'AX-XL',
  'AX-XXL',
  'AX-XXXL',
]);

let hosts: NavigationHostsMock;
let tree: ReactTestRenderer | null = null;

// The cases wait on real timers (the runners' clocks); the library's Jest config fakes them by default.
beforeAll(() => {
  jest.useRealTimers();
});

beforeEach(() => {
  hosts = mockNavigationHosts({autoDismiss: true});
});
afterEach(() => {
  if (tree) act(() => tree!.unmount());
  tree = null;
  hosts.restore();
});

/** Renders the runner root's element with the test renderer (the runner's `mount`). */
async function mount(element: React.ReactElement | null): Promise<void> {
  await act(async () => {
    if (tree) tree.update(element ?? <></>);
    else tree = renderer.create(element ?? <></>);
  });
}

describe('behaviour cases', () => {
  test('every case is well formed', () => {
    const problems: string[] = [];
    const ids = new Set<string>();
    for (const test of BEHAVIOUR_CASES) {
      if (
        !/^(nav|back|presentation|insets)\.[a-z0-9]+(-[a-z0-9]+)*$/.test(
          test.id,
        )
      )
        problems.push(`${test.id}: id is not <area>.<kebab-slug>`);
      if (ids.has(test.id)) problems.push(`${test.id}: duplicate id`);
      ids.add(test.id);
      const {name, revision} = test.contract;
      const key =
        test.contract.kind === undefined
          ? name
          : `${test.contract.kind}:${name}`;
      if (!PROTOCOLS.has(name) && BEHAVIOUR_DECLARED[key] === undefined)
        problems.push(
          `${test.id}: contract ${key} is neither in contracts.json nor a protocol`,
        );
      // A case may lead the line (a revision still in a merge queue): it skips on builds that declare less.
      if (
        revision !== undefined &&
        (!Number.isInteger(revision) || revision < 1)
      )
        problems.push(
          `${test.id}: revision ${revision} is not a positive integer`,
        );
      if (test.guards.trim() === '')
        problems.push(`${test.id}: guards nothing`);
      if (test.device !== undefined && !DEVICES.has(test.device))
        problems.push(`${test.id}: unknown device ${test.device}`);
      if (
        test.contentSizeCategory !== undefined &&
        !TEXT_SIZES.has(test.contentSizeCategory)
      )
        problems.push(
          `${test.id}: unknown contentSizeCategory ${test.contentSizeCategory}`,
        );
    }
    expect(problems).toEqual([]);
    expect(BEHAVIOUR_CASES.length).toBeGreaterThanOrEqual(15);
  });

  test('nav.push-pop runs end to end over the stand-in hosts with a scripted host', async () => {
    const mailbox: BehaviourMailbox = createBehaviourMailbox();
    let stopped = false;
    const answer = (step: HostStep): unknown => {
      if (step.do === 'tap') {
        const target = tree!.root.findAll(
          node =>
            node.props.testID === `${step.testID}` &&
            typeof node.props.onPress === 'function',
        )[0];
        if (!target) return new Error(`not-found: ${step.testID}`);
        act(() => target.props.onPress());
        return null;
      }
      if (step.do === 'bars') {
        const top = tree!.root.findAll(
          node =>
            typeof node.props.testID === 'string' &&
            node.props.testID.startsWith('screen-'),
        );
        return {
          navBar: null,
          tabBar: null,
          tabBarHittable: true,
          backButton: top.some(node => node.props.testID === 'screen-Article'),
        };
      }
      return new Error(`unsupported-step: ${step.do}`);
    };
    const pump = (): void => {
      if (stopped) return;
      const next = mailbox.pending();
      if (next) {
        const result = answer(next.step);
        if (result instanceof Error) mailbox.reject(next.seq, result.message);
        else mailbox.resolve(next.seq, result);
      }
      setTimeout(pump, 5);
    };
    setTimeout(pump, 5);
    const report = await runBehaviourCases({
      cases: BEHAVIOUR_CASES,
      ids: ['nav.push-pop'],
      mailbox,
      mount,
      runner: 'jest',
      platform: 'ios',
      packageVersion: '0.0.0-test',
      declared: BEHAVIOUR_DECLARED,
    });
    stopped = true;
    expect(
      report.suites[0]!.tests.map(test => [
        test.name,
        test.status,
        test.message ?? '',
      ]),
    ).toEqual([['nav.push-pop', 'passed', '']]);
    expect(report.known).toContain('insets.side-insets-duo-column');
  }, 20000);

  test('the declared table reads contracts.json: kind-qualified always, bare where unique', () => {
    expect(BEHAVIOUR_DECLARED['view:AstryxStackScreen']).toBe(1);
    expect(BEHAVIOUR_DECLARED.AstryxStackScreen).toBe(
      BEHAVIOUR_DECLARED['view:AstryxStackScreen'],
    );
    const table = declaredRevisions(
      {
        'view:A': {name: 'A', kind: 'view', revision: 2},
        'module:A': {name: 'A', kind: 'module', revision: 1},
        'view:B': {name: 'B', kind: 'view', revision: 3},
      },
      'ios',
    );
    expect(table).toEqual({'view:A': 2, 'module:A': 1, 'view:B': 3, B: 3});
    const perPlatform = {
      'view:C': {name: 'C', kind: 'view', revision: 4, revisions: {ios: 4}},
      'protocol:R': {
        name: 'R',
        kind: 'protocol',
        revision: 1,
        revisions: {ios: 1, android: 1},
      },
    };
    expect(declaredRevisions(perPlatform, 'android')).toEqual({
      'protocol:R': 1,
      R: 1,
    });
    expect(declaredRevisions(perPlatform, 'ios')).toEqual({
      'view:C': 4,
      C: 4,
      'protocol:R': 1,
      R: 1,
    });
  });

  test('the fixture mounts as the root and exposes its tabs and stacks', async () => {
    resetBehaviourProbes();
    const driver = createContractDriver(createBehaviourMailbox(), mount);
    await driver.mount(<ContractApp />);
    expect(driver.probe('screen-Feed')).toMatchObject({route: 'Feed'});
    expect(stackNames(driver.navigation().getRootState(), 'Home')).toEqual([
      'Feed',
    ]);
  });

  test("the large-title fixture mounts its first screen, the late list's after a delay, and pushes", async () => {
    resetBehaviourProbes();
    const driver = createContractDriver(createBehaviourMailbox(), mount);
    await driver.mount(<LargeTitleApp />);
    expect(driver.probe('screen-Arrival')).toMatchObject({route: 'Arrival'});
    expect(driver.navigation().getCurrentRoute()?.name).toBe('Arrival');
    expect(
      tree!.root.findAll(node => node.props.testID === 'arrival-row-0').length,
    ).toBeGreaterThan(0);
    const open = tree!.root.findAll(
      node =>
        node.props.testID === 'go-open-pushed' &&
        typeof node.props.onPress === 'function',
    )[0]!;
    act(() => open.props.onPress());
    await driver.waitFor(
      () => driver.navigation().getCurrentRoute()?.name === 'Pushed',
      {message: 'Pushed focused'},
    );
    await mount(null);
    resetBehaviourProbes();
    // The late list's delay runs on Jest's clock: on wall time a slow mount (a loaded runner) can outlast the delay, and
    // the first read would already see the list. The clock proves both edges: not before the delay, and right at it.
    jest.useFakeTimers();
    try {
      await driver.mount(<LargeTitleApp root="late-list" />);
      expect(driver.probe('screen-ArrivalList')).toMatchObject({
        route: 'ArrivalList',
        ready: false,
      });
      // The late mount is a timer's state update: advance inside act (the test renderer flushes updates there).
      act(() => jest.advanceTimersByTime(LATE_LIST_MS - 1));
      expect(driver.probe('screen-ArrivalList')).toMatchObject({ready: false});
      expect(
        tree!.root.findAll(node => node.props.testID === 'list-row-0'),
      ).toHaveLength(0);
      act(() => jest.advanceTimersByTime(1));
      expect(driver.probe('screen-ArrivalList')).toMatchObject({ready: true});
      expect(
        tree!.root.findAll(node => node.props.testID === 'list-row-0').length,
      ).toBeGreaterThan(0);
      act(() => tree!.unmount());
      tree = null;
    } finally {
      jest.useRealTimers();
    }
  }, 10000);
});
