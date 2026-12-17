// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Props and options this package dropped, refused loudly. A dropped prop or option that an app still passes would
 * otherwise be ignored without a word, so a development build reports each one scripts/unsupported-names.json marks as
 * reported, once per type and name, with `console.error` naming what to use instead; release builds say nothing and
 * pay one flag read. An unlisted name stays silent.
 *
 *   reportUnsupportedNames('NativeDragSnapProps', props);   // where the package reads a value of that type
 *   reportUnsupportedValues('AppHeaderCoreProps', props);   // a member's value the type does not take
 *   reportUnsupportedCall('NativeDragSnapHandle.snapTo', 'Pass one options object: `snapTo({index, isAnimated})`.');
 *
 * The names are in unsupportedNames.generated.ts (scripts/unsupported-names.json lists every name with the type that
 * owns it; scripts/unsupported-names.test.mjs type-checks each one).
 */
import {
  UNSUPPORTED_MEMBERS,
  UNSUPPORTED_VALUES,
} from './unsupportedNames.generated';

const reported = new Set<string>();

function report(key: string, message: string): void {
  if (reported.has(key)) {
    return;
  }
  reported.add(key);
  console.error(message);
}

function reportsNow(): boolean {
  return typeof __DEV__ !== 'undefined' && __DEV__;
}

/**
 * Reports each member of `value` that `type` does not take (a defined value only: `undefined` passes nothing), once per
 * type and name, in development.
 */
export function reportUnsupportedNames(type: string, value: unknown): void {
  if (!reportsNow() || value === null || typeof value !== 'object') {
    return;
  }
  const names = UNSUPPORTED_MEMBERS[type];
  if (names === undefined) {
    return;
  }
  const record = value as Record<string, unknown>;
  for (const name of Object.keys(names)) {
    if (record[name] !== undefined) {
      const instead = names[name];
      report(
        `${type}.${name}`,
        `Astryx: ${type} has no \`${name}\`; it is ignored.${instead ? ` ${instead}` : ''}`,
      );
    }
  }
}

/** Reports each member of `value` whose value `type` does not take, once per type, member and value, in development. */
export function reportUnsupportedValues(type: string, value: unknown): void {
  if (!reportsNow() || value === null || typeof value !== 'object') {
    return;
  }
  const members = UNSUPPORTED_VALUES[type];
  if (members === undefined) {
    return;
  }
  const record = value as Record<string, unknown>;
  for (const member of Object.keys(members)) {
    const given = record[member];
    if (
      typeof given === 'string' &&
      members[member]?.includes(given) === true
    ) {
      report(
        `${type}.${member}=${given}`,
        `Astryx: ${type} takes no \`${member}\` of '${given}'.`,
      );
    }
  }
}

/**
 * Reports a call form outside `method`'s types (`Type.method`), once, in development: the method still runs it.
 * `instead` says the form its types carry.
 */
export function reportUnsupportedCall(method: string, instead: string): void {
  if (!reportsNow()) {
    return;
  }
  report(
    `call:${method}`,
    `Astryx: ${method} was called in a form its types do not carry; it still works. ${instead}`,
  );
}

/** @internal Lets every name report itself again (tests). */
export function resetUnsupportedNamesForTesting(): void {
  reported.clear();
}
