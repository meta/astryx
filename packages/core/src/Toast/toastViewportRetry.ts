// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file toastViewportRetry.ts
 * @input The error of a failed toast viewport import, and the attempt number
 * @output Exports failedModuleUrl, retryUrl and RETRY_DELAYS_MS
 * @position Toast's deferred viewport load. A browser keeps a native module
 *   whose fetch failed in its module map, so an import of the same URL fails
 *   again with no request. A retry therefore asks for the URL that failed
 *   with a query added, when the engine names that URL in its error.
 */

/** The waits before the next tries, after a failed load, in ms. */
export const RETRY_DELAYS_MS: ReadonlyArray<number> = [1000, 4000];

/**
 * The URL of the native module that did not load, when the error names it:
 * Chromium's "Failed to fetch dynamically imported module: <url>" and
 * Firefox's "error loading dynamically imported module: <url>". Safari names
 * no URL. A bundler that loads chunks by script tag reports its own error,
 * and a plain retry fetches its chunk again, so this returns null for it.
 */
export function failedModuleUrl(error: unknown): string | null {
  const message = error instanceof Error ? error.message : String(error);
  const match =
    /(?:failed to fetch|error loading) dynamically imported module:\s*(https?:\/\/\S+)/i.exec(
      message,
    );
  return match?.[1] ?? null;
}

/** The URL that failed, with a query the module map has not seen. */
export function retryUrl(url: string, attempt: number): string {
  const next = new URL(url);
  next.searchParams.set('astryx-retry', String(attempt));
  return next.href;
}
