// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The device runner's harness (contracts/runner.ts) against Jest's own `expect`: for the matcher subset the suites use,
 * the two must pass and fail on the same values — the suites answer the same way on a device as under Jest — and a
 * failure's message carries what was expected and received. Then the runner itself: order, async tests, thrown errors,
 * the time limit, and the report over the doubles (the same verdicts contracts.test.ts gets from Jest).
 */
import * as storageEntry from '../storage/index';
import * as networkEntry from '../network/index';
import {
  mockNavigationCapability,
  mockNetworkCapability,
  mockStorageCapability,
  resetPlatformForTesting,
} from '../testing/index';
import {CONTRACTS} from './index';
import {
  ContractAssertionError,
  contractExpect,
  countContractTests,
  describeFailure,
  formatValue,
  isEqual,
  matchesSubset,
  reportHarness,
  runContracts,
} from './runner';
import type {ContractTestReport} from './types';

afterEach(() => resetPlatformForTesting());

/** Whether Jest's matcher passes on the pair (its thrown assertion is the failing verdict). */
const jestPasses = (run: () => void): boolean => {
  try {
    run();
    return true;
  } catch (error) {
    if (error instanceof ContractAssertionError) throw error;
    return false;
  }
};
const harnessPasses = (run: () => void): boolean => {
  try {
    run();
    return true;
  } catch (error) {
    if (!(error instanceof ContractAssertionError)) throw error;
    return false;
  }
};

const cyclic: Record<string, unknown> = {name: 'loop'};
cyclic.self = cyclic;
const cyclicToo: Record<string, unknown> = {name: 'loop'};
cyclicToo.self = cyclicToo;
class Point {
  constructor(
    readonly x: number,
    readonly y: number,
  ) {}
}

/** Pairs a contract suite reaches for, and the corners of recursive equality (undefined keys, holes, types, cycles, collections). */
const EQUALITY_PAIRS: ReadonlyArray<[unknown, unknown]> = [
  [1, 1],
  [1, 2],
  [0, -0],
  [NaN, NaN],
  ['a', 'a'],
  ['a', 'b'],
  [null, undefined],
  [undefined, undefined],
  [true, 'true'],
  [{ok: true}, {ok: true}],
  [{ok: true}, {ok: false, reason: 'no-module'}],
  [
    {ok: true, value: null},
    {ok: true, value: null},
  ],
  [{ok: true, value: undefined}, {ok: true}],
  [
    {ok: true, value: undefined},
    {ok: true, value: null},
  ],
  [{a: {b: [1, 2, {c: 3}]}}, {a: {b: [1, 2, {c: 3}]}}],
  [{a: {b: [1, 2, {c: 3}]}}, {a: {b: [1, 2, {c: 4}]}}],
  [
    [1, 2],
    [1, 2],
  ],
  [
    [1, 2],
    [2, 1],
  ],
  [
    [1, 2],
    [1, 2, 3],
  ],
  [[], {}],
  [{length: 0}, []],
  [[undefined], [,]], // eslint-disable-line no-sparse-arrays
  [new Point(1, 2), {x: 1, y: 2}],
  [new Date(0), new Date(0)],
  [new Date(0), new Date(1)],
  [new Date(0), 0],
  [/a/g, /a/g],
  [/a/g, /a/i],
  [new Error('x'), new Error('x')],
  [new Error('x'), new Error('y')],
  [new Map([['a', 1]]), new Map([['a', 1]])],
  [new Map([['a', 1]]), new Map([['a', 2]])],
  [new Map([[{k: 1}, 'v']]), new Map([[{k: 1}, 'v']])],
  [new Set([1, 2]), new Set([2, 1])],
  [new Set([1, 2]), new Set([1, 3])],
  [new Set([{a: 1}]), new Set([{a: 1}])],
  [new Map([['a', 1]]), {a: 1}],
  [cyclic, cyclicToo],
  [cyclic, {name: 'loop', self: {name: 'loop'}}],
  [() => 1, () => 1],
  [Symbol.for('s'), Symbol.for('s')],
  [{[Symbol.for('k')]: 1}, {[Symbol.for('k')]: 1}],
  [{[Symbol.for('k')]: 1}, {[Symbol.for('k')]: 2}],
  [{a: 1}, Object.create(null, {a: {value: 1, enumerable: true}})],
  [10n, 10n],
  [10n, 11n],
];

