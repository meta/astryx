// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxWebBundles: the registry of bundled web folders a web view shows from a private
// origin
// (src/specs/web/NativeAstryxWebBundles.ts; docs/architecture/web-bundled-origin.md) and the byte route their pages read
// the app's own data over. See AstryxWebBundles.mm.
#import <Foundation/Foundation.h>
#import <WebKit/WebKit.h>

#import "AstryxWebBundleSchemeHandler.h"

NS_ASSUME_NONNULL_BEGIN

/** A registered bundle: its name, the folder's resolved root, and the namespace of the runtime that registered it. */
@interface AstryxWebBundleRecord : NSObject
@property (nonatomic, copy, readonly) NSString *name;
@property (nonatomic, copy, readonly) NSURL *root;
@property (nonatomic, copy, readonly) NSString *ns;
@end

#ifdef __cplusplus
extern "C" {
#endif

/** The bundle `name` names, if the runtime `ns` registered it; else nil (AstryxWebView applies only its own runtime's). */
AstryxWebBundleRecord *_Nullable AstryxWebBundleLookup(NSString *name, NSString *ns);

/**
 * Registers (or replaces) `name` → `root` for the runtime `ns`; answers whether a bundle of that name was there. A
 * replacement takes effect for views mounted afterwards: a live view keeps the record it resolved (its handler is bound
 * to that root) until its `bundleName` changes or it remounts — the JavaScript contract's `isReplaced` says so.
 */
BOOL AstryxWebBundleRegister(NSString *name, NSURL *root, NSString *ns);

/** Forgets `name` for the runtime `ns` (nothing when it is another runtime's or unknown). */
void AstryxWebBundleRemove(NSString *name, NSString *ns);

/**
 * The byte route. Begins a request for `task` (a `/_app/…` load of `handler`'s bundle): records it under a random id,
 * emits the module's `onRequest` event (or hands it to the test sink) and arms the time bound. Main thread.
 */
NSString *AstryxWebBundleRequestBegin(id<WKURLSchemeTask> task, AstryxWebBundleSchemeHandler *handler, NSString *name, NSString *ns, NSString *path, NSString *query, AstryxWebBundleRange range);

/** WebKit stopped `task`: its request (if any) is dropped and never answered. Main thread. */
void AstryxWebBundleRequestStopped(id<WKURLSchemeTask> task);

/**
 * The app's answer to a request (`respond`'s request object: requestId, status, contentType, one of text / base64 / file
 * / isStream, contentRange*, errorCode), from the runtime `ns`. Answers `{status, reason, message}`: `no-request` for
 * an id the runtime does not own, already answered or stopped; `invalid-config` for a body the handler cannot serve;
 * `not-found` for a `file` that is not in the runtime's cache. Main thread.
 */
NSDictionary<NSString *, id> *AstryxWebBundleRespond(NSDictionary<NSString *, id> *request, NSString *ns);
/** A chunk of a streamed answer (base64). Main thread. */
NSDictionary<NSString *, id> *AstryxWebBundleWrite(NSString *requestId, NSString *base64, NSString *ns);
/** The end of a streamed answer. Main thread. */
NSDictionary<NSString *, id> *AstryxWebBundleEnd(NSString *requestId, NSString *ns);

/** Test-only: where request events go instead of the module's emitter (nil: the emitter). */
void AstryxWebBundleSetRequestSinkForTesting(void (^_Nullable sink)(NSDictionary<NSString *, id> *event));
/** Test-only: the time bound of an unanswered request in seconds (0: the default, 30). */
void AstryxWebBundleSetRequestTimeoutForTesting(NSTimeInterval seconds);

#ifdef __cplusplus
}
#endif

NS_ASSUME_NONNULL_END
