// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * A prop or option an entry point does not take, refused loudly. The types list only what each entry takes today, so
 * passing another name is a TypeScript error; where the value is untyped (a cast, a spread, JavaScript), a development
 * build reports each such name once per entry with `console.error`. Release builds say nothing.
 *
 *   reportUnknownProps('DragSnapView', props);   // where the entry reads its props or options
 *
 * knownProps.generated.ts holds the names (scripts/generate-known-props.mjs writes it from the entries in
 * scripts/known-props.json).
 */
import {KNOWN_PROPS} from './knownProps.generated';

declare const __DEV__: boolean | undefined;

/** Keys every entry takes: React's own, and the tag the inspector puts on a component's base props. */
const TAKEN_BY_ALL: ReadonlySet<string> = new Set([
  'key',
  'ref',
  '__astryxInspect',
]);

const known = new Map<string, ReadonlySet<string> | null>();
const reported = new Set<string>();

function namesOf(entry: string): ReadonlySet<string> | null {
  let names = known.get(entry);
  if (names === undefined) {
    const list = KNOWN_PROPS[entry];
    names = list === undefined || list === null ? null : new Set(list);
    known.set(entry, names);
  }
  return names;
}

/**
 * Reports each key of `value` with a defined value that `entry` does not take, once per entry and key, in development.
 */
export function reportUnknownProps(entry: string, value: unknown): void {
  if (
    typeof __DEV__ === 'undefined' ||
    !__DEV__ ||
    value === null ||
    typeof value !== 'object'
  ) {
    return;
  }
  const names = namesOf(entry);
  if (names === null) {
    return;
  }
  for (const [key, given] of Object.entries(value)) {
    if (given === undefined || names.has(key) || TAKEN_BY_ALL.has(key)) {
      continue;
    }
    const id = `${entry}\u0000${key}`;
    if (reported.has(id)) {
      continue;
    }
    reported.add(id);
    console.error(`Astryx: ${entry} takes no \`${key}\`; it is ignored.`);
  }
}

/** @internal Lets every name report itself again (tests). */
export function resetUnknownPropsForTesting(): void {
  reported.clear();
}
