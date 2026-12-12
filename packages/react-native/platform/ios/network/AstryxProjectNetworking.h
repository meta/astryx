// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. Per-namespace HTTP state: cookie jar, URL cache, sessions, and the request handler a
// Preview project's runtime uses for fetch, XMLHttpRequest and images. See AstryxProjectNetworking.mm.
#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

/** The cookie jar of a namespace: the app's shared jar for `app`, else the namespace's own persistent jar. */
FOUNDATION_EXPORT NSHTTPCookieStorage *AstryxCookieStorageForNamespace(NSString *ns);

/** The Origin a project request or WebSocket handshake to `url` carries for `mode` (`self` / `project`); nil: none. */
FOUNDATION_EXPORT NSString *_Nullable AstryxProjectRequestOrigin(NSURL *url, NSString *_Nullable mode, NSString *ns);

/** A session configuration over the namespace's jar (and, for a project, its own URL cache and no credential store). */
FOUNDATION_EXPORT NSURLSessionConfiguration *AstryxSessionConfigurationForNamespace(NSString *ns);

/** One shared delegate-less session per namespace (downloads); for `app`, one over the app runtime's HTTP cache. */
FOUNDATION_EXPORT NSURLSession *AstryxSessionForNamespace(NSString *ns);

/** Removes every cookie in the namespace's jar; returns how many. */
FOUNDATION_EXPORT NSUInteger AstryxClearCookiesForNamespace(NSString *ns);

/**
 * Removes a namespace's HTTP state. A project: its cookies, URL cache and web view data. `app`: only the HTTP cache its
 * requests use (AstryxClearAppHTTPCache); the app's cookie jar is `AstryxCookies.clear`'s and its web store
 * `AstryxWebData`'s, never cleared here.
 */
FOUNDATION_EXPORT void AstryxClearNetworkStateForNamespace(NSString *ns);

/**
 * The same, calling `completion` (main queue) once the web view data store is gone too: the cookies and URL cache go
 * at once, the WKWebsiteDataStore asynchronously on the main queue (iOS 17+; earlier the completion follows at once).
 * `message` is nil when the store was removed (or there was none), else why it was not (WebKit's error: a web view of
 * that store is still alive). `clearProjectData` resolves from it, so "delete, then open the same project" never finds
 * the old web data without a word. For `app`: the app's HTTP cache (above); `message` is nil when it holds nothing
 * afterwards, else says so.
 */
FOUNDATION_EXPORT void AstryxClearNetworkStateForNamespaceWithCompletion(NSString *ns, void (^_Nullable completion)(NSString *_Nullable message));

/**
 * The app's HTTP cache policy: Info.plist `AstryxHTTPCache` (a string; the shell generator writes it from the manifest's
 * `httpCache`). `disk` (absent, or anything else; the default): the app runtime's HTTP cache (AstryxAppHTTPCache) keeps
 * responses in memory and on disk under Caches. `memory`: it is memory-only (disk capacity 0) and what an earlier launch
 * left on its disk is emptied at process start — nothing the app runtime's requests fetch is written to disk, as the
 * reference app's ephemeral sessions (docs/architecture/http-cache-policy.md).
 */
typedef NS_ENUM(NSInteger, AstryxHTTPCachePolicy) {
  AstryxHTTPCachePolicyDisk = 0,
  AstryxHTTPCachePolicyMemory = 1,
};

/** `AstryxHTTPCachePolicyFromPlistValue(@"memory")` → memory (any case); anything else (nil included) → disk. Pure (XCTest). */
FOUNDATION_EXPORT AstryxHTTPCachePolicy AstryxHTTPCachePolicyFromPlistValue(id _Nullable value);

/** The policy the app's Info.plist names. Read once. */
FOUNDATION_EXPORT AstryxHTTPCachePolicy AstryxHTTPCachePolicyFromInfoPlist(void);

/**
 * The app runtime's HTTP cache (AstryxAppHTTPCache) under either policy: a response is stored only when its task
 * started in the current cache generation, and AstryxClearAppHTTPCache starts a new one — so a request in flight across a
 * clear completes for the app as usual but leaves nothing in the cache, and a request started after the clear is cached
 * as usual. A task's generation is recorded where the session consults the cache at its start
 * (getCachedResponseForDataTask:). A task with no record — the session skips that lookup for a request that ignores the
 * local cache (NSURLRequestReloadIgnoringLocalCacheData and …LocalAndRemote…; measured) — is stored unless a clear
 * happened within the last minute (kAstryxUnrecordedStraddleWindow): such a request straddling a clear is dropped, and
 * reloads long after one are cached as usual. Download tasks never write the URL cache (measured). A direct
 * storeCachedResponse:forRequest: (no task) is not gated.
 */
@interface AstryxGatedURLCache : NSURLCache
@end

/** The app's HTTP cache generation: 0 until the first AstryxClearAppHTTPCache, one more for each. */
FOUNDATION_EXPORT NSUInteger AstryxAppHTTPCacheGeneration(void);

/** How long after a clear a response from a task with no recorded generation is still dropped: 60 s. */
FOUNDATION_EXPORT const NSTimeInterval kAstryxUnrecordedStraddleWindow;

