// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The behaviour runtime without a host: the mailbox's queue and settling, the skip rule (an older declared revision
 * skips, a runner that lacks a step fails), unknown ids and timeouts.
 * The cases themselves run on the Simulator (its host takes the steps); here a scripted host answers.
 */
import {
  createBehaviourMailbox,
  createContractDriver,
  deliverBehaviourHostURL,
  isBehaviourHostURL,
  parseBehaviourHostURL,
  parseBehaviourSelection,
  runBehaviourCases,
  skipReason,
} from './runtime';
import type {BehaviourMailbox} from './runtime';
import type {BehaviourCase, HostStep} from './types';

const noMount = async (): Promise<void> => undefined;

/** Answers every pending step with `answer(step)` (a value, or an Error to reject with its message) until the run is done. */
function pump(
  mailbox: BehaviourMailbox,
  answer: (step: HostStep) => unknown,
): () => void {
  let stopped = false;
  const tick = (): void => {
    if (stopped) return;
    const next = mailbox.pending();
    if (next) {
      const result = answer(next.step);
      if (result instanceof Error) mailbox.reject(next.seq, result.message);
      else mailbox.resolve(next.seq, result);
    }
    if (mailbox.state() !== 'done') setTimeout(tick, 1);
  };
  setTimeout(tick, 1);
  return () => {
    stopped = true;
  };
}

const DECLARED = {
  'view:AstryxStackHost': 2,
  AstryxStackHost: 2,
  'view:AstryxStackScreen': 3,
  AstryxStackScreen: 3,
};
const base = {
  runner: 'jest' as const,
  platform: 'ios',
  packageVersion: '0.0.0-test',
  declared: DECLARED,
};

