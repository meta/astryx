// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Whether this JavaScript runs in a Preview project's runtime: the host's prelude marks the project's global
 * (`__astryxPreviewPrelude`, platform/src/preview/prelude) before the project's bundle runs, and the app's own runtime
 * never carries the mark. App-only APIs (`AstryxUpdates`) read it to answer `not-allowed`.
 */
const MARKER = '__astryxPreviewPrelude';

/** True in a Preview project's runtime (the prelude's mark is set), false in the app's. */
export function isProjectRuntime(): boolean {
  const mark = (globalThis as Record<string, unknown>)[MARKER];
  return mark !== undefined && mark !== null;
}