describe('the harness matchers agree with Jest', () => {
  it.each(
    EQUALITY_PAIRS.map((pair, index) => [index, pair[0], pair[1]] as const),
  )('toEqual pair %i', (_index, a, b) => {
    const jest = jestPasses(() => expect(a).toEqual(b));
    expect(isEqual(a, b)).toBe(jest);
    expect(harnessPasses(() => contractExpect(a).toEqual(b))).toBe(jest);
    expect(harnessPasses(() => contractExpect(a).not.toEqual(b))).toBe(!jest);
  });

  it.each([
    [{ok: true, reason: 'x', extra: 1}, {ok: true}],
    [{ok: true}, {ok: true, reason: 'x'}],
    [
      {ok: false, reason: 'no-module'},
      {ok: false, reason: 'invalid-key'},
    ],
    [{a: {b: 1, c: 2}, d: 3}, {a: {b: 1}}],
    [{a: {b: 1, c: 2}, d: 3}, {a: {b: 2}}],
    [{a: [{b: 1, c: 2}]}, {a: [{b: 1}]}],
    [{a: [{b: 1, c: 2}, {b: 3}]}, {a: [{b: 1}]}],
    [{a: [1, 2, 3]}, {a: [1, 2, 3]}],
    [{a: [1, 2, 3]}, {a: [1, 2]}],
    [{a: undefined}, {a: undefined}],
    [{b: 1}, {a: undefined}],
    [{a: null}, {a: null}],
    [{a: null}, {a: undefined}],
    [{d: new Date(0)}, {d: new Date(0)}],
    [{d: new Date(0)}, {d: new Date(1)}],
    [new Point(1, 2), {x: 1}],
    [[{a: 1, b: 2}], [{a: 1}]],
    [[1, 2], [1]],
    [{a: {b: {c: {d: 1, e: 2}}}}, {a: {b: {c: {d: 1}}}}],
    [{a: {b: {c: {d: 1, e: 2}}}}, {a: {b: {c: {e: 3}}}}],
    [{a: 1}, {}],
    [
      Object.assign(Object.create({inherited: 1}), {own: 2}),
      {inherited: 1, own: 2},
    ],
  ] as ReadonlyArray<[object, object]>)(
    'toMatchObject %#',
    (received, expected) => {
      const jest = jestPasses(() => expect(received).toMatchObject(expected));
      expect(matchesSubset(received, expected)).toBe(jest);
      expect(
        harnessPasses(() => contractExpect(received).toMatchObject(expected)),
      ).toBe(jest);
      expect(
        harnessPasses(() =>
          contractExpect(received).not.toMatchObject(expected),
        ),
      ).toBe(!jest);
    },
  );

  it.each([
    [[1, 2, 3], 2],
    [[1, 2, 3], 4],
    [[{a: 1}], {a: 1}],
    [['x', 'y'], 'x'],
    ['no-module', 'module'],
    ['no-module', 'linked'],
    [new Set(['a']), 'a'],
    [new Set(['a']), 'b'],
    [[NaN], NaN],
  ] as ReadonlyArray<[unknown, unknown]>)('toContain %#', (received, item) => {
    const jest = jestPasses(() => expect(received).toContain(item));
    expect(harnessPasses(() => contractExpect(received).toContain(item))).toBe(
      jest,
    );
    expect(
      harnessPasses(() => contractExpect(received).not.toContain(item)),
    ).toBe(!jest);
  });

  it.each([
    [1, 1],
    [1, 2],
    [2, 1],
    [1, NaN],
    [Infinity, 1],
    [-0, 0],
  ] as ReadonlyArray<[number, number]>)(
    'toBeGreaterThanOrEqual %#',
    (received, expected) => {
      const jest = jestPasses(() =>
        expect(received).toBeGreaterThanOrEqual(expected),
      );
      expect(
        harnessPasses(() =>
          contractExpect(received).toBeGreaterThanOrEqual(expected),
        ),
      ).toBe(jest);
    },
  );

  it.each([1, 0, '', 'a', null, undefined, [], {}, NaN, -0] as const)(
    'toBeTruthy, toBeNull, toBe on %p',
    value => {
      expect(harnessPasses(() => contractExpect(value).toBeTruthy())).toBe(
        jestPasses(() => expect(value).toBeTruthy()),
      );
      expect(harnessPasses(() => contractExpect(value).not.toBeTruthy())).toBe(
        jestPasses(() => expect(value).not.toBeTruthy()),
      );
      expect(harnessPasses(() => contractExpect(value).toBeNull())).toBe(
        jestPasses(() => expect(value).toBeNull()),
      );
      expect(harnessPasses(() => contractExpect(value).toBe(value))).toBe(
        jestPasses(() => expect(value).toBe(value)),
      );
      expect(harnessPasses(() => contractExpect(value).toBe(0))).toBe(
        jestPasses(() => expect(value).toBe(0)),
      );
    },
  );

  it("a matcher the value cannot take fails under .not as well, as Jest's matcher errors do", () => {
    expect(() => contractExpect(5).toContain(5)).toThrow(
      /received value must be an array/,
    );
    expect(() => contractExpect(5).not.toContain(5)).toThrow(
      /received value must be an array/,
    );
    expect(() => contractExpect('abc').toContain(1)).toThrow(
      /must be a string/,
    );
    expect(() => contractExpect(null).toMatchObject({})).toThrow(
      /received value must be a non-null object/,
    );
    expect(() =>
      contractExpect({}).toMatchObject(null as unknown as object),
    ).toThrow(/expected value must be a non-null object/);
    expect(() => contractExpect('1').toBeGreaterThanOrEqual(1)).toThrow(
      /received value must be a number/,
    );
    expect(() =>
      contractExpect(1).toBeGreaterThanOrEqual('1' as unknown as number),
    ).toThrow(/expected value must be a number/);
  });
});

