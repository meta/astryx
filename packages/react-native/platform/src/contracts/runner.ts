// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The contract suites' second runner (contracts/types.ts): a `ContractHarness` with nothing underneath — no Jest — for
 * the real modules on a device, and the `ContractReport` collector. `reportHarness()` records the tests a suite
 * registers and answers `expect` with Jest's semantics for the matcher subset (`Object.is`, recursive equality that
 * reads an `undefined` key as absent, subset matching, and messages that carry what was expected and received);
 * `runContracts(apis, options)` runs each entry's suite over one, a test at a time under a time limit, and collects
 * the report the gate reads (`scripts/check-contract-report.mjs`). The example app's Labs → Contracts screen is its
 * first caller; the same two functions run the suites over the doubles outside Jest (`runner: 'doubles'`).
 */
import {CONTRACTS} from './index';
import type {ContractApis, ContractName} from './index';
import type {
  ContractExpectation,
  ContractHarness,
  ContractReport,
  ContractSuite,
  ContractSuiteReport,
  ContractTestReport,
} from './types';

/** A failed expectation: the matcher, the values, and the message the report carries. */
export class ContractAssertionError extends Error {
  override readonly name: string = 'ContractAssertionError';
  readonly matcher: string;
  readonly received: unknown;
  readonly expected: unknown;

  constructor(
    matcher: string,
    received: unknown,
    expected: unknown,
    message: string,
  ) {
    super(message);
    this.matcher = matcher;
    this.received = received;
    this.expected = expected;
  }
}

// ---- Values in messages -----------------------------------------------------------------------------------------------

type Keyed = Record<PropertyKey, unknown>;

const isObject = (value: unknown): value is object =>
  typeof value === 'object' && value !== null;

/** Own enumerable keys, strings then symbols (what Jest's equality and subset matching read). */
function ownKeys(value: object): PropertyKey[] {
  const keys: PropertyKey[] = Object.keys(value);
  for (const symbol of Object.getOwnPropertySymbols(value)) {
    if (Object.prototype.propertyIsEnumerable.call(value, symbol)) {
      keys.push(symbol);
    }
  }
  return keys;
}

const formatKey = (key: PropertyKey): string =>
  typeof key === 'symbol' ? key.toString() : JSON.stringify(key);

/**
 * A value as a message shows it, on one line: strings quoted, object keys quoted and sorted, `[Function name]`,
 * Dates as ISO strings, `Map {k => v}`, `Set {v}`, `[Circular]` for a reference back into the value.
 */
export function formatValue(
  value: unknown,
  seen: Set<object> = new Set(),
): string {
  if (value === undefined) {
    return 'undefined';
  }
  if (value === null) {
    return 'null';
  }
  switch (typeof value) {
    case 'string':
      return JSON.stringify(value);
    case 'number':
      return Object.is(value, -0) ? '-0' : String(value);
    case 'bigint':
      return `${value}n`;
    case 'boolean':
      return String(value);
    case 'symbol':
      return value.toString();
    case 'function':
      return `[Function ${value.name || 'anonymous'}]`;
    default:
      break;
  }
  const object = value as object;
  if (seen.has(object)) {
    return '[Circular]';
  }
  if (object instanceof Date) {
    return Number.isNaN(object.getTime())
      ? 'Date { NaN }'
      : object.toISOString();
  }
  if (object instanceof RegExp) {
    return object.toString();
  }
  if (object instanceof Error) {
    return `[${object.name}: ${object.message}]`;
  }
  seen.add(object);
  try {
    if (Array.isArray(object)) {
      return `[${object.map(item => formatValue(item, seen)).join(', ')}]`;
    }
    if (object instanceof Map) {
      return `Map {${[...object].map(([key, item]) => `${formatValue(key, seen)} => ${formatValue(item, seen)}`).join(', ')}}`;
    }
    if (object instanceof Set) {
      return `Set {${[...object].map(item => formatValue(item, seen)).join(', ')}}`;
    }
    const keys = ownKeys(object).sort((a, b) =>
      formatKey(a).localeCompare(formatKey(b)),
    );
    return `{${keys.map(key => `${formatKey(key)}: ${formatValue((object as Keyed)[key], seen)}`).join(', ')}}`;
  } finally {
    seen.delete(object);
  }
}

