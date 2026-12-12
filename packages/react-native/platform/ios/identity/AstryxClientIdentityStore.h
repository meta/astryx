// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. Where the client identities live (Keychain), per runtime namespace, and how a
// namespace's requests find the identity bound to a host. Used by AstryxClientIdentity (the module), the Preview
// project's HTTP handler and WebSocket provider, and AstryxStorage.clearProjectData. See AstryxClientIdentityStore.mm.
#import <Foundation/Foundation.h>
#import <Security/Security.h>

NS_ASSUME_NONNULL_BEGIN

FOUNDATION_EXPORT BOOL AstryxIdentityValidLabel(NSString *_Nullable label);

/** The label's private key in `ns`, or NULL (CF_RETURNS_RETAINED). */
FOUNDATION_EXPORT SecKeyRef _Nullable AstryxIdentityCopyKey(NSString *ns, NSString *label) CF_RETURNS_RETAINED;

/** Creates the label's P-256 key: in the Secure Enclave, else (with `allowSoftware`) in software. */
FOUNDATION_EXPORT SecKeyRef _Nullable AstryxIdentityCreateKey(NSString *ns, NSString *label, BOOL allowSoftware, BOOL *hardware, NSError *_Nullable *_Nullable error) CF_RETURNS_RETAINED;

/** The label's record: `hardware` (BOOL), `chain` (base64 DER, leaf first), `hosts`; nil without one. */
FOUNDATION_EXPORT NSDictionary *_Nullable AstryxIdentityRecord(NSString *ns, NSString *label);
FOUNDATION_EXPORT BOOL AstryxIdentityWriteRecord(NSString *ns, NSString *label, NSDictionary *record);

/** The labels of `ns`, sorted. */
FOUNDATION_EXPORT NSArray<NSString *> *AstryxIdentityLabels(NSString *ns);

/** Stores the chain (leaf first) after checking the leaf is for the label's key: nil, or the reason it is refused. */
FOUNDATION_EXPORT NSString *_Nullable AstryxIdentityStoreChain(NSString *ns, NSString *label, NSArray<NSData *> *chain);

/** The label's SecIdentity (its key with its stored leaf), or NULL (CF_RETURNS_RETAINED). */
FOUNDATION_EXPORT SecIdentityRef _Nullable AstryxIdentityCopyIdentity(NSString *ns, NSString *label) CF_RETURNS_RETAINED;

/** Whether `host` matches a binding (`host`, or `*.suffix` for its subdomains). */
FOUNDATION_EXPORT BOOL AstryxIdentityHostMatches(NSString *host, NSArray<NSString *> *patterns);

/** Whether runtime `ns` may bind `pattern`: the app's own runtime binds exact hosts only (no `*.` wildcard). */
FOUNDATION_EXPORT BOOL AstryxIdentityNamespaceMayBindPattern(NSString *ns, NSString *pattern);

/** Whether the app declared the app runtime's client identity (Info.plist AstryxAppRuntimeClientIdentity; read once). */
FOUNDATION_EXPORT BOOL AstryxAppRuntimeClientIdentityEnabled(void);

/** The credential `ns` presents to `host` when asked for a client certificate, or nil (no identity bound there). */
FOUNDATION_EXPORT NSURLCredential *_Nullable AstryxIdentityCredentialForHost(NSString *ns, NSString *host);

/**
 * The redirect rule for every identity sink (fetch/XHR/images through the request handler, AstryxFiles downloads): an
 * identity is presented only to the host the app's code asked for — the ORIGINAL request's host — never to a host a
 * redirect led to (a URL the app did not choose could otherwise sign an authenticated request in to an internal host
 * through a redirect). Pure (unit-tested): the handshake host `host` must equal `original`'s host, case-insensitively
 * (ports: the handshake's `port` must equal the original URL's, default 443 for https).
 */
FOUNDATION_EXPORT BOOL AstryxIdentityPresentsAtHost(NSURL *_Nullable original, NSString *_Nullable host, NSInteger port);

#if ASTRYX_TEST_SEAMS
/** Tests: a stand-in for the keychain answer of AstryxIdentityCredentialForHost (nil restores the store). Exists only in the XCTest build (ASTRYX_TEST_SEAMS); an app build has neither the hook nor its setter. */
FOUNDATION_EXPORT void AstryxSetIdentityCredentialProviderForTesting(NSURLCredential *_Nullable (^_Nullable provider)(NSString *ns, NSString *host));
#endif

/** The same for a CFStream / SocketRocket TLS setting: the SecIdentity first, then intermediates; nil without one. */
FOUNDATION_EXPORT NSArray *_Nullable AstryxIdentityStreamCertificatesForHost(NSString *ns, NSString *host);

/** Deletes one identity (key, leaf, record), or every identity of `ns`. */
FOUNDATION_EXPORT void AstryxIdentityRemove(NSString *ns, NSString *label);
FOUNDATION_EXPORT void AstryxIdentityRemoveAll(NSString *ns);

NS_ASSUME_NONNULL_END