describe('behaviour runtime', () => {
  test('the mailbox queues steps in order and settles each by seq', async () => {
    const mailbox = createBehaviourMailbox();
    const a = mailbox.perform<number>({do: 'window'});
    const b = mailbox.perform<number>({do: 'bars'});
    expect(mailbox.pending()).toEqual({seq: 1, step: {do: 'window'}});
    mailbox.resolve(1, 7);
    expect(mailbox.pending()).toEqual({seq: 2, step: {do: 'bars'}});
    mailbox.reject(2, 'unsupported-step: bars');
    await expect(a).resolves.toBe(7);
    await expect(b).rejects.toThrow('unsupported-step: bars');
    expect(mailbox.pending()).toBeNull();
    expect(mailbox.report()).toBeNull();
  });

  test("the driver's scroll is the host's vertical pan step: its testID and dy, settled by the host's answer", async () => {
    const mailbox = createBehaviourMailbox();
    const driver = createContractDriver(mailbox, noMount);
    const done = driver.scroll('arrival-scroll', 240);
    expect(mailbox.pending()).toEqual({
      seq: 1,
      step: {do: 'scroll', testID: 'arrival-scroll', dy: 240},
    });
    mailbox.resolve(1, null);
    await done;
    const refused = driver.scroll('arrival-scroll', -600);
    expect(mailbox.pending()).toEqual({
      seq: 2,
      step: {do: 'scroll', testID: 'arrival-scroll', dy: -600},
    });
    mailbox.reject(2, 'unsupported-step: scroll');
    await expect(refused).rejects.toThrow('unsupported-step: scroll');
    const offset = driver.scrollOffset('arrival-scroll');
    expect(mailbox.pending()).toEqual({
      seq: 3,
      step: {do: 'scrollOffset', testID: 'arrival-scroll'},
    });
    mailbox.resolve(3, {x: 0, y: -158});
    await expect(offset).resolves.toEqual({x: 0, y: -158});
  });

  test('a case passes, fails with the host rejection code, or skips on an older declared revision', async () => {
    const cases: BehaviourCase[] = [
      {
        id: 'x.pass',
        title: 'pass',
        contract: {name: 'AstryxStackHost', revision: 1},
        guards: 'test',
        run: async d =>
          d.expect(await d.bars()).toMatchObject({backButton: false}),
      },
      {
        id: 'x.no-back',
        title: 'no back',
        contract: {name: 'AstryxStackHost', revision: 1},
        guards: 'test',
        run: async d => d.back(),
      },
      {
        id: 'x.newer',
        title: 'newer',
        contract: {name: 'AstryxStackScreen', revision: 99},
        guards: 'test',
        run: async () => undefined,
      },
      {
        id: 'x.android',
        title: 'android only',
        contract: {name: 'AstryxRouter'},
        guards: 'test',
        platforms: ['android'],
        run: async () => undefined,
      },
      {
        id: 'x.predates',
        title: 'predates',
        contract: {name: 'AstryxRouter'},
        guards: 'test',
        run: async d => d.skip('no useContentWidth export'),
      },
    ];
    const mailbox = createBehaviourMailbox();
    const stop = pump(mailbox, step =>
      step.do === 'back'
        ? new Error('no-back: the root has no back item')
        : {
            navBar: null,
            tabBar: null,
            tabBarHittable: false,
            backButton: false,
          },
    );
    const report = await runBehaviourCases({
      ...base,
      cases,
      mailbox,
      mount: noMount,
    });
    stop();
    const tests = report.suites[0]!.tests;
    expect(tests.map(test => [test.name, test.status])).toEqual([
      ['x.pass', 'passed'],
      ['x.no-back', 'failed'],
      ['x.newer', 'skipped'],
      ['x.android', 'skipped'],
      ['x.predates', 'skipped'],
    ]);
    expect(tests[4]!.reason).toBe('build: no useContentWidth export');
    expect(tests[1]!.message).toContain('no-back:');
    expect(tests[2]!.reason).toContain('needs r99');
    expect(report.declared).toEqual(DECLARED);
    expect(report.runner).toBe('doubles');
    expect(report.contracts['x.newer']).toEqual({
      name: 'AstryxStackScreen',
      revision: 99,
    });
    expect(mailbox.report()).toBe(report);
  });

  test('a case without a revision never skips on revisions; an undeclared contract with a revision skips', () => {
    const at = (contract: BehaviourCase['contract']): BehaviourCase => ({
      id: 'x',
      title: 'x',
      contract,
      guards: 'test',
      run: async () => undefined,
    });
    expect(skipReason(at({name: 'AstryxRouter'}), {}, 'ios')).toBeNull();
    expect(
      skipReason(at({name: 'AstryxRouter', revision: 1}), {}, 'ios'),
    ).toContain('does not declare AstryxRouter');
    expect(
      skipReason(
        at({name: 'AstryxStackScreen', revision: 3}),
        {AstryxStackScreen: 3},
        'ios',
      ),
    ).toBeNull();
    const ios26: BehaviourCase = {
      ...at({name: 'AstryxRouter'}),
      minimumOS: {ios: 26},
    };
    expect(skipReason(ios26, {}, 'ios', 18)).toBe(
      "os: ios 18 is below the case's ios 26",
    );
    expect(skipReason(ios26, {}, 'ios', 26)).toBeNull();
    expect(
      skipReason(
        at({name: 'AstryxDatePicker', revision: 1, kind: 'view'}),
        {'view:AstryxDatePicker': 1},
        'ios',
      ),
    ).toBeNull();
    expect(
      skipReason(
        at({name: 'AstryxDatePicker', revision: 1}),
        {'view:AstryxDatePicker': 1},
        'ios',
      ),
    ).toContain('does not declare AstryxDatePicker');
  });

  test('an unknown id fails the run, and a selection runs only its ids', async () => {
    const ran: string[] = [];
    const cases: BehaviourCase[] = ['a.one', 'a.two'].map(id => ({
      id,
      title: id,
      contract: {name: 'AstryxRouter'},
      guards: 'test',
      run: async () => void ran.push(id),
    }));
    const mailbox = createBehaviourMailbox();
    const report = await runBehaviourCases({
      ...base,
      cases,
      mailbox,
      mount: noMount,
      ids: ['a.two', 'a.nope'],
    });
    expect(ran).toEqual(['a.two']);
    expect(
      report.suites[0]!.tests.map(test => [test.name, test.status]),
    ).toEqual([
      ['a.nope', 'failed'],
      ['a.two', 'passed'],
    ]);
  });

  test('a case that never finishes fails with a timeout', async () => {
    const cases: BehaviourCase[] = [
      {
        id: 't.hang',
        title: 'hang',
        contract: {name: 'AstryxRouter'},
        guards: 'test',
        timeoutMs: 20,
        run: () => new Promise<void>(() => undefined),
      },
    ];
    const report = await runBehaviourCases({
      ...base,
      cases,
      mailbox: createBehaviourMailbox(),
      mount: noMount,
    });
    expect(report.suites[0]!.tests[0]).toMatchObject({
      status: 'failed',
      message: expect.stringContaining('timeout:'),
    });
  });

  test('the Simulator answers through host-channel links', () => {
    expect(
      isBehaviourHostURL(
        'astryxneutral://behaviour-host/resolve?seq=3&result=1',
      ),
    ).toBe(true);
    expect(isBehaviourHostURL('astryx-contracts://search/result/abc')).toBe(
      false,
    );
    expect(
      parseBehaviourHostURL(
        `astryxneutral://behaviour-host/resolve?seq=3&result=${encodeURIComponent('{"x":0,"y":94}')}`,
      ),
    ).toEqual({kind: 'resolve', seq: 3, result: {x: 0, y: 94}});
    expect(
      parseBehaviourHostURL(
        'astryx://behaviour-host/reject?seq=4&message=no-back%3A+none',
      ),
    ).toEqual({kind: 'reject', seq: 4, message: 'no-back: none'});
    expect(
      parseBehaviourHostURL('astryx://behaviour-host/resolve?seq=5'),
    ).toEqual({kind: 'resolve', seq: 5, result: null});
    expect(
      parseBehaviourHostURL('astryx://behaviour-host/resolve?seq=0&result=1'),
    ).toBeNull();
    expect(
      parseBehaviourHostURL(
        'astryx://behaviour-host/resolve?seq=2&result=%7Bbad',
      ),
    ).toBeNull();
    expect(isBehaviourHostURL('astryx://behaviour-host?seq=1')).toBe(true);
    expect(
      parseBehaviourHostURL('astryx://behaviour-host/resolve?seq=6&run=abc'),
    ).toEqual({kind: 'resolve', seq: 6, result: null, run: 'abc'});
  });

  test('a host-channel answer reaches the installed mailbox only for its own run', async () => {
    const mailbox = createBehaviourMailbox();
    const scope = globalThis as unknown as Record<string, unknown>;
    scope.__astryxContractHost = mailbox;
    try {
      const step = mailbox.perform<number>({do: 'window'});
      expect(
        deliverBehaviourHostURL(
          'astryx://behaviour-host/resolve?seq=1&result=1&run=stale',
        ),
      ).toBe(false);
      expect(mailbox.pending()).not.toBeNull();
      expect(
        deliverBehaviourHostURL(
          `astryx://behaviour-host/resolve?seq=1&result=7&run=${mailbox.run}`,
        ),
      ).toBe(true);
      await expect(step).resolves.toBe(7);
    } finally {
      delete scope.__astryxContractHost;
    }
  });

  test('the launch setting selects every case or a list', () => {
    expect(parseBehaviourSelection('1')).toBeUndefined();
    expect(parseBehaviourSelection('all')).toBeUndefined();
    expect(
      parseBehaviourSelection(' nav.push-pop, back.native-back-pops-one '),
    ).toEqual(['nav.push-pop', 'back.native-back-pops-one']);
  });
});
