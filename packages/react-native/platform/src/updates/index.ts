// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `@astryxdesign/react-native/updates`: in-app update checks over a provider the app registers (`AstryxUpdates`), and
 * the hook with the quiet line's timing (`useAppUpdate`). Core, JavaScript only: no native module, no network code —
 * the provider (the app's, or an extension package's) asks its own build source; the platform keeps "Not now" in
 * `AstryxStorage` and opens the offer's https `installUrl` with the system browser. App runtime only: a Preview
 * project's runtime is answered `not-allowed`.
 */
export type {UpdatesCapabilityModule} from '../capabilities';
export {AstryxUpdates, DISMISSED_KEY} from './updates';
export type {AstryxUpdatesApi} from './updates';
export {APP_UPDATE_DEFAULTS, useAppUpdate} from './useAppUpdate';
export type {
  AppUpdateState,
  DismissUpdateResult,
  InstallUpdateResult,
  RunningApp,
  UpdateCheck,
  UpdateCheckReason,
  UpdateCheckResult,
  UpdateOffer,
  UpdateProvider,
  UpdatesCheckResult,
  UpdatesReason,
  UseAppUpdateOptions,
} from './types';
