// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The platform's redirect rule for a request it follows itself (AstryxFiles' downloads,
// Files 3), as pure functions (the Android twin is network/AstryxCrossOriginRule.kt; the XCTest target runs the same
// vectors). See AstryxCrossOriginRule.mm.
#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

typedef NS_ENUM(NSInteger, AstryxRedirectMode) { AstryxRedirectModeFollow, AstryxRedirectModeSameOrigin, AstryxRedirectModeError };

#ifdef __cplusplus
extern "C" {
#endif

/**
 * Whether a caller's header may go on a download at all: never `Origin` (any case; the browser's rule, as fetch and
 * WebSocket): a page's script must not claim another origin to a server that trusts it; nor the platform's internal
 * `X-Astryx-Origin` (a download takes no Origin mode, and nothing internal reaches a server). Dropped, not refused.
 */
BOOL AstryxDownloadHeaderAllowed(NSString *name);

/** The caller's `redirect` option; NO for an unknown value (the module answers `invalid-option`). */
BOOL AstryxRedirectModeFromString(NSString *_Nullable value, AstryxRedirectMode *mode);

/** Same scheme, host (case-insensitive) and port (defaults filled in). */
BOOL AstryxSameOrigin(NSURL *a, NSURL *b);

/** A header a cross-origin hop keeps (`hasBody`: the redirected request still carries its body). */
BOOL AstryxIsSafeHeader(NSString *name, BOOL hasBody);

/**
 * Applies the rule to a redirect of `from` (the request that got `status`) to `next` (the system's proposed request;
 * its URL is the resolved Location), `hops` redirects followed so far. Returns the request to send, or nil with
 * `refusal` set (a message naming no URL path or query).
 */
NSURLRequest *_Nullable AstryxRedirectNext(NSURLRequest *from, NSInteger status, NSURLRequest *next, AstryxRedirectMode mode, NSInteger hops, NSString *_Nullable *_Nullable refusal);

#ifdef __cplusplus
}
#endif

NS_ASSUME_NONNULL_END
