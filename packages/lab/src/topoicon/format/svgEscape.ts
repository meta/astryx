// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file svgEscape.ts
 * @input Any value written into SVG markup
 * @output Exports escapeXml
 * @position Internal to Lab; the one SVG escape of the topoicon library,
 *   used by every module that writes markup
 */

/**
 * The value as text that is safe in SVG element content and in a
 * double-quoted attribute value.
 */
export function escapeXml(value: unknown): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
