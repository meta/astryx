// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Whether this JavaScript runs in a hosted project's runtime: the host's prelude marks the project's global before the
 * project's bundle runs (platform/src/hostPrelude.ts), and the app's own runtime never carries the mark. App-only APIs
 * (`AstryxUpdates`) read it to answer `not-allowed`.
 */
import {hostPreludeMark} from '../hostPrelude';

/** True in a hosted project's runtime (the prelude's mark is set), false in the app's. */
export function isProjectRuntime(): boolean {
  const mark = hostPreludeMark();
  return mark !== undefined && mark !== null;
}
