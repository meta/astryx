// Copyright (c) Meta Platforms, Inc. and affiliates.

import {NAVIGATION_CAPABILITY_HINT} from '../../../platform/src/host';

/** Under Jest there is no native app to rebuild: the navigation hosts' stand-ins are what a suite needs. */
export const NAVIGATION_JEST_HINT =
  "under Jest there is no native app: install the native hosts' stand-ins with mockNavigationHosts() from '@astryxdesign/react-native/testing' (the package's Jest setup installs them by default: setupFiles: ['@astryxdesign/react-native/testing/jest-setup'])";

/** Whether this runs in a Jest worker (false where `process` does not exist; read through globalThis so an app's TypeScript needs no Node types). */
function underJest(): boolean {
  const host = globalThis as {process?: {env?: {JEST_WORKER_ID?: string}}};
  return host.process?.env?.JEST_WORKER_ID !== undefined;
}

/** What a navigator says when the platform's native hosts are missing: the Jest stand-ins, or the config line (both platforms register the stack and tab bar hosts). */
export function navigationHostsHint(): string {
  if (underJest()) {
    return NAVIGATION_JEST_HINT;
  }
  return NAVIGATION_CAPABILITY_HINT;
}
