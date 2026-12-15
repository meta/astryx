// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The storage namespace of the runtime a module serves (AstryxStorage,
// AstryxFiles' cache and the other per-runtime stores): `project-<hash>` for a hosted project (a
// registration), `app` for every other runtime.
// See AstryxStorageNamespace.mm.
#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

/**
 * The one prefix of every persistent store identifier the platform names on iOS: Keychain services and key tags,
 * the cookie jars and the website data stores. Every such identifier is
 * `AstryxStoreIdentifier(@"<domain>.<rest>")`, so a store keeps its data across releases while this prefix stays.
 */
static NSString *const AstryxStoreIdentifierPrefix = @"org.astryx.platform";

/** `<prefix>.<suffix>`: the identifier of a store in one domain (`secure.<namespace>`, `identity.<namespace>`, …). */
static inline NSString *AstryxStoreIdentifier(NSString *suffix)
{
  return [NSString stringWithFormat:@"%@.%@", AstryxStoreIdentifierPrefix, suffix];
}

/**
 * Called by the project host with a project's bundle URL before its runtime
 * starts: from then on, a module whose runtime loaded that URL works in the project's namespace. NO (nothing registered)
 * for the app's own bundle URL — in its package, or one an app runtime already resolved as `app` — which the host must
 * not start as a project.
 */
FOUNDATION_EXPORT BOOL AstryxRegisterProjectBundleURL(NSURL *bundleURL);

/**
 * The namespace for a runtime that loaded `bundleURL` (its RCTBundleManager's): the project's `project-<hash>` when the
 * Project host registered that URL, else `app` (an over-the-air update and a dev-server bundle included; see the .mm).
 */
FOUNDATION_EXPORT NSString *AstryxStorageNamespaceForBundleURL(NSURL *_Nullable bundleURL);

/**
 * The namespace a URL names when no runtime of this call loaded it (AstryxStorage.clearProjectData): the project's
 * `project-<hash>` for any URL but the app's own package bundle (`app`), registered or not.
 */
FOUNDATION_EXPORT NSString *AstryxStorageNamespaceLookup(NSURL *_Nullable bundleURL);

/**
 * The namespace a native module works in, keyed by its runtime (W2b, review 2 #12): the one the module's host handed it
 * when it created the module (a hosted project's runtime, AstryxSetStorageNamespaceForModule), else the bundle URL rule
 * above for its runtime (the app's own). Modules call this, never derive a namespace from a URL themselves.
 */
FOUNDATION_EXPORT NSString *AstryxStorageNamespaceForModule(id module);

/** The project host, as it creates a project runtime's module: the namespace that module works in, for its lifetime. */
FOUNDATION_EXPORT void AstryxSetStorageNamespaceForModule(id module, NSString *ns);

/**
 * A hosted project's trust origin — its bundle URL's `scheme://host[:port]`, the origin the consent sheet names — for
 * the namespace its runtime works in. The project host records it with the namespace it hands the project's modules
 * (the project host's registration); nil for the app or an unknown namespace. A project's `origin: 'project'` requests
 * carry it, and the follow-up grant compares it.
 */
FOUNDATION_EXPORT void AstryxSetProjectTrustOrigin(NSString *ns, NSString *origin);
FOUNDATION_EXPORT NSString *_Nullable AstryxProjectTrustOriginForNamespace(NSString *ns);

/**
 * Whether a runtime of namespace `caller` may take over process-wide UI another runtime of namespace `owner` holds (a
 * system sheet in flight, a consent sheet and what follows it): its own, always; the app's runtime takes over a
 * Hosted project's; a project never takes over the app's or another project's. Two hosts share
 * one process when a host app runs a hosted project, so every single-slot UI asks this before replacing what is up.
 */
FOUNDATION_EXPORT BOOL AstryxNamespaceMayPreempt(NSString *_Nullable caller, NSString *_Nullable owner);

/** SHA-256 of `string`'s UTF-8 bytes, as lower-case hex. */
FOUNDATION_EXPORT NSString *AstryxSHA256Hex(NSString *string);

/** The prefix of a hosted project's namespace: the prefix, then 16 hex characters of the project's key. */
FOUNDATION_EXPORT NSString *const AstryxProjectNamespacePrefix;

NS_ASSUME_NONNULL_END