// ---- Equality ---------------------------------------------------------------------------------------------------------

/** The keys that take part in `toEqual`: own enumerable keys whose value is not `undefined` (an `undefined` key is absent). */
const definedKeys = (value: object): PropertyKey[] =>
  ownKeys(value).filter(key => (value as Keyed)[key] !== undefined);

/**
 * Jest's `toEqual`: `Object.is` on primitives; Dates by time, RegExps by source and flags, Errors by message; arrays by
 * length and element, Maps and Sets by entry, other objects by their defined own enumerable keys (`undefined` equals
 * absent), recursively; the prototypes are not compared. `seen` holds the pairs on the current path (a cycle is equal
 * where both sides repeat the same way).
 */
export function isEqual(
  a: unknown,
  b: unknown,
  seen: Array<[object, object]> = [],
): boolean {
  if (Object.is(a, b)) {
    return true;
  }
  if (a instanceof Error && b instanceof Error) {
    return a.message === b.message;
  }
  if (!isObject(a) || !isObject(b)) {
    return false;
  }
  if (a instanceof Date || b instanceof Date) {
    return a instanceof Date && b instanceof Date && +a === +b;
  }
  if (a instanceof RegExp || b instanceof RegExp) {
    return (
      a instanceof RegExp &&
      b instanceof RegExp &&
      a.source === b.source &&
      a.flags === b.flags
    );
  }
  if (Array.isArray(a) !== Array.isArray(b)) {
    return false;
  }
  if (
    a instanceof Map !== b instanceof Map ||
    a instanceof Set !== b instanceof Set
  ) {
    return false;
  }
  for (const [x, y] of seen) {
    if (x === a) {
      return y === b;
    }
  }
  seen.push([a, b]);
  try {
    if (Array.isArray(a) && Array.isArray(b)) {
      return (
        a.length === b.length &&
        a.every((item, index) => isEqual(item, b[index], seen))
      );
    }
    if (a instanceof Map && b instanceof Map) {
      if (a.size !== b.size) {
        return false;
      }
      for (const [key, value] of a) {
        if (
          b.has(key)
            ? !isEqual(value, b.get(key), seen)
            : ![...b].some(
                ([otherKey, otherValue]) =>
                  isEqual(key, otherKey, seen) &&
                  isEqual(value, otherValue, seen),
              )
        ) {
          return false;
        }
      }
      return true;
    }
    if (a instanceof Set && b instanceof Set) {
      if (a.size !== b.size) {
        return false;
      }
      for (const item of a) {
        if (!b.has(item) && ![...b].some(other => isEqual(item, other, seen))) {
          return false;
        }
      }
      return true;
    }
    const keysA = definedKeys(a);
    const keysB = definedKeys(b);
    if (keysA.length !== keysB.length) {
      return false;
    }
    const setB = new Set(keysB);
    return keysA.every(
      key =>
        setB.has(key) && isEqual((a as Keyed)[key], (b as Keyed)[key], seen),
    );
  } finally {
    seen.pop();
  }
}

/** Whether `toMatchObject` reads a value as a set of keys to match (an object that is not an array, a Date, a RegExp or an Error). */
const isSubsetShape = (value: unknown): value is object =>
  isObject(value) &&
  !Array.isArray(value) &&
  !(value instanceof Date) &&
  !(value instanceof RegExp) &&
  !(value instanceof Error);

/**
 * Jest's `toMatchObject`: every own enumerable key of `expected` is on `received` (own or inherited) and matches
 * recursively — objects as subsets, arrays by equal length with each element matched the same way, anything else by
 * `isEqual`.
 */
