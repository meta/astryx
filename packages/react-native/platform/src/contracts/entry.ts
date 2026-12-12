// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `@astryxdesign/react-native/contract-runner`: the platform's contract suites and their Jest-free device runner, for an
 * app that runs them against its own binary's real modules (the doc app's Labs → Contracts screen; README, "The device
 * runner"). It holds no mocks: the doubles, `mockPlatform` and the Jest harness stay on `/testing`, which re-exports
 * everything here too, so a Jest suite keeps one import. A release bundle can carry this entry without carrying
 * anything under `testing/` (check:release-graph).
 */
export {CONTRACTS} from './index';
export type {ContractApis, ContractName} from './index';
export {CONTRACT_PREFIX} from './types';
export type {
  ContractExpectation,
  ContractHarness,
  ContractReport,
  ContractSuite,
  ContractSuiteReport,
  ContractTestReport,
} from './types';
export {
  ContractAssertionError,
  countContractTests,
  reportHarness,
  runContracts,
} from './runner';
export type {
  ContractCounts,
  ContractRunOptions,
  ReportHarness,
  ReportHarnessRunOptions,
} from './runner';
