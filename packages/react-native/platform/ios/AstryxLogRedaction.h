// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxLogRedaction: what this package may write to the system log about a URL or a message that can hold one.
//
// A media or bundle URL can be signed (its query grants access: a token, a signature, an expiry), and an error message
// or a project's JS error can quote such a URL in full. Logs are readable by anyone with the device (Console.app, a
// sysdiagnose), so this package never logs a URL's path, query, fragment or user info: only its scheme and host (and
// port), e.g. `https://media.example.com`. Every `os_log` call that mentions a URL or a message that may quote one goes
// through these functions (scripts/check-repository.py flags the ones that do not).
#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

#ifdef __cplusplus
extern "C" {
#endif

/** `url` (an NSURL or NSString) as `scheme://host[:port]`; "(none)" when empty, "(not a URL)" when it has no scheme. */
NSString *AstryxLogURL(id _Nullable url);

/** `text` with every URL in it reduced to `scheme://host[:port]` (AstryxLogURL); "" for nil. */
NSString *AstryxLogText(NSString *_Nullable text);

/**
 * The `message` of a native result built from platform text (an NSError's description): AstryxLogText, and every
 * absolute file path reduced to `…/<last component>` (a path names the app's container and the caller's files). A
 * result's message never carries a URL's path or query, a cookie, a key or a token (the API review's principle 1).
 */
NSString *AstryxResultText(NSString *_Nullable text);

#ifdef __cplusplus
}
#endif

NS_ASSUME_NONNULL_END
