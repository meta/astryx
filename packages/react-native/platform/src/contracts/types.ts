// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Contract suites: one per capability subpath (`<capability>.contract.ts`), each exporting
 * `describeContract(api, harness?)` — the behaviour every implementation of the subpath's public interfaces
 * (`Astryx<Noun>Api`) answers, written against those interfaces alone. The same suite runs twice: against the
 * `/testing` doubles under Jest (`contracts.test.ts`, part of `npm run platform:verify`) and against the real native
 * modules on a device (the example app's contract runner, which reports a `ContractReport`). A suite asserts shapes
 * and behaviour that hold wherever the module is linked — a round trip, a closed reason set, idempotence, the
 * `AstryxResult` shape — never a device-specific value (free space, the network type, a hardware answer), and leaves
 * what it touched as it found it (its keys and files under `CONTRACT_PREFIX`). Where the module is not linked
 * (`api.isAvailable()` false) a suite asserts the absent contract: every call answers a common reason, nothing throws.
 *
 * `ContractHarness` is the small Jest-shaped surface both runners provide — `test(name, run)` and `expect(actual)`
 * with the matchers below (Jest's `expect` satisfies it as is); `harness` defaults to the Jest globals, so a Jest
 * suite calls `describeContract(api)`.
 */

/** The matchers a contract suite uses: the subset of Jest's `expect` a device runner implements in a few lines. */
export interface ContractExpectation {
  /** `Object.is`. */
  toBe(expected: unknown): void;
  /** Recursive equality (own enumerable keys; `undefined` keys count as absent). */
  toEqual(expected: unknown): void;
  /** Every key of `expected` matches, recursively; extra keys on the actual value are fine. */
  toMatchObject(expected: object): void;
  toBeTruthy(): void;
  toBeNull(): void;
  /** An array holding `item`, or a string holding the substring. */
  toContain(item: unknown): void;
  toBeGreaterThanOrEqual(expected: number): void;
  readonly not: Omit<ContractExpectation, 'not'>;
}

export interface ContractHarness {
  /** Registers one test; `run` may be asynchronous. */
  test(name: string, run: () => void | Promise<void>): void;
  expect(actual: unknown): ContractExpectation;
}

/** `describeContract`'s shape: the subpath's public objects (its entry's names), and the harness (default: Jest's globals). */
export type ContractSuite<A extends object> = (
  api: A,
  harness?: ContractHarness,
) => void;

/** The prefix of every key, file name and label a contract suite writes, so a device keeps its own data. */
export const CONTRACT_PREFIX = 'astryx-contract-';

/** The runner's report (one JSON document per run), as the device runner writes it and the gate reads it. */
export interface ContractReport {
  /** Where the suites ran: against the `/testing` doubles, or the real modules of one platform. */
  readonly runner: 'doubles' | 'device';
  /** `ios`, `android`, or `jest` for the doubles. */
  readonly platform: string;
  /** The package version the suites came from (`AstryxPlatformInfo.packageVersion`). */
  readonly packageVersion: string;
  readonly startedAt: string;
  readonly suites: readonly ContractSuiteReport[];
}

export interface ContractSuiteReport {
  /** The subpath (`storage`, `network`, …, `core`). */
  readonly name: string;
  readonly tests: readonly ContractTestReport[];
}

export interface ContractTestReport {
  readonly name: string;
  /** `skipped`: the behaviour runner did not run it (an older declared contract revision, another platform), with `reason`. */
  readonly status: 'passed' | 'failed' | 'skipped';
  /** The failed expectation's message. */
  readonly message?: string;
  /** Why a skipped test did not run. */
  readonly reason?: string;
  readonly durationMs: number;
}

/** The Jest globals as a harness (what `describeContract(api)` uses without a `harness`). */
export function jestHarness(): ContractHarness {
  const globals = globalThis as unknown as {
    test?: ContractHarness['test'];
    expect?: ContractHarness['expect'];
  };
  if (
    typeof globals.test !== 'function' ||
    typeof globals.expect !== 'function'
  ) {
    throw new Error(
      'No test harness: pass one to describeContract(api, harness) outside Jest',
    );
  }
  return {test: globals.test, expect: globals.expect};
}
