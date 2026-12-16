// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/href.ts
 * @input An `href` any component is about to open (Button, IconButton, Link, Item, Avatar, Token, Citation …)
 * @output Whether the destination is accepted under core's shared navigation rule
 * @position core Link `href`: after control characters are removed, outer whitespace trimmed and the scheme read
 *   case-insensitively, `javascript:`, `vbscript:` and `data:text/html` are rejected; relative paths, fragments,
 *   protocol-relative URLs, http(s), mailto, tel and other schemes are accepted. A rejected destination is inert:
 *   nothing opens and no app opener is called. Written by B06 for Link, LinkProvider and Item; moved here at the
 *   wave-3 merge so `useOpenURL` (src/internal/link.ts) applies it to every caller, whatever provider is above.
 *   `isAcceptedImageSource` is Markdown's stricter image rule (every `data:` URL rejected too). Both are public through
 *   the `./markdown` entry, for apps that open links or load images from the parsed tree.
 */

function withoutControlCharacters(text: string): string {
  let out = '';
  for (const char of text) {
    const code = char.charCodeAt(0);
    if (code > 0x1f && code !== 0x7f) {
      out += char;
    }
  }
  return out;
}

export function isAcceptedHref(href: string): boolean {
  const cleaned = withoutControlCharacters(href).trim().toLowerCase();
  const scheme = /^([a-z][a-z0-9+.-]*):/.exec(cleaned)?.[1];
  if (scheme === undefined) {
    return true;
  }
  if (scheme === 'javascript' || scheme === 'vbscript') {
    return false;
  }
  if (scheme === 'data') {
    return !cleaned.startsWith('data:text/html');
  }
  return true;
}

/** core: image URLs follow a stricter policy than links — every `data:` URL is rejected, besides the navigation rule. */
export function isAcceptedImageSource(src: string): boolean {
  const cleaned = withoutControlCharacters(src).trim();
  return cleaned !== '' && isAcceptedHref(cleaned) && !/^data:/i.test(cleaned);
}
