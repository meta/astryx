// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The runtime's shared web data and how long it lives
// (src/specs/web/NativeAstryxWebData.ts; docs/architecture/web-storage-policy.md): the `AstryxWebData` TurboModule, the
// per-namespace count of shared-store web views AstryxWebView keeps up to date, the per-namespace policy, the pending
// mark and the start sweep.
#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

@interface AstryxWebData : NSObject
@end

/**
 * The lifetime rule, pure (XCTest: AstryxWebDataTests.mm): per namespace, how many shared-store web views are up and
 * whether the policy is on. The first view up under the policy writes the pending mark; the last one to go schedules a
 * clear, which runs only if no view came up in the meantime (a view replaced in the same frame, as a `key` change does,
 * clears nothing); a clear that finishes with no view up removes the mark. The three effects are blocks, so the rule is
 * tested without WebKit or the file system; the module installs the real ones.
 */
@interface AstryxWebDataLifetime : NSObject
/** Runs `block` later (the real one: the next main-queue turn). */
@property (nonatomic, copy) void (^schedule)(dispatch_block_t block);
/** Clears the namespace's shared store; calls `done` with nil or a message (the real one: WKWebsiteDataStore). */
@property (nonatomic, copy) void (^clear)(NSString *ns, void (^done)(NSString *_Nullable error));
/** Writes (`YES`) or removes (`NO`) the namespace's pending mark. */
@property (nonatomic, copy) void (^mark)(NSString *ns, BOOL pending);
- (void)setPolicy:(BOOL)clearsWhenLastViewCloses forNamespace:(NSString *)ns;
- (BOOL)policyForNamespace:(NSString *)ns;
- (void)viewOpenedInNamespace:(NSString *)ns;
- (void)viewClosedInNamespace:(NSString *)ns;
- (NSUInteger)liveViewsInNamespace:(NSString *)ns;
/** `clear()` now (the caller's word: sign-out), whatever the count; the mark goes when no view is up afterwards. */
- (void)clearNamespace:(NSString *)ns completion:(void (^)(NSString *_Nullable error))completion;
/** The start sweep: every `pending` namespace with no view up is cleared and its mark removed (the others keep theirs). */
- (void)sweepPending:(NSArray<NSString *> *)pending;
@end

#ifdef __cplusplus
extern "C" {
#endif

/** The process's lifetime rule with the real effects installed (one per process; every call carries its namespace). */
AstryxWebDataLifetime *AstryxWebDataSharedLifetime(void);

/** AstryxWebView: a shared-store (non-ephemeral) web view of runtime `ns` came up / went. Main thread. */
void AstryxWebDataViewOpened(NSString *ns);
void AstryxWebDataViewClosed(NSString *ns);

/** The namespaces whose pending mark says a process ended with a shared-store view open under the policy. */
NSArray<NSString *> *AstryxWebDataPendingNamespaces(void);

/**
 * Web view revision 9 (docs/architecture/web-storage-policy.md §2.6): whether the app runtime's shared-store views run in
 * the fallback — the default store, because this iOS (before 17) has no data store by identifier — given the view's
 * runtime namespace (nil: the app's) and whether it is ephemeral. Pure.
 */
BOOL AstryxWebPageStoreFallback(NSString *_Nullable ns, BOOL ephemeral);

/** Logs the fallback once per process (the pages have no page storage; the clear spares the default store's cookies). */
void AstryxWebPageStoreLogFallbackOnce(void);

#ifdef __cplusplus
}
#endif

NS_ASSUME_NONNULL_END
