// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Names this package does not take, refused loudly. A prop or option of a public type that is not one of its members
 * would otherwise be ignored without a word, so a development build reports it once per type and name with
 * `console.error`, naming what to use instead; release builds say nothing and pay one flag read.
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

let isActive = true;

const reported = new Set<string>();

function report(key: string, message: string): void {
  if (reported.has(key)) {
    return;
  }
  reported.add(key);
  console.error(message);
}

function isDevelopment(): boolean {
  return typeof __DEV__ !== 'undefined' && __DEV__;
}

/** Whether this flavour reports the names (false where they are still taken). */
export function reportsUnsupportedNames(): boolean {
  return isActive;
}

/**
 * Reports each member of `value` that `type` does not take (a defined value only: `undefined` passes nothing), once per
 * type and name, in development.
 */
export function reportUnsupportedNames(type: string, value: unknown): void {
  if (
    !isActive ||
    !isDevelopment() ||
    value === null ||
    typeof value !== 'object'
  ) {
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
  if (
    !isActive ||
    !isDevelopment() ||
    value === null ||
    typeof value !== 'object'
  ) {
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

/** Reports a call form `method` does not take (`Type.method`), once, in development; `instead` says the form it takes. */
export function reportUnsupportedCall(method: string, instead: string): void {
  if (!isActive || !isDevelopment()) {
    return;
  }
  report(
    `call:${method}`,
    `Astryx: ${method} takes no such arguments. ${instead}`,
  );
}

/** @internal Lets every name report itself again (tests). */
export function resetUnsupportedNamesForTesting(): void {
  reported.clear();
}
