// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. Routing a web sign-in's callback to the runtime that started it (AstryxAuthSession):
// the project redirect URI, the state and redirect checks, and PKCE values. See AstryxAuthRouting.mm.
#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

/** `<scheme>://oauth/<namespace>[/<path>]`: the redirect URI that names one runtime's namespace. */
FOUNDATION_EXPORT NSString *AstryxAuthRedirectURI(NSString *scheme, NSString *ns, NSString *_Nullable path);

/** The `state` parameter of a URL's query, else its fragment (implicit flows answer in the fragment); nil without one. */
FOUNDATION_EXPORT NSString *_Nullable AstryxAuthState(NSURL *url);

/** The namespace a URL names as `<scheme>://oauth/<namespace>…`, or nil when it names none. */
FOUNDATION_EXPORT NSString *_Nullable AstryxAuthRedirectNamespace(NSURL *url);

/**
 * Whether a callback may go to the session that `ns` started with `expectedState` (nil: the session sent no state):
 * nil when it may, else the reason it may not (`state-mismatch`, `wrong-project`).
 */
FOUNDATION_EXPORT NSString *_Nullable AstryxAuthCallbackProblem(NSURL *callback, NSString *ns, NSString *_Nullable expectedState);

/**
 * Whether `callback` may go to a flight of runtime `ns` (version 4): nil when it may;
 * `wrong-project` when it names another runtime's namespace (`oauth/<other>`); `redirect-not-owned` when a Preview
 * project's stateful flight receives a callback naming no namespace (the app's own callback). The app's runtime and
 * stateless flights (bound by the app's host allowance) accept a callback naming none.
 */
FOUNDATION_EXPORT NSString *_Nullable AstryxAuthCallbackOwnership(NSURL *callback, NSString *ns, BOOL stateful, NSString *_Nullable allowedHost);

/**
 * The app's entry for `host` in `AstryxAuthProjectCallbackHosts` (Info.plist: an array of dictionaries `{host, authorize,
 * clientParameter, ownClientIds}`, native configuration only), or nil when the host is not listed. A listed host lets a
 * Preview project's stateful flight receive a callback on it that names no namespace (`allowedHost` above), only when
 * AstryxAuthProjectHostCondition passes for its sign-in URL.
 */
FOUNDATION_EXPORT NSDictionary *_Nullable AstryxAuthProjectHostEntry(id _Nullable entries, NSString *_Nullable host);

/**
 * nil when a project's sign-in URL (its text as given) may use `entry`'s host: read by one strict parser (no user info,
 * canonical port, no trailing dot, no dot or empty segments, no encoded slash or backslash, ASCII only), under one of
 * the entry's `authorize` prefixes (https, or http to this device; same host and port, a path prefix on a segment
 * boundary), naming the entry's client parameter (default `app_id`) exactly once in the query and never in the
 * fragment, with a canonical value (a numeric id without leading zeros, or the entry's `clientShape` regular expression
 * matched whole) that is not one of the app's `ownClientIds` (both required). Otherwise the
 * failed condition, as a message naming no URL query.
 */
FOUNDATION_EXPORT NSString *_Nullable AstryxAuthProjectHostCondition(NSDictionary *entry, NSString *startURL);

/** What AstryxAuthCanonicalClient read from a sign-in URL. */
typedef NS_ENUM(NSInteger, AstryxAuthClientReading) {
  /** The URL names no client. */
  AstryxAuthClientNone = 0,
  /** One client, in its canonical form (`client` holds it). */
  AstryxAuthClientCanonical = 1,
  /** A client that cannot be read unambiguously: named twice or by a colliding name, malformed, or not canonical. */
  AstryxAuthClientAmbiguous = 2,
};

/**
 * The client a sign-in URL names, read by the same code as AstryxAuthProjectHostCondition (3j/3l): one strict URL
 * parser; the entry's client parameter (else `client_id`, then `app_id`), in the query only — once, collision-checked,
 * a copy in the fragment, an empty value or a raw `;` makes it ambiguous; names fold ASCII case only — and canonical: `[A-Za-z0-9._-]` matching the entry's
 * `clientShape` whole (default `[1-9][0-9]*`, so with no entry a non-numeric client is ambiguous). Never normalised.
 */
FOUNDATION_EXPORT AstryxAuthClientReading AstryxAuthCanonicalClient(NSDictionary *_Nullable entry, NSURL *url, NSString *_Nullable *_Nullable client);

/** `byteCount` random bytes (SecRandomCopyBytes) as unpadded base64url; nil if the system generator failed. */
FOUNDATION_EXPORT NSString *_Nullable AstryxAuthRandom(NSUInteger byteCount);

/** The PKCE S256 challenge for a verifier: unpadded base64url of SHA-256 over its ASCII bytes. */
FOUNDATION_EXPORT NSString *AstryxAuthChallenge(NSString *verifier);

/** The schemes the app accepts callbacks on: Info.plist `AstryxAuthCallbackSchemes`, else its CFBundleURLTypes schemes. */
FOUNDATION_EXPORT NSArray<NSString *> *AstryxAuthConfiguredSchemes(void);

/** The value of query (else fragment) parameter `name` in `url`; nil without one. */
FOUNDATION_EXPORT NSString *_Nullable AstryxAuthParameter(NSURL *url, NSString *name);

/** `url` with query parameter `name` set to `value` (replacing it; the fragment, if it holds `name`, too). */
FOUNDATION_EXPORT NSURL *AstryxAuthSettingParameter(NSURL *url, NSString *name, NSString *value);

/** `base64url(nonce ‖ value)`; and back: the caller's value if `wrapped` starts with `nonce`, else nil. */
FOUNDATION_EXPORT NSString *AstryxAuthWrapState(NSData *nonce, NSString *value);
FOUNDATION_EXPORT NSString *_Nullable AstryxAuthUnwrapState(NSData *nonce, NSString *wrapped);

/** Random bytes from the system generator; nil if it failed. */
FOUNDATION_EXPORT NSData *_Nullable AstryxAuthRandomBytes(NSUInteger count);

/**
 * A follow-up destination (an https origin and path prefix) read by the one strict reader sign-in URLs go through
 * (AstryxReadStrict, 3e–3j: ASCII without whitespace, control characters, backslashes or userinfo; no trailing dot; a
 * canonical port; a numeric last label refused unless the host is a canonical dotted quad; the path with only
 * unreserved escapes decoded and no dot segment, encoded slash or backslash, or empty segment), narrowed to https and a
 * named host (no IP). nil when refused; else `host`, `port` (NSNumber, 443 by default), `path` and `url` (canonical).
 */
FOUNDATION_EXPORT NSDictionary<NSString *, id> *_Nullable AstryxAuthParseHTTPSLocation(NSString *text);

/** Whether `url` (text) parses by those rules and sits under `prefix` (same host and port, path below at a segment boundary). */
FOUNDATION_EXPORT BOOL AstryxAuthURLUnderPrefix(NSString *url, NSDictionary<NSString *, id> *prefix);

NS_ASSUME_NONNULL_END