describe('failure messages', () => {
  const failure = (run: () => void): ContractAssertionError => {
    try {
      run();
    } catch (error) {
      if (error instanceof ContractAssertionError) return error;
      throw error;
    }
    throw new Error('passed');
  };

  it("name the matcher and show both values, Jest's way", () => {
    const error = failure(() =>
      contractExpect({ok: false, reason: 'no-module'}).toEqual({ok: true}),
    );
    expect(error.matcher).toBe('toEqual');
    expect(error.message).toBe(
      'expect(received).toEqual(expected) // deep equality\n\nExpected: {"ok": true}\nReceived: {"ok": false, "reason": "no-module"}',
    );
    expect(failure(() => contractExpect(2).toBe(1)).message).toBe(
      'expect(received).toBe(expected) // Object.is equality\n\nExpected: 1\nReceived: 2',
    );
    expect(failure(() => contractExpect(1).not.toBe(1)).message).toBe(
      'expect(received).not.toBe(expected) // Object.is equality\n\nExpected: not 1\nReceived: 1',
    );
    expect(failure(() => contractExpect(0).toBeTruthy()).message).toBe(
      'expect(received).toBeTruthy()\n\nReceived: 0',
    );
    expect(failure(() => contractExpect('x').toBeNull()).message).toBe(
      'expect(received).toBeNull()\n\nReceived: "x"',
    );
    expect(failure(() => contractExpect(['a']).toContain('b')).message).toBe(
      'expect(received).toContain(expected)\n\nExpected: "b"\nReceived: ["a"]',
    );
    expect(
      failure(() => contractExpect(1).toBeGreaterThanOrEqual(2)).message,
    ).toBe(
      'expect(received).toBeGreaterThanOrEqual(expected)\n\nExpected: >= 2\nReceived: 1',
    );
    expect(
      failure(() => contractExpect({a: 1}).toMatchObject({a: 2})).message,
    ).toBe(
      'expect(received).toMatchObject(expected)\n\nExpected: {"a": 2}\nReceived: {"a": 1}',
    );
  });

  it('format every value on one line, keys sorted, cycles marked', () => {
    expect(formatValue({b: [1, 'two', null, undefined], a: {c: true}})).toBe(
      '{"a": {"c": true}, "b": [1, "two", null, undefined]}',
    );
    expect(formatValue(cyclic)).toBe('{"name": "loop", "self": [Circular]}');
    expect(formatValue(new Map([['k', new Set([1])]]))).toBe(
      'Map {"k" => Set {1}}',
    );
    expect(formatValue(new Date(0))).toBe('1970-01-01T00:00:00.000Z');
    expect(formatValue(/a/g)).toBe('/a/g');
    expect(formatValue(() => 1)).toBe('[Function anonymous]');
    expect(formatValue(function named() {})).toBe('[Function named]');
    expect(formatValue(new TypeError('bad'))).toBe('[TypeError: bad]');
    expect(formatValue(-0)).toBe('-0');
    expect(formatValue(10n)).toBe('10n');
    expect(formatValue(Symbol('s'))).toBe('Symbol(s)');
    expect(formatValue({[Symbol.for('k')]: 1, a: 2})).toBe(
      '{"a": 2, Symbol(k): 1}',
    );
  });

  it('describe a thrown value: the assertion message, Name: message for an error, the words of anything else', () => {
    expect(describeFailure(failure(() => contractExpect(2).toBe(1)))).toMatch(
      /^expect\(received\)\.toBe/,
    );
    expect(describeFailure(new TypeError('x is not a function'))).toBe(
      'TypeError: x is not a function',
    );
    expect(describeFailure('plain')).toBe('Threw "plain"');
    expect(describeFailure(undefined)).toBe('Threw undefined');
  });
});

