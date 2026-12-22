// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The web view's link long-press menu (AstryxWebView revision 10): the `linkMenu` prop's
// JSON read into a menu, and the rules that pick a long-pressed link's actions — the same rules, case for case, as
// src/web/linkMenu.ts (its tests and ios/web/tests/AstryxWebLinkMenuTests.mm walk the same cases). See AstryxWebLinkMenu.mm.
#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

#ifdef __cplusplus
extern "C" {
#endif

/** The link menu's schemes: http, https, mailto, tel, sms (no matcher widens it). */
FOUNDATION_EXTERN NSArray<NSString *> *AstryxWebLinkMenuSchemes(void);

/**
 * `href` read without a URL parser: `@{@"scheme", @"host", @"path"}` (scheme and host lower-case; the path as written,
 * `/` when a `//` link has none), or nil when it has no scheme.
 */
FOUNDATION_EXTERN NSDictionary<NSString *, NSString *> *_Nullable AstryxWebLinkPartsOf(NSString *_Nullable href);

/** Whether `href` can get a link menu at all (its scheme is one of `AstryxWebLinkMenuSchemes()`). */
FOUNDATION_EXTERN BOOL AstryxWebLinkMenuLink(NSString *_Nullable href);

/** Whether `host` (lower-case) fits `pattern`: exact (case-insensitive), or a subdomain of `*.<domain>` (never over a public suffix). Patterns are ASCII or punycode, as WebKit's links are. */
FOUNDATION_EXTERN BOOL AstryxWebLinkHostMatches(NSString *_Nullable pattern, NSString *host);

/** Whether `path` starts with `prefix` by whole segments (a web session pin's rule); a prefix not starting with `/` fits nothing. */
FOUNDATION_EXTERN BOOL AstryxWebLinkPathMatches(NSString *_Nullable prefix, NSString *path);

/**
 * The prop's JSON as a menu: `@{@"title": @"href"|@"none", @"actions": @[@{@"id", @"title", @"image"?, @"destructive"?,
 * @"match"?: @{@"schemes"?, @"hosts"?, @"pathPrefix"?}}]}` with match lists lower-cased; nil when absent, malformed, or
 * without a well-formed action (no menu). Never throws.
 */
FOUNDATION_EXTERN NSDictionary *_Nullable AstryxWebLinkMenuParse(NSString *_Nullable json);

/** The actions of `menu` (from AstryxWebLinkMenuParse) a long press on `href` offers, in order; empty: no menu. */
FOUNDATION_EXTERN NSArray<NSDictionary *> *AstryxWebLinkMenuActionsFor(NSDictionary *_Nullable menu, NSString *_Nullable href);

#ifdef __cplusplus
}
#endif

NS_ASSUME_NONNULL_END