export function matchesSubset(
  received: unknown,
  expected: unknown,
  seen: Set<object> = new Set(),
): boolean {
  if (isSubsetShape(expected)) {
    if (!isObject(received)) {
      return false;
    }
    if (seen.has(expected)) {
      return isEqual(received, expected);
    }
    seen.add(expected);
    try {
      return ownKeys(expected).every(
        key =>
          key in received &&
          matchesSubset(
            (received as Keyed)[key],
            (expected as Keyed)[key],
            seen,
          ),
      );
    } finally {
      seen.delete(expected);
    }
  }
  if (Array.isArray(expected)) {
    return (
      Array.isArray(received) &&
      received.length === expected.length &&
      expected.every((item, index) =>
        matchesSubset(received[index], item, seen),
      )
    );
  }
  return isEqual(received, expected);
}

// ---- expect -----------------------------------------------------------------------------------------------------------

const HINTS: Readonly<Record<string, string>> = {
  toBe: ' // Object.is equality',
  toEqual: ' // deep equality',
};

function expectation(received: unknown, isNot: boolean): ContractExpectation {
  const label = (matcher: string, withExpected: boolean) =>
    `expect(received).${isNot ? 'not.' : ''}${matcher}(${withExpected ? 'expected' : ''})${HINTS[matcher] ?? ''}`;
  /** The matcher's verdict, inverted under `.not`; a failure names the matcher and shows both values. */
  const check = (
    matcher: string,
    pass: boolean,
    expected: unknown,
    expectedWords: string | null,
  ) => {
    if (pass !== isNot) {
      return;
    }
    const lines = [label(matcher, expectedWords !== null)];
    if (expectedWords !== null) {
      lines.push(
        '',
        `Expected: ${isNot ? 'not ' : ''}${expectedWords}`,
        `Received: ${formatValue(received)}`,
      );
    } else {
      lines.push('', `Received: ${formatValue(received)}`);
    }
    throw new ContractAssertionError(
      matcher,
      received,
      expected,
      lines.join('\n'),
    );
  };
  /** A value the matcher cannot take at all (Jest's matcher error): fails whether or not `.not`. */
  const refuse = (matcher: string, words: string, expected?: unknown) => {
    throw new ContractAssertionError(
      matcher,
      received,
      expected,
      `${label(matcher, expected !== undefined)}\n\n${words}\n\nReceived: ${formatValue(received)}`,
    );
  };
  const matchers: ContractExpectation = {
    toBe: expected =>
      check(
        'toBe',
        Object.is(received, expected),
        expected,
        formatValue(expected),
      ),
    toEqual: expected =>
      check(
        'toEqual',
        isEqual(received, expected),
        expected,
        formatValue(expected),
      ),
    toMatchObject: expected => {
      if (!isObject(received)) {
        refuse(
          'toMatchObject',
          'Matcher error: received value must be a non-null object',
          expected,
        );
      }
      if (!isObject(expected)) {
        refuse(
          'toMatchObject',
          'Matcher error: expected value must be a non-null object',
          expected,
        );
      }
      check(
        'toMatchObject',
        matchesSubset(received, expected),
        expected,
        formatValue(expected),
      );
    },
    toBeTruthy: () => check('toBeTruthy', Boolean(received), undefined, null),
    toBeNull: () => check('toBeNull', received === null, undefined, null),
    toContain: item => {
      if (typeof received === 'string') {
        if (typeof item === 'string') {
          return check(
            'toContain',
            received.includes(item),
            item,
            formatValue(item),
          );
        }
        return refuse(
          'toContain',
          'Matcher error: expected value must be a string if received value is a string',
          item,
        );
      }
      if (received === null || received === undefined) {
        refuse(
          'toContain',
          'Matcher error: received value must not be null nor undefined',
          item,
        );
      }
      if (
        !isObject(received) ||
        typeof (received as Keyed)[Symbol.iterator] !== 'function'
      ) {
        refuse(
          'toContain',
          'Matcher error: received value must be an array, an iterable or a string',
          item,
        );
      }
      // Strict equality, as Jest's `toContain` (`toContainEqual` would be the deep one).
      check(
        'toContain',
        Array.from(received as Iterable<unknown>).indexOf(item) !== -1,
        item,
        formatValue(item),
      );
    },
    toBeGreaterThanOrEqual: expected => {
      if (typeof received !== 'number' && typeof received !== 'bigint') {
        refuse(
          'toBeGreaterThanOrEqual',
          'Matcher error: received value must be a number or bigint',
          expected,
        );
      }
      if (typeof expected !== 'number' && typeof expected !== 'bigint') {
        refuse(
          'toBeGreaterThanOrEqual',
          'Matcher error: expected value must be a number or bigint',
          expected,
        );
      }
      check(
        'toBeGreaterThanOrEqual',
        (received as number) >= (expected as number),
        expected,
        `>= ${formatValue(expected)}`,
      );
    },
    get not() {
      return expectation(received, !isNot);
    },
  };
  return matchers;
}