describe('reportHarness', () => {
  it('runs the registered tests in order, awaiting each, and reports status, message and a duration', async () => {
    const harness = reportHarness();
    const order: string[] = [];
    harness.test('sync pass', () => {
      order.push('a');
    });
    harness.test('async pass', async () => {
      await new Promise(resolve => setTimeout(resolve, 5));
      order.push('b');
    });
    harness.test('assertion fails', () => {
      order.push('c');
      harness.expect(1).toBe(2);
    });
    harness.test('async rejection', async () => {
      order.push('d');
      throw new TypeError('boom');
    });
    harness.test('after the failures', () => {
      order.push('e');
    });
    expect(harness.testNames()).toEqual([
      'sync pass',
      'async pass',
      'assertion fails',
      'async rejection',
      'after the failures',
    ]);
    const seen: string[] = [];
    const reports = await harness.run({
      onTest: test => seen.push(`${test.name}:${test.status}`),
    });
    expect(order).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(reports.map(test => [test.name, test.status])).toEqual([
      ['sync pass', 'passed'],
      ['async pass', 'passed'],
      ['assertion fails', 'failed'],
      ['async rejection', 'failed'],
      ['after the failures', 'passed'],
    ]);
    expect(reports[2]!.message).toBe(
      'expect(received).toBe(expected) // Object.is equality\n\nExpected: 2\nReceived: 1',
    );
    expect(reports[3]!.message).toBe('TypeError: boom');
    expect(reports[0]!.message).toBeUndefined();
    expect(
      reports.every(
        test => Number.isInteger(test.durationMs) && test.durationMs >= 0,
      ),
    ).toBe(true);
    expect(reports[1]!.durationMs).toBeGreaterThanOrEqual(4);
    expect(seen).toEqual(reports.map(test => `${test.name}:${test.status}`));
  });

  it('a test still pending after the limit fails as timed out and the run goes on', async () => {
    const harness = reportHarness();
    harness.test('never settles', () => new Promise<void>(() => undefined));
    harness.test('next', () => undefined);
    const reports = await harness.run({timeoutMs: 20});
    expect(reports.map(test => test.status)).toEqual(['failed', 'passed']);
    expect(reports[0]!.message).toBe(
      'Error: Timed out after 20 ms (later tests in this suite may be affected)',
    );
  });

  it('refuses a test registered while running', async () => {
    const harness = reportHarness();
    harness.test('registers another', () => {
      harness.test('late', () => undefined);
    });
    const [report] = await harness.run();
    expect(report).toMatchObject({
      status: 'failed',
      message: expect.stringContaining('registered while the suite runs'),
    });
  });
});

