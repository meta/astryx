// Copyright (c) Meta Platforms, Inc. and affiliates.

#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

/**
 * AstryxNetwork version 5, `fetchUntrusted`: one HTTPS request for a URL the app's code did not choose, from a session
 * that presents NO identity — an ephemeral NSURLSession whose delegate answers a client-certificate challenge with
 * RejectProtectionSpace (so no identity of any namespace is ever offered), no cookie storage, no cache, no credential
 * storage — and follows NO redirect (willPerformHTTPRedirection answers nil: the 3xx is the result; JavaScript decides
 * each hop). React Native's own request handler always follows redirects and cannot refuse an identity, so this is a
 * session of its own by design. The body is read with the caller's opt-in cap (`maxBytes`; the platform caps nothing)
 * and returned base64.
 */
@interface AstryxUntrustedFetch : NSObject

/** The one shared identity-less session (lazily made; tests inspect its configuration). */
+ (NSURLSession *)session;

/** The pure rule: the request URL when it may be requested here (https, a host, no credentials), else nil with `reason`/`message`. */
+ (nullable NSURL *)acceptURL:(nullable NSString *)url reason:(NSString *_Nullable *_Nullable)reason message:(NSString *_Nullable *_Nullable)message;

/** The pure rule: whether a request header goes on the wire (not cookie, proxy, host, framing or hop-by-hop; no line break). */
+ (BOOL)sendsHeader:(NSString *)name value:(NSString *)value;

/**
 * Runs the request (off the main thread) and calls `completion` once with the module's result dictionary (`status`,
 * `reason`, `message`, `httpStatus`, `statusText`, `headers` (name/value pairs), `url`, `bodyBase64`, `bytes`).
 */
+ (void)run:(nullable NSString *)url
        method:(nullable NSString *)method
       headers:(NSArray<NSDictionary<NSString *, NSString *> *> *)headers
  connectTimeoutMs:(double)connectTimeoutMs
  totalTimeoutMs:(double)totalTimeoutMs
      maxBytes:(long long)maxBytes
    completion:(void (^)(NSDictionary *result))completion;

@end

NS_ASSUME_NONNULL_END
