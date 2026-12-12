// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Who a project's request says it comes from (`Origin`). In an Astryx Preview project the platform sets it, never the
 * project: one of two values, picked with a typed option, never a free string.
 *
 * - No option: fetch and XMLHttpRequest send no `Origin` (React Native's own behaviour); a WebSocket
 *   handshake sends `'self'` (as React Native's sockets do).
 * - `'self'`: the request URL's own http(s) origin (`wss://h:444/x` → `https://h:444`).
 * - `'project'`: the project's recorded trust origin (its bundle URL's origin, which the project host records and the
 *   consent sheet shows); no `Origin` at all when the host recorded none.
 *
 * A hand-set `Origin` header is dropped (with one development warning per call site); the native request handlers drop
 * it too, so a project calling the modules directly gets the same. The app's own runtime keeps React Native's behaviour:
 * it has no project origin, so `origin: 'project'` has no effect there and warns once per call site in development (a
 * TypeError is the 0.2 answer; CHANGELOG, "Known gaps").
 */
export type OriginMode = 'self' | 'project';

/** The internal request header carrying the mode; the native handlers remove it before anything is sent. */
export const ORIGIN_MODE_HEADER = 'X-Astryx-Origin';

/** The option's value, checked (`undefined`: the caller's default); anything else throws a TypeError. */
export function checkOriginMode(
  value: unknown,
  where: string,
): OriginMode | undefined {
  if (value === undefined) return undefined;
  if (value === 'self' || value === 'project') return value;
  throw new TypeError(`${where}: origin must be 'self' or 'project'`);
}

const warned = new Set<string>();

/** The option's one warning seam: `message` once per `key` (a call site and a cause), in development builds only. */
function warnOnce(key: string, message: string): void {
  if (warned.has(key) || typeof __DEV__ === 'undefined' || !__DEV__) return;
  warned.add(key);
  console.warn(message);
}

/** Removes any hand-set `Origin` (and the internal mode header) from `headers`, warning once per call site in development. */
export function dropHandSetOrigin(
  headers: Record<string, string>,
  where: string,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers)) {
    const lower = name.toLowerCase();
    if (lower === 'origin') {
      warnOnce(
        `${where}:hand-set-origin`,
        `${where}: a hand-set Origin header is dropped; the platform sets it (option origin: 'self' | 'project')`,
      );
      continue;
    }
    if (lower === ORIGIN_MODE_HEADER.toLowerCase()) continue;
    out[name] = value;
  }
  return out;
}

/**
 * `origin: 'project'` where this runtime has no project origin — the app's own runtime, or a host before AstryxNetwork
 * 4 — is not an error yet: the request goes out as React Native sends it, with one development warning per call site
 * (`where`). 0.2 makes it a TypeError, as the invalid-value path already is.
 */
export function warnProjectOriginIgnored(where: string): void {
  warnOnce(
    `${where}:project-origin`,
    `${where}: origin 'project' has no effect in this runtime (the app's own runtime, or a host before AstryxNetwork 4, has no project origin); the request goes out as React Native sends it`,
  );
}

/** @internal Tests: let every origin warning fire again. */
export function resetOriginWarningForTesting(): void {
  warned.clear();
}
