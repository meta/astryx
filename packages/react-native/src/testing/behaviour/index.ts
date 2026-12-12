// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * `@astryxdesign/react-native/testing/behaviour` (test-only; never from the package entry): the behaviour contract
 * cases and their fixture app, for the runners — the doc app's dev-only route on the Simulator or a device — which
 * render `BehaviourContractsRoot` from `@astryxdesign/react-native/testing` with `cases={BEHAVIOUR_CASES}` and
 * `declared={BEHAVIOUR_DECLARED}`.
 */
export {BEHAVIOUR_CASES} from './cases';
export {BEHAVIOUR_DECLARED, declaredRevisions} from './declared';
export {
  CONTRACT_LINKING_CONFIG,
  CONTRACT_URL_PREFIXES,
  ContractApp,
  contractURL,
  selectedTab,
  stackKeys,
  stackNames,
} from './fixtures';
export type {ContractAppProps, HomeList, SearchList, TabList} from './fixtures';
