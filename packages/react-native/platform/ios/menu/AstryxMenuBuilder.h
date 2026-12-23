// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The one JSON → UIMenu builder: the system menu host (AstryxSystemMenu) and the
// navigation hosts' bar item and title menus build their UIMenus here. See AstryxMenuBuilder.mm.
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

/** Called with a chosen row's `id`. */
typedef void (^AstryxMenuSelectHandler)(NSString *identifier);

/** A row image drawn from characters (an emoji, a letter): original colours, one image per light/dark style. */
FOUNDATION_EXTERN UIImage *_Nullable AstryxMenuGlyphImage(NSString *_Nullable glyph);

/**
 * Builds the menu a JSON root describes; nil when it is empty or malformed. Two roots are read:
 * - the system menu's tree (src/menu/toNative.ts): `{title, heading?, children: [{t: 'action'|'menu'|'loading', …}]}`;
 * - AstryxMenuSpec v1 (the navigation hosts): `{version: 1, title?, items: [row]}`, a row being
 *   `{id, title, subtitle?, icon?: {sf?, glyph?, image?}, destructive?, disabled?, checked?, inline?, items?: [row]}` (a row with
 *   `items` is a submenu, shown in place between dividers with `inline`) — or a system-tree node (a row carrying `t`). Another `version` builds nothing (a newer
 *   bundle's menu on an older binary: no menu rather than a wrong one).
 * The root menu's title is the system tree's `heading`, or the spec's `title`.
 */
FOUNDATION_EXTERN UIMenu *_Nullable AstryxMenuFromJSON(NSString *_Nullable json, AstryxMenuSelectHandler handler);

/** The elements of a node list (either shape, per node). */
FOUNDATION_EXTERN NSArray<UIMenuElement *> *AstryxMenuElements(NSArray *nodes, AstryxMenuSelectHandler handler);

NS_ASSUME_NONNULL_END
