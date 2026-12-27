// Copyright (c) Meta Platforms, Inc. and affiliates.

// A Heading's level, made safe: core's `level` is required (1–6), but a caller without types or a level read from data
// can leave it out, and an unresolved level must not throw while picking the type's font weight.
import type {HeadingCoreProps} from '../Heading.contract';

/** The level a Heading without a valid `level` draws and announces as (core's level is required; a missing one must not crash). */
export const HEADING_DEFAULT_LEVEL = 2;
const LEVELS: ReadonlySet<unknown> = new Set([1, 2, 3, 4, 5, 6]);
let warnedMissingLevel = false;

/**
 * `level` when it is one of 1–6, else HEADING_DEFAULT_LEVEL with one development error (an untyped caller, a level from
 * data). Never throws: in a release build the heading simply draws at the default level.
 */
export function resolveHeadingLevel(level: unknown): HeadingCoreProps['level'] {
  if (LEVELS.has(level)) {
    return level as HeadingCoreProps['level'];
  }
  // A level read from data as text ("1"–"6") is that level.
  if (
    typeof level === 'string' &&
    LEVELS.has(Number(level)) &&
    /^[1-6]$/.test(level.trim())
  ) {
    return Number(level) as HeadingCoreProps['level'];
  }
  if (__DEV__ && !warnedMissingLevel) {
    warnedMissingLevel = true;
    console.error(
      `Heading needs a \`level\` (1–6); got ${describe(level)}, so it draws as level ${HEADING_DEFAULT_LEVEL}.`,
    );
  }
  return HEADING_DEFAULT_LEVEL;
}

/** The given value for the message; never throws (a BigInt, a circular object or a throwing toString included). */
function describe(value: unknown): string {
  try {
    return typeof value === 'string' ? `"${value}"` : String(value);
  } catch {
    return typeof value;
  }
}

/** Test seam: lets the next missing level warn again. */
export function resetHeadingWarningsForTesting(): void {
  warnedMissingLevel = false;
}
