// Copyright (c) Meta Platforms, Inc. and affiliates.

// The platform's one cookie rule on iOS (RFC 6265bis, as Chromium's store enforces it; the Android twin is
// network/AstryxCookieRules.kt): `AstryxCookies.set` (AstryxNetwork.mm), `AstryxWebSessions.create` and AstryxWebView's
// flat `sessionCookies` all check a cookie here, so the three never drift (a `__Host-` name with a path other than `/`,
// or a value holding a `"`, is refused everywhere alike). Pure functions, XCTest-covered (ios/Tests).
#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

#ifdef __cplusplus
extern "C" {
#endif

/** An http(s) URL with a host, or nil. */
NSURL *_Nullable AstryxCookieURL(NSString *_Nullable text);

/**
 * The rule for a cookie as `AstryxCookies.set` takes it: nil when acceptable, else a short message naming the field
 * (`name: a cookie token`, `path: starts with /`, …; the caller's reason is `invalid-cookie`). `url` is the page the
 * cookie is set for (nil: refused), `domain` '' for a host-only cookie, `sameSite` lower case.
 */
NSString *_Nullable AstryxCookieCheck(NSURL *_Nullable url, NSString *name, NSString *value, NSString *path, NSString *domain, BOOL secure, NSString *sameSite);

/**
 * A web view session cookie under the same rule, as the view writes it — Secure, HttpOnly, a session cookie, host-only
 * (no Domain attribute) for exactly `domain`, the page's https host. `page` is the page's URL, or nil before it is
 * known (AstryxWebSessions.create: the cookie's own host stands in). nil when acceptable, else the message (the
 * caller's reason is `invalid-config`).
 */
NSString *_Nullable AstryxSessionCookieCheck(NSURL *_Nullable page, NSString *name, NSString *value, NSString *domain, NSString *path);

#ifdef __cplusplus
}
#endif

NS_ASSUME_NONNULL_END
