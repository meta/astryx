// Copyright (c) Meta Platforms, Inc. and affiliates.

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
