// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The SF Symbol for a menu row's `icon`: the host's `symbols` table first (the library passes its icon vocabulary,
 * `SYMBOL_NAMES`, so a menu row and a symbol-drawn Icon pick the same glyph; apps add namespaced names such as
 * `app:trash`), else the icon name itself, taken as an SF Symbol name (a direct caller names the symbol). An empty
 * mapping ('') means no image: the row draws no icon, never an empty or wrong template image.
 */

let defaults: Readonly<Record<string, string>> | undefined;

/**
 * The icon table a menu without a host of its own reads (the web view's link menu): the library installs its Astryx
 * icon names → SF Symbols when it loads (src/platform/hosts/systemMenuHost.ts), so `icon: 'link'` means the same glyph
 * in a link menu as in a system menu; without the library, names are taken as SF Symbol names. @internal
 */
export function setMenuSymbolDefaults(
  table: Readonly<Record<string, string>> | undefined,
): void {
  defaults = table;
}

/** The installed default table, or undefined (names are SF Symbol names). @internal */
export function menuSymbolDefaults():
  Readonly<Record<string, string>> | undefined {
  return defaults;
}

/** The SF Symbol for `icon`: `symbols[icon]` when mapped (an empty string suppresses the image), else `icon` itself. */
export function sfSymbolFor(
  icon: string | undefined,
  symbols: Readonly<Record<string, string>> | undefined,
): string | undefined {
  if (icon === undefined || icon === '') {
    return undefined;
  }
  if (
    symbols !== undefined &&
    Object.prototype.hasOwnProperty.call(symbols, icon)
  ) {
    const mapped = symbols[icon];
    return mapped !== undefined && mapped !== '' ? mapped : undefined;
  }
  return icon;
}
