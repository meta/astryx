// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The marks an embedder leaves in a namespaced runtime: a JavaScript runtime the app starts beside its own, with a
 * storage namespace of its own (platform README, "Boundaries"). The embedder's prelude runs before that runtime's bundle
 * and leaves an object on its global (`version`, and the `linkPrefixes` and `fonts` the embedder publishes); the app's own
 * runtime never carries one. Core reads the marks only through this module, with the readers below. A package with no
 * embedder has none: every runtime is the app's own.
 */

/** How this package reads the prelude's mark from a runtime's global. */
const PRELUDE_READERS: Array<(scope: unknown) => unknown> = [];
/** How this package reads the other marks of a namespaced runtime (its own entry's flag, the host's inspector channel). */
const PROJECT_READERS: Array<(scope: unknown) => boolean> = [];

/** Tests: the marks this runtime reads in place of its global's (`setHostPreludeForTesting`). */
let testing: {mark?: unknown; project?: boolean} = {};

/**
 * Tests: this runtime reads `mark` as the host's prelude mark (undefined: none, the default again). Only the runtime's
 * own global is overridden; an explicit `scope` reads itself.
 */
export function setHostPreludeForTesting(mark: unknown): void {
  testing = {...testing, mark};
}

/** Tests: this runtime is (true) or is not (false, the default) marked as a namespaced runtime by its own entry. */
export function setNamespacedRuntimeForTesting(project: boolean): void {
  testing = {...testing, project};
}

/** The prelude's mark in `scope` exactly as the host left it (any value), or undefined when no prelude ran. */
export function hostPreludeMark(scope: unknown = globalThis): unknown {
  if (scope === globalThis && testing.mark !== undefined) {
    return testing.mark;
  }
  for (const read of PRELUDE_READERS) {
    const mark = read(scope);
    if (mark !== undefined) {
      return mark;
    }
  }
  return undefined;
}

/** The prelude's mark when it is an object (the shape a host writes), else undefined. */
export function hostPrelude(scope: unknown = globalThis): object | undefined {
  const mark = hostPreludeMark(scope);
  return typeof mark === 'object' && mark !== null ? mark : undefined;
}

/**
 * Whether this runtime is a namespaced runtime: the host's prelude ran with a numeric `version`, or the project's own entry
 * or the host's inspector channel marked it.
 */
export function isNamespacedRuntime(scope: unknown = globalThis): boolean {
  const prelude = hostPrelude(scope) as {version?: unknown} | undefined;
  return (
    typeof prelude?.version === 'number' ||
    (scope === globalThis && testing.project === true) ||
    PROJECT_READERS.some(read => read(scope))
  );
}
