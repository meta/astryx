// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * SF Symbol names for the app's own icons in system menus (UIMenu on iOS). The app root's system menu host carries them
 * (docs/capabilities.tsx, `AstryxAppRoot`'s `nativeHosts={{systemMenuHost}}` in an app of its own: the platform
 * package's `createNativeSystemMenu({symbols})`), over the library's table, so the More menu's React rows, Groups and
 * Settings carry a glyph in a system menu as the built-in names do. With the native menu unavailable (Android, Jest),
 * every menu stays drawn by the library. The symbols are catalog names checked on macOS (`NSImage(systemSymbolName:)`),
 * not simulator captures. A sad or angry face has no SF Symbol: the nearest weather and flame glyphs stand in.
 *
 * App icon name → SF Symbol name for system menu rows.
 */
export const SOCIAL_SYMBOLS: Readonly<Record<string, string>> = {
  'social:thumbsUp': 'hand.thumbsup',
  'social:thumbsUpFill': 'hand.thumbsup.fill',
  'social:groups': 'person.2',
  'social:store': 'storefront',
  'social:globe': 'globe',
  'social:lock': 'lock',
  'social:laugh': 'face.smiling',
  'social:wow': 'sparkles',
  'social:sad': 'cloud.rain',
  'social:angry': 'flame',
  'social:addFriend': 'person.badge.plus',
  'social:memories': 'clock.arrow.circlepath',
  'social:settings': 'gearshape',
  'social:help': 'questionmark.circle',
  'social:smile': 'face.smiling',
  'social:gif': 'play.rectangle',
};
