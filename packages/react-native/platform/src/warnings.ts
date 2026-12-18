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
 * table loads only in development: a release build folds the `__DEV__` branch away, and Metro bundles no table.
 */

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
/**
 * The library's own copies of the app's values that one entry has checked and hands on to another (the file picker
 * hook's request to the picker, WebView's session to the platform web view), by the inner entry: that entry skips
 * them, so each name reports once, under the entry the app called. The app never holds a copy, so the same value
 * passed by the app to any entry, the inner one included, is checked as usual. The marks outlive `resetWarnings()`:
 * they say which entry a copy is for, not what has been said.
 */
const handedOn = new WeakMap<object, string>();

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
 *   reportUnknownProps('DragSnapView', props);   // where the entry reads its props or options
 */
export function reportUnknownProps(entry: string, value: unknown): void {
  // The table is required inside this branch, so a release build (`__DEV__` false) ships neither the check nor it.
  if (__DEV__) {
    if (
      value === null ||
      typeof value !== 'object' ||
      handedOn.get(value) === entry
    ) {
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
 * Answers a copy of the app's `value` marked for `inner`, the library entry it is handed on to, which skips it. The
 * entry handing it on checks `value` itself (`reportUnknownProps`), on every render where it renders. In a release
 * build it answers `value` itself.
 */
export function handOnUnchecked<T extends object>(
  inner: string,
  value: T | undefined,
): T | undefined {
  if (!__DEV__ || value === undefined || value === null) {
    return value;
  }
  const copy = copyLike(value);
  handedOn.set(copy, inner);
  return copy;
}

/**
 * A copy that behaves like `value` everywhere but its identity: the same prototype, the same own properties (getters,
 * non-enumerable and symbol keys included, nested values shared), and the same frozen, sealed or fixed state.
 */
function copyLike<T extends object>(value: T): T {
  const copy = Object.create(
    Object.getPrototypeOf(value),
    Object.getOwnPropertyDescriptors(value),
  ) as T;
  if (Object.isFrozen(value)) {
    Object.freeze(copy);
  } else if (Object.isSealed(value)) {
    Object.seal(copy);
  } else if (!Object.isExtensible(value)) {
    Object.preventExtensions(copy);
  }
  return copy;
}

/**
 * Checks `value` under `entry` (the entry the app called) and answers the copy to hand on to `inner`, the library entry
 * it goes to, which skips that copy. In a release build it answers `value` itself.
 *
 *   const sent = reportUnknownPropsHandedOn('useFilePicker().pick', 'AstryxFilePicker.pick', request);
 */
export function reportUnknownPropsHandedOn<T extends object>(
  entry: string,
  inner: string,
  value: T,
): T;
export function reportUnknownPropsHandedOn<T extends object>(
  entry: string,
  inner: string,
  value: T | undefined,
): T | undefined;
export function reportUnknownPropsHandedOn<T extends object>(
  entry: string,
  inner: string,
  value: T | undefined,
): T | undefined {
  reportUnknownProps(entry, value);
  return handOnUnchecked(inner, value);
}