/**
 * Whether a response may be stored: its task started in `current`; with no record (`startedIn` nil), unless a clear
 * happened (`current` > 0) within kAstryxUnrecordedStraddleWindow of `now` (`lastClear`, `now`: CFAbsoluteTime). Pure (XCTest).
 */
FOUNDATION_EXPORT BOOL AstryxCacheWriteAllowed(NSNumber *_Nullable startedIn, NSUInteger current, CFAbsoluteTime lastClear, CFAbsoluteTime now);

/**
 * Makes the app runtime's HTTP cache for `policy` (an AstryxGatedURLCache), never installing it anywhere:
 * - disk → `capacities`' memory and disk capacities over `directoryURL`;
 * - memory → memory only (disk capacity 0; the memory capacity the larger of `capacities`' and an ephemeral session
 *   configuration's cache — the reference app's sessions are ephemeral).
 * Pure apart from the instance it returns (XCTest calls it with a directory of its own).
 */
FOUNDATION_EXPORT NSURLCache *AstryxMakeAppHTTPCache(AstryxHTTPCachePolicy policy, NSURLCache *capacities, NSURL *_Nullable directoryURL);

/** Where the app runtime's HTTP cache keeps its disk store: `Library/Caches/AstryxHTTP/app`. */
FOUNDATION_EXPORT NSURL *AstryxAppHTTPCacheDirectory(void);

/**
 * The app runtime's HTTP cache: made once (the Info.plist policy, NSURLCache.sharedURLCache's capacities, over
 * AstryxAppHTTPCacheDirectory) and handed to every session the app runtime's requests use — React Native's networking
 * (fetch, XMLHttpRequest and its image loader's downloads, through the session configuration provider React Native
 * offers: RCTSetCustomNSURLSessionConfigurationProvider), the app identity's request handler, AstryxFiles' app
 * downloads, the media cache and the audio artwork loads (AstryxSessionConfigurationForNamespace(@"app"),
 * AstryxSessionForNamespace(@"app")). It is NOT NSURLCache.sharedURLCache: the platform never replaces the app's shared
 * cache, so the app's own sessions keep theirs. AstryxClearAppHTTPCache empties this one.
 *
 * An app that sets its own session configuration provider replaces the platform's: to keep AstryxWebData.clear's
 * guarantee for React Native's requests, it sets `configuration.URLCache = AstryxAppHTTPCache()` in its provider.
 */
FOUNDATION_EXPORT NSURLCache *AstryxAppHTTPCache(void);

/**
 * XCTest only: makes `cache` the app runtime's HTTP cache (nil: the one made from the Info.plist again). Sessions made
 * before the call keep the cache they were made with.
 */
FOUNDATION_EXPORT void AstryxSetAppHTTPCacheForTesting(NSURLCache *_Nullable cache);

/**
 * The session configuration of the app runtime's React Native networking: React Native's own defaults (a default
 * configuration; the app's shared cookie jar, cookies set and accepted; Info.plist `ReactNetworkForceWifiOnly` = YES turns
 * cellular off) with the app runtime's HTTP cache (AstryxAppHTTPCache). The platform hands it to React Native at load.
 */
FOUNDATION_EXPORT NSURLSessionConfiguration *AstryxAppReactNetworkingSessionConfiguration(void);

/**
 * Under the `memory` policy, deletes `directory` (the app runtime's disk store an earlier launch under `disk` left:
 * AstryxAppHTTPCacheDirectory at load) off the main queue, then calls `done` there; under `disk` it does nothing (and
 * calls `done`).
 */
FOUNDATION_EXPORT void AstryxRemoveHTTPCacheResidue(AstryxHTTPCachePolicy policy, NSURL *directory, void (^_Nullable done)(void));

/**
 * Where the one-time release of the earlier shared store is recorded (AstryxReleaseEarlierSharedHTTPCache): an empty file,
 * `Library/Application Support/AstryxHTTP/shared-store-released`, excluded from backup. Not under Caches, which iOS may
 * purge.
 */
FOUNDATION_EXPORT NSURL *AstryxHTTPCacheReleaseMarker(void);

/**
 * The one-time upgrade step, under either policy (called at load, off the main queue): earlier platform versions replaced
 * NSURLCache.sharedURLCache with their gated cache over the system's default store, so whatever is in `shared` on the
 * first launch of this version was written through it (or predates it), and AstryxWebData.clear() no longer reaches it.
 * Unless the file `marker` exists, it empties `shared`, writes `marker` (excluded from backup) and answers YES;
 * afterwards it leaves the app's own shared-cache entries alone and answers NO. When the marker cannot be written, the
 * next launch empties the shared cache again (a cache: harmless) and tries once more.
 */
FOUNDATION_EXPORT BOOL AstryxReleaseEarlierSharedHTTPCache(NSURL *marker, NSURLCache *shared);

