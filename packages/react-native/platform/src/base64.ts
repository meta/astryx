// Copyright (c) Meta Platforms, Inc. and affiliates.

// Base64 to bytes, with no native module: AstryxCrypto's polyfill and the test fakes read it.
/* eslint-disable no-bitwise -- base64 decoding is bit operations */
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_INDEX: Readonly<Record<string, number>> = Object.fromEntries(
  [...B64].map((c, i) => [c, i]),
);

/** Standard base64 (padding optional) to bytes; null on any character outside the alphabet. */
export function decodeBase64(text: string): Uint8Array | null {
  const clean = text.replace(/[=]+$/, '');
  if (clean.length % 4 === 1) {
    return null;
  }
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let bits = 0;
  let value = 0;
  let at = 0;
  for (const c of clean) {
    const index = B64_INDEX[c];
    if (index === undefined) {
      return null;
    }
    value = (value << 6) | index;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[at++] = (value >> bits) & 0xff;
    }
  }
  return out;
}
