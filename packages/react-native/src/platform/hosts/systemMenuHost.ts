// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The platform's system menu host with the library's icon vocabulary: a menu row's `icon` is an Astryx icon name,
 * mapped to its SF Symbol through `SYMBOL_NAMES` (the table PlatformSymbol and Icon read too, so a menu row and a
 * symbol-drawn Icon pick the same glyph; a name with no faithful symbol, such as `checkDouble`, draws no image). Apps
 * add namespaced names (`app:trash`) with `createNativeSystemMenu({symbols})` on the platform.
 */
import {createNativeSystemMenu} from '../../../platform/src/menu/NativeSystemMenu';
import {setMenuSymbolDefaults} from '../../../platform/src/menu/symbols';
import type {SystemMenuHost} from '../../../platform/src/index';
import {SYMBOL_NAMES} from '../capabilities/symbolNames';

/** Astryx icon name → SF Symbol name (names without a faithful symbol map to '' : no image). */
export const SF_SYMBOL_DEFAULTS: Readonly<Record<string, string>> =
  Object.freeze(
    Object.fromEntries(
      Object.entries(SYMBOL_NAMES).map(([icon, names]) => [
        icon,
        names.ios ? names.ios.name : '',
      ]),
    ),
  );

// Menus without a host of their own (NativeWebView's `linkMenu`) read the same table.
setMenuSymbolDefaults(SF_SYMBOL_DEFAULTS);

/** The system menu host the library's `NativeHostsProvider` installs by default. */
export const astryxSystemMenuHost: SystemMenuHost = createNativeSystemMenu({
  symbols: SF_SYMBOL_DEFAULTS,
});

/** A host that also knows `symbols` (an app's namespaced icons), over the Astryx table. */
export function createAstryxSystemMenuHost(
  symbols: Readonly<Record<string, string>> = {},
): SystemMenuHost {
  return createNativeSystemMenu({symbols: {...SF_SYMBOL_DEFAULTS, ...symbols}});
}