/** `expect(actual)` with the harness's matchers, outside any harness (a test of a double, a one-off check). */
export const contractExpect = (actual: unknown): ContractExpectation =>
  expectation(actual, false);

// ---- The harness and the report ---------------------------------------------------------------------------------------

/** Jest's default per-test limit. */
export const DEFAULT_CONTRACT_TEST_TIMEOUT_MS = 5000;

export interface ReportHarnessRunOptions {
  /** A test still pending after this many milliseconds fails as timed out and the next one runs (default 5000, Jest's); its work goes on underneath, as under Jest. */
  readonly timeoutMs?: number;
  /** Each test's result as it settles, in order. */
  readonly onTest?: (test: ContractTestReport) => void;
}

/** A `ContractHarness` that records what a suite registers; `run()` then executes the tests and reports them. */
export interface ReportHarness extends ContractHarness {
  /** The names registered so far, in order. */
  testNames(): readonly string[];
  /** Runs the registered tests one at a time (each awaited), and resolves their reports in the same order. */
  run(options?: ReportHarnessRunOptions): Promise<ContractTestReport[]>;
}

type RegisteredTest = {
  readonly name: string;
  readonly run: () => void | Promise<void>;
};

// Read through globalThis (as the performance marks do), not the `performance` global: an app's TypeScript (React
// Native's template: no DOM lib) does not declare it.
const now = (): number => {
  const clock = (globalThis as {performance?: {now?: () => number}})
    .performance;
  return typeof clock?.now === 'function' ? clock.now() : Date.now();
};

/** The one line a report carries for a thrown value: a failed expectation's message, `Name: message` for another error, the value's words otherwise. */
export function describeFailure(error: unknown): string {
  if (error instanceof ContractAssertionError) {
    return error.message;
  }
  if (error instanceof Error) {
    return `${error.name}: ${error.message}`;
  }
  return `Threw ${formatValue(error)}`;
}

