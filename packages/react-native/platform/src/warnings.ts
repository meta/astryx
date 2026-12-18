// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The platform's development-warning seam. A warning says once, in development only, what a caller asked for and
 * cannot have (a theme token a system control cannot take); release builds say nothing.
 *
 *   warnOnce(`token-reach:${platform}:${control}:${token}`, 'Astryx: … the theme override cannot reach the system control …');
 *
 * `key` is what "once" means (the same key never warns twice in a process); the message is printed as given, so each
 * caller keeps its own wording. `/testing` reads what warned (`recordedWarnings()`) and lets a test start clean
 * (`resetWarnings()`), so a suite asserts a warning without reading the console.
 *
 * `reportUnknownProps(entry, value)` says, the same way, each prop or option an entry point does not take
 * (knownProps.generated.ts holds the names each entry's types take; scripts/known-props.json names the entries). The
 * table loads only in development: a release build folds the `__DEV__` branch away, and Metro bundles no table. Every
 * call site sits inside `if (__DEV__)` too, so a release build carries neither the calls nor their entry names.
 */
import React from 'react';

export interface RecordedWarning {
  readonly key: string;
  readonly message: string;
}

const warned = new Map<string, string>();

/** Warns `message` once per `key` in development; answers whether it warned now. */
export function warnOnce(key: string, message: string): boolean {
  if (!__DEV__ || warned.has(key)) {
    return false;
  }
  warned.set(key, message);
  console.warn(message);
  return true;
}

/** Whether `key` has warned in this process (development only; always false in a release build). */
export function hasWarned(key: string): boolean {
  return warned.has(key);
}

/** @internal Every warning so far, in order (`/testing`'s `recordedWarnings()`). */
export function recordedWarningsForTesting(): readonly RecordedWarning[] {
  return [...warned.entries()].map(([key, message]) => ({key, message}));
}

/** @internal Lets every warning say itself again (`/testing`'s `resetWarnings()`). */
export function resetWarningsForTesting(): void {
  warned.clear();
}

/** Says `message` once per `key` in development as an error (a value the package ignores); answers whether it did now. */
export function errorOnce(key: string, message: string): boolean {
  if (!__DEV__ || warned.has(key)) {
    return false;
  }
  warned.set(key, message);
  console.error(message);
  return true;
}

type KnownProps = Readonly<Record<string, readonly string[] | null>>;

const knownNames = new Map<string, ReadonlySet<string> | null>();
/** The entry whose check a library hand-off skips for the synchronous part of a call (`withoutCheck`). */
let skipping: string | null = null;

function knownNamesOf(
  entry: string,
  table: KnownProps,
): ReadonlySet<string> | null {
  let names = knownNames.get(entry);
  if (names === undefined) {
    const list = table[entry];
    names = list === undefined || list === null ? null : new Set(list);
    knownNames.set(entry, names);
  }
  return names;
}

/**
 * Says, once per entry and key in development, each key of `value` with a defined value that `entry` does not take:
 * a name outside the entry's types (a typo, a cast, a spread) would otherwise be ignored without a word.
 *
 *   if (__DEV__) {
 *     reportUnknownProps('DragSnapView', props);   // where the entry reads its props or options
 *   }
 */
export function reportUnknownProps(entry: string, value: unknown): void {
  // The table is required inside this branch, so a release build (`__DEV__` false) ships neither the check nor it.
  if (__DEV__) {
    if (value === null || typeof value !== 'object' || entry === skipping) {
      return;
    }
    const table: KnownProps = (
      require('./knownProps.generated') as {KNOWN_PROPS: KnownProps}
    ).KNOWN_PROPS;
    const names = knownNamesOf(entry, table);
    if (names === null) {
      return;
    }
    for (const [key, given] of Object.entries(value)) {
      if (given !== undefined && !names.has(key)) {
        errorOnce(
          `unknown-prop:${entry}:${key}`,
          `Astryx: ${entry} takes no \`${key}\`; it is ignored.`,
        );
      }
    }
  }
}

/**
 * Runs `run` with `inner`'s check skipped for its synchronous part: a library entry checked the app's value under its
 * own name and hands it to the inner entry `inner` (the file picker hook to the picker).
 *
 *   if (__DEV__) {
 *     reportUnknownProps('useFilePicker().pick', request);
 *   }
 *   return withoutCheck('AstryxFilePicker.pick', () => AstryxFilePicker.pick(request));
 */
export function withoutCheck<R>(inner: string, run: () => R): R {
  if (!__DEV__) {
    return run();
  }
  const previous = skipping;
  skipping = inner;
  try {
    return run();
  } finally {
    skipping = previous;
  }
}

/** The value a library component checked and hands to the inner entry it renders; null outside such a hand-off. */
export interface HandedOn {
  readonly inner: string;
  readonly value: unknown;
}

/**
 * Names the value a library component checked under its own name and hands, unchanged, to an inner entry it renders
 * (WebView's session to the platform web view). The inner entry skips its check for that value only.
 */
export const HandedOnContext = React.createContext<HandedOn | null>(null);

/** Whether `value` reaching `inner` is the value a library component checked and handed on. */
export function isHandedOn(
  handedOn: HandedOn | null,
  inner: string,
  value: unknown,
): boolean {
  return (
    handedOn !== null && handedOn.inner === inner && handedOn.value === value
  );
}
