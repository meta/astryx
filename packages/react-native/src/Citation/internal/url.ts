// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Citation/internal/url.ts
 * @input A citation's source url
 * @output Whether the citation may navigate to it
 * @position Private to Citation. This library's reading of core's shared navigation rule (Link `href`, whose source is
 *   not vendored): a blank url and script-bearing schemes (`javascript:`, `vbscript:`, `data:`) are rejected; web
 *   links, `mailto:`, `tel:`, app schemes and relative paths are accepted. A rejected citation stays visible, inert.
 *   Since the wave-3 merge it builds on the shared rule (src/internal/href.ts, which `useOpenURL` also applies) and
 *   stays stricter: a blank url and every `data:` url are rejected too.
 */
import {isAcceptedHref} from '../../internal/href';

const REJECTED_SCHEMES = new Set(['javascript', 'vbscript', 'data']);

export function isAcceptedURL(url: string | undefined): url is string {
  if (url === undefined) {
    return false;
  }
  // Browsers ignore control characters and whitespace inside a scheme; so does this check.
  const cleaned = Array.from(url)
    .filter(ch => ch.charCodeAt(0) > 0x20 && ch.charCodeAt(0) !== 0x7f)
    .join('');
  if (cleaned === '') {
    return false;
  }
  const scheme = /^([a-zA-Z][a-zA-Z\d+.-]*):/.exec(cleaned)?.[1]?.toLowerCase();
  return (
    isAcceptedHref(url) &&
    (scheme === undefined || !REJECTED_SCHEMES.has(scheme))
  );
}