/**
 * Empties the HTTP cache the app's requests use, memory and disk: the app runtime's HTTP cache (AstryxAppHTTPCache), which
 * React Native's fetch and XMLHttpRequest handler (RCTHTTPRequestHandler, or AstryxAppRuntimeHTTPRequestHandler with the
 * app identity on), its image loader's downloads and AstryxFiles' app downloads all read and write. It starts a
 * new cache generation first, so nothing a request already in flight receives is stored afterwards (AstryxGatedURLCache).
 * Returns whether
 * it holds nothing afterwards: its entries are gone for every reader at once; then (bounded by `bound` seconds) its memory
 * usage is 0 and its disk usage 0 or no longer shrinking — the on-disk store's database keeps a floor of its own. Any
 * thread but main (it blocks while the cache's store empties).
 */
FOUNDATION_EXPORT BOOL AstryxClearAppHTTPCache(NSTimeInterval bound);

/**
 * Empties React Native's decoded-image memory cache (RCTImageCache, the image loader's `imageCache`): `imageLoader` is the
 * runtime's `ImageLoader` module. NO when there is none, or its cache cannot be cleared (an app's own cache without
 * `clearCache`). Main queue.
 */
FOUNDATION_EXPORT BOOL AstryxClearImageMemoryCache(id _Nullable imageLoader);

/**
 * The app runtime's network caches, emptied within `bound` seconds (AstryxWebData `clear`, version 3): the HTTP cache
 * (AstryxClearAppHTTPCache, off the main queue), the image memory cache (AstryxClearImageMemoryCache, main queue) and
 * the image view's memory and disk caches (AstryxImagePipelineClearAppCaches; its disk store goes off the main queue).
 * `completion` runs once on the main queue with what was emptied; a step still running at the bound reports NO. Never
 * throws.
 */
FOUNDATION_EXPORT void AstryxClearAppCaches(id _Nullable imageLoader, NSTimeInterval bound, void (^completion)(BOOL httpCacheCleared, BOOL imageCacheCleared));

/**
 * A project's client identities or host bindings changed (AstryxClientIdentityStore): its URL sessions are replaced, so
 * the next request opens a new connection with a full TLS handshake and presents the current identity (a pooled
 * connection, or a resumed TLS session, would keep the old certificate or none). In-flight requests finish on the old
 * sessions. Never the app's (`app` is a no-op). Any thread.
 */
FOUNDATION_EXPORT void AstryxProjectNetworkingIdentityChanged(NSString *ns);

/**
 * Whether the runtime `ns` may read the local file `url`: the app's runtime any; a Preview project only its own
 * AstryxFiles cache, a camera capture (`astryx-camera-<uuid>.jpg`) directly in the temporary directory and a file picker
 * result (`AstryxFilePicker/<uuid>/<name>`) — nothing else there and nothing from the app package, as on Android (symlinks resolved first). The one rule the project's file://
 * requests, AstryxBarcode.decodeImage and AstryxAudio share.
 */
FOUNDATION_EXPORT BOOL AstryxNamespaceMayReadFile(NSString *ns, NSURL *_Nullable url);

/** The WKWebsiteDataStore identifier of a project namespace (a UUID derived from it); nil for `app`. */
FOUNDATION_EXPORT NSUUID *_Nullable AstryxWebsiteDataStoreIdentifier(NSString *ns);

/**
 * Web view revision 9 (docs/architecture/web-storage-policy.md §2.6): the WKWebsiteDataStore identifier of the app
 * runtime's PAGE store — where its shared-store web views keep cookies, storage and cache, apart from the default store,
 * whose cookies are the shared NSHTTPCookieStorage (the app's `fetch` jar). A fixed name-based UUID (iOS 17+ only:
 * `AstryxPageDataStoreSupported`; before 17 the pages fall back to the default store with no page storage).
 */
FOUNDATION_EXPORT NSUUID *AstryxPageDataStoreIdentifier(void);

/** Whether this device keeps the app's page store apart from its network cookie jar (iOS 17 and later). */
FOUNDATION_EXPORT BOOL AstryxPageDataStoreSupported(void);

/**
 * React Native's HTTP request handler for one namespace (RCTURLRequestHandler): the project host gives a project's
 * RCTNetworking this instead of RCTHTTPRequestHandler, so the project's requests and redirects use its own jar.
 */
@interface AstryxProjectHTTPRequestHandler : NSObject
- (instancetype)initWithNamespace:(NSString *)ns;
#if ASTRYX_TEST_SEAMS
/** Tests: registers `task` as one this handler sent (its redirect state), with the content marker (`X-Astryx-No-Identity`) set or not, so the real delegate methods can be driven without a session. XCTest build only (ASTRYX_TEST_SEAMS). */
- (void)astryx_registerTaskForTesting:(NSURLSessionTask *)task noIdentity:(BOOL)noIdentity;
#endif
@end

/**
 * React Native's file:// request handler limited to what a project may read: the temporary directory (picked files,
 * photos), the namespace's own AstryxFiles cache and the app's read-only package. Not the app's Application Support,
 * Documents or other projects' caches.
 */
@interface AstryxProjectFileRequestHandler : NSObject
- (instancetype)initWithNamespace:(NSString *)ns;
@end

NS_ASSUME_NONNULL_END