/** Runs one test: a synchronous throw, a rejection and a timeout are all its failure. */
async function runTest(
  test: RegisteredTest,
  timeoutMs: number,
): Promise<ContractTestReport> {
  const started = now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let message: string | undefined;
  try {
    await Promise.race([
      Promise.resolve().then(() => test.run()),
      new Promise<never>((_resolve, reject) => {
        // As Jest: the test's promise is left running, so what it does afterwards can reach the suite's later tests.
        timer = setTimeout(
          () =>
            reject(
              new Error(
                `Timed out after ${timeoutMs} ms (later tests in this suite may be affected)`,
              ),
            ),
          timeoutMs,
        );
      }),
    ]);
  } catch (error) {
    message = describeFailure(error);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
  const durationMs = Math.max(0, Math.round(now() - started));
  return message === undefined
    ? {name: test.name, status: 'passed', durationMs}
    : {name: test.name, status: 'failed', message, durationMs};
}

export function reportHarness(): ReportHarness {
  const tests: RegisteredTest[] = [];
  let isRunning = false;
  return {
    test(name, run) {
      if (isRunning) {
        throw new Error(
          `test(${JSON.stringify(name)}) registered while the suite runs: a contract suite registers its tests when described`,
        );
      }
      tests.push({name, run});
    },
    expect: contractExpect,
    testNames: () => tests.map(test => test.name),
    async run(options = {}) {
      isRunning = true;
      const reports: ContractTestReport[] = [];
      try {
        for (const test of tests) {
          const report = await runTest(
            test,
            options.timeoutMs ?? DEFAULT_CONTRACT_TEST_TIMEOUT_MS,
          );
          reports.push(report);
          options.onTest?.(report);
        }
      } finally {
        isRunning = false;
      }
      return reports;
    },
  };
}

export interface ContractRunOptions {
  /** Where the suites run (the report's `runner`): `'device'` from an app over the real modules, `'doubles'` over the fakes. */
  readonly runner: ContractReport['runner'];
  /** `ios`, `android` (an app passes `Platform.OS`), or `jest`. */
  readonly platform: string;
  /** `AstryxPlatformInfo.packageVersion`. */
  readonly packageVersion: string;
  /** Each test's limit (default 5000 ms). */
  readonly timeoutMs?: number;
  /** Each test's result as it settles, with its suite (a progress list fills in from it). */
  readonly onTest?: (suite: ContractName, test: ContractTestReport) => void;
}

/**
 * Runs the suite of every entry in `apis` (the entries' public objects — `import * as storage from
 * '@astryxdesign/react-native/storage'`, the root entry for `core`, `/host`'s hosts for `navigation`), in `CONTRACTS`
 * order, one test at a time, and resolves the report. A suite that throws while registering is one failed test.
 */
export async function runContracts(
  apis: Partial<ContractApis>,
  options: ContractRunOptions,
): Promise<ContractReport> {
  const startedAt = new Date().toISOString();
  const suites: ContractSuiteReport[] = [];
  for (const name of Object.keys(CONTRACTS) as ContractName[]) {
    const api = apis[name];
    if (api === undefined) {
      continue;
    }
    const harness = reportHarness();
    let tests: ContractTestReport[];
    try {
      (CONTRACTS[name] as ContractSuite<object>)(api, harness);
      tests = await harness.run({
        ...(options.timeoutMs === undefined
          ? null
          : {timeoutMs: options.timeoutMs}),
        onTest: test => options.onTest?.(name, test),
      });
    } catch (error) {
      tests = [
        {
          name: 'describeContract',
          status: 'failed',
          message: describeFailure(error),
          durationMs: 0,
        },
      ];
    }
    suites.push({name, tests});
  }
  return {
    runner: options.runner,
    platform: options.platform,
    packageVersion: options.packageVersion,
    startedAt,
    suites,
  };
}

export interface ContractCounts {
  readonly passed: number;
  readonly failed: number;
  readonly durationMs: number;
}

const isTestList = (
  source: ContractReport | ContractSuiteReport | readonly ContractTestReport[],
): source is readonly ContractTestReport[] => Array.isArray(source);

/** How many tests passed and failed, and their time, over a report, a suite or a list of tests. */
export function countContractTests(
  source: ContractReport | ContractSuiteReport | readonly ContractTestReport[],
): ContractCounts {
  const tests: readonly ContractTestReport[] = isTestList(source)
    ? source
    : 'suites' in source
      ? source.suites.flatMap(suite => suite.tests)
      : source.tests;
  return tests.reduce<ContractCounts>(
    (counts, test) => ({
      passed: counts.passed + (test.status === 'passed' ? 1 : 0),
      failed: counts.failed + (test.status === 'failed' ? 1 : 0),
      durationMs: counts.durationMs + test.durationMs,
    }),
    {passed: 0, failed: 0, durationMs: 0},
  );
}
