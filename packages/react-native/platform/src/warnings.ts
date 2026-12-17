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