describe('runContracts', () => {
  it("reports every entry given, in CONTRACTS order, with the run's identity", async () => {
    mockStorageCapability();
    mockNetworkCapability();
    const progress: string[] = [];
    const report = await runContracts(
      {network: networkEntry, storage: storageEntry},
      {
        runner: 'doubles',
        platform: 'jest',
        packageVersion: '0.1.0-test',
        onTest: (suite, test) => progress.push(`${suite}/${test.status}`),
      },
    );
    expect(report).toMatchObject({
      runner: 'doubles',
      platform: 'jest',
      packageVersion: '0.1.0-test',
    });
    expect(Number.isNaN(Date.parse(report.startedAt))).toBe(false);
    expect(report.suites.map(suite => suite.name)).toEqual([
      'storage',
      'network',
    ]);
    for (const suite of report.suites) {
      expect(suite.tests.length).toBeGreaterThan(0);
      expect(
        suite.tests
          .filter(test => test.status === 'failed')
          .map(test => `${suite.name}: ${test.name}\n${test.message ?? ''}`),
      ).toEqual([]);
    }
    expect(progress.length).toBe(
      report.suites.reduce((sum, suite) => sum + suite.tests.length, 0),
    );
    expect(progress.indexOf('network/passed')).toBeGreaterThan(
      progress.lastIndexOf('storage/passed'),
    );
    expect(countContractTests(report)).toMatchObject({
      failed: 0,
      passed: progress.length,
    });
    expect(countContractTests(report.suites[0]!).passed).toBe(
      report.suites[0]!.tests.length,
    );
    expect(countContractTests(report.suites[0]!.tests)).toEqual(
      countContractTests(report.suites[0]!),
    );
  });

  it('gives the same verdicts as the Jest runner: every suite passes over its double and over the absent platform', async () => {
    const absent = await runContracts(
      {
        storage: storageEntry,
        network: networkEntry,
        navigation: mockNavigationCapability(),
      },
      {runner: 'doubles', platform: 'jest', packageVersion: '0.0.0'},
    );
    expect(absent.suites.map(suite => suite.name)).toEqual([
      'storage',
      'network',
      'navigation',
    ]);
    expect(
      absent.suites.flatMap(suite =>
        suite.tests.filter(test => test.status === 'failed'),
      ),
    ).toEqual([]);
    expect(Object.keys(CONTRACTS)).toEqual([
      'core',
      'storage',
      'network',
      'updates',
      'camera',
      'media',
      'microphone',
      'web',
      'pdf',
      'photos',
      'controls',
      'navigation',
    ]);
  });

  it('a failing expectation on a device shows up as that test, with its message, and the other tests still run', async () => {
    mockStorageCapability();
    // A storage whose `get` answers the wrong value: the two tests that read a value back fail, every other test passes.
    const broken = {
      ...storageEntry,
      AstryxStorage: {
        ...storageEntry.AstryxStorage,
        get: async () => ({ok: true as const, value: 'wrong'}),
      },
    } as unknown as typeof storageEntry;
    const report = await runContracts(
      {storage: broken},
      {runner: 'device', platform: 'ios', packageVersion: '0.1.0'},
    );
    const failed = report.suites[0]!.tests.filter(
      test => test.status === 'failed',
    );
    expect(failed.map(test => test.name)).toEqual([
      'storage: a string round-trips, a missing key is value null, remove is idempotent',
      'storage: keys({prefix}) lists exactly the prefix, clear({prefix}) removes only it',
    ]);
    expect(failed[0]!.message).toBe(
      'expect(received).toEqual(expected) // deep equality\n\nExpected: {"ok": true, "value": "v"}\nReceived: {"ok": true, "value": "wrong"}',
    );
    expect(failed[1]!.message).toBe(
      'expect(received).toEqual(expected) // deep equality\n\nExpected: {"ok": true, "value": null}\nReceived: {"ok": true, "value": "wrong"}',
    );
    const counts = countContractTests(report);
    expect(counts.failed).toBe(2);
    expect(counts.passed).toBe(report.suites[0]!.tests.length - 2);
  });

  it('a suite that throws while registering is one failed test, and the report still carries the others', async () => {
    const report = await runContracts(
      {
        storage: undefined as unknown as typeof storageEntry,
        network: null as unknown as typeof networkEntry,
      },
      {runner: 'device', platform: 'android', packageVersion: '0.1.0'},
    );
    // `undefined` is "not given"; `null` reaches the suite, whose destructuring throws.
    expect(report.suites.map(suite => suite.name)).toEqual(['network']);
    const [test] = report.suites[0]!.tests as [ContractTestReport];
    expect(test).toMatchObject({
      name: 'describeContract',
      status: 'failed',
      durationMs: 0,
    });
    expect(test.message).toMatch(/^TypeError: /);
  });
});
