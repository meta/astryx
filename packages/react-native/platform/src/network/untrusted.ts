// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Content-chosen URLs and the device identity. The runtime's own requests present the namespace's
 * TLS client certificate to a bound host — fetch, XHR, React Native's `Image`, WebSockets, `AstryxFiles` — and since the
 * audit only to the host the app's code asked for. A URL that CONTENT chose (an image in a message or an artifact, a
 * citation's icon, a thumbnail, a video poster, a link preview) can name an identity host directly, which would make
 * the app send an authenticated GET the person never asked for. Two rules, pure and tested here:
 *
 * - `untrustedRequestHeaders(url, headers?)` adds the platform's `X-Astryx-No-Identity` marker, which both native
 *   request handlers honour (the request presents no client certificate at any host; the marker never goes on the
 *   wire) — unless the URL's host is in `contentIdentityHosts`. `untrustedImageSource(uri, headers?)` is the same for an
 *   RN `Image` source. Every library component that renders a URL from content uses one of them by default.
 * - `setContentIdentityHosts(hosts)`: the app's opt-in — each entry lets content trigger authenticated GETs to that
 *   host. Exact host names only, lower-cased, no wildcards, no scheme, port or path (the host-table rule; an
 *   entry that is not one is refused and reported). Empty by default. The app's own code
 *   sets it, never content and never a namespaced runtime (the list is this runtime's JavaScript state).
 *
 * For app authors: each host listed gets the request-forgery primitive back FOR THAT HOST — a content-chosen URL there
 * carries the device identity. List only hosts that SERVE IMAGES or files and whose GETs are side-effect free (an
 * artifact CDN, a thumbnail host); never a general internal host — an intranet's main site, an API host, anything
 * with pages or endpoints behind the identity. `setContentIdentityHosts` warns on entries that look like one (a
 * `www.` host, or a bare two-label domain) in `warnings`; they are still accepted — the warning is the review prompt.
 */

/** The request header both native handlers read and strip: the request presents no client certificate at any host. */
export const NO_IDENTITY_HEADER = 'X-Astryx-No-Identity';

let contentHosts: ReadonlySet<string> = new Set();

const HOST =
  /^(?=.{1,253}$)(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))*$/;

/** Whether `entry` is one exact host name (lower-case ASCII labels; no wildcard, scheme, port, path or IDN raw form). */
export function isExactHost(entry: string): boolean {
  return typeof entry === 'string' && HOST.test(entry) && !entry.includes('*');
}

/** Whether `host` looks like a general site rather than an image or file host: `www.` or a bare two-label domain. */
export function looksLikeGeneralHost(host: string): boolean {
  if (host.startsWith('www.')) {
    return true;
  }
  const labels = host.split('.');
  return labels.length <= 2 && host !== 'localhost';
}

/**
 * Sets the hosts content may address with the device identity. Returns what was accepted, what was refused (a
 * wildcard, a scheme, a port, a path, upper case, an empty string — dropped, not normalized) and `warnings`: accepted
 * entries that look like a general host (see the header), one line each, also sent to `console.warn` in development.
 */
export function setContentIdentityHosts(hosts: readonly string[]): {
  accepted: readonly string[];
  refused: readonly string[];
  warnings: readonly string[];
} {
  const accepted: string[] = [];
  const refused: string[] = [];
  const warnings: string[] = [];
  for (const entry of hosts) {
    if (!isExactHost(entry)) {
      refused.push(entry);
      continue;
    }
    accepted.push(entry);
    if (looksLikeGeneralHost(entry)) {
      warnings.push(
        `setContentIdentityHosts: "${entry}" looks like a general host; list only hosts that serve images or files, never an intranet's main site or an API host (content-chosen URLs there carry the device identity).`,
      );
    }
  }
  contentHosts = new Set(accepted);
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    for (const warning of warnings) {
      console.warn(warning);
    }
  }
  return {accepted, refused, warnings};
}

/** The hosts content may address with the device identity (the app's list; empty by default). */
export function contentIdentityHosts(): readonly string[] {
  return [...contentHosts];
}

/** Whether `url`'s host is one the app lets content address with the identity (exact match, case-insensitive). */
export function isContentIdentityHost(url: string): boolean {
  const host = hostOf(url);
  return host !== null && contentHosts.has(host);
}

function hostOf(url: string): string | null {
  try {
    const parsed = new URL(url);
    return parsed.hostname === '' ? null : parsed.hostname.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * The headers for a request whose URL content chose: the caller's plus the no-identity marker, unless the host is opted in.
 * Header names are case-insensitive, so every spelling of the marker the caller passed (`x-astryx-no-identity: 0`
 * included) is dropped first: the result carries exactly one marker, `X-Astryx-No-Identity: 1`, and never a second
 * key whose value a platform might pick instead. Both native handlers read the marker by presence, case-insensitively.
 */
export function untrustedRequestHeaders(
  url: string,
  headers?: Readonly<Record<string, string>>,
): Readonly<Record<string, string>> {
  if (isContentIdentityHost(url)) {
    return {...headers};
  }
  const marker = NO_IDENTITY_HEADER.toLowerCase();
  const result: Record<string, string> = {};
  if (headers) {
    for (const name of Object.keys(headers)) {
      if (name.toLowerCase() !== marker) {
        result[name] = headers[name]!;
      }
    }
  }
  result[NO_IDENTITY_HEADER] = '1';
  return result;
}

/** An RN `Image` source for a URL content chose: `{uri, headers}` with the no-identity marker (unless the host is opted in). */
export function untrustedImageSource(
  uri: string,
  headers?: Readonly<Record<string, string>>,
): {uri: string; headers: Readonly<Record<string, string>>} {
  return {uri, headers: untrustedRequestHeaders(uri, headers)};
}

/** Tests: back to the empty list. */
export function resetContentIdentityHostsForTesting(): void {
  contentHosts = new Set();
}
