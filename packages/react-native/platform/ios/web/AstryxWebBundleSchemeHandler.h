// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The bundled-origin scheme handler (web view revision 8;
// docs/architecture/web-bundled-origin.md): one WKURLSchemeHandler per web view, bound to one registered bundle,
// serving its folder at `astryx-bundle://<name>/…` and handing `/_app/…` requests to the app over AstryxWebBundles'
// byte route. See AstryxWebBundleSchemeHandler.mm.
#import <Foundation/Foundation.h>
#import <WebKit/WebKit.h>

NS_ASSUME_NONNULL_BEGIN

/** The scheme of every bundle's origin (`astryx-bundle`); the host is the bundle's name. */
FOUNDATION_EXPORT NSString *const AstryxWebBundleScheme;
/** The path prefix of the byte route (`/_app/`): requests under it go to the app, not to the folder. */
FOUNDATION_EXPORT NSString *const AstryxWebBundleAppRoutePrefix;
/** The header carrying a short error token on an error response (`X-Astryx-Error`). */
FOUNDATION_EXPORT NSString *const AstryxWebBundleErrorHeader;

/** One `Range` header, parsed for a body of `total` bytes. */
typedef struct {
  /** A `Range` header was there. */
  BOOL present;
  /** It parsed as exactly one `bytes=` range (NO: ignore it and send the whole body, as several ranges or another unit). */
  BOOL valid;
  /** Valid and within the body (NO while valid: 416 with `Content-Range: bytes * /total`). */
  BOOL satisfiable;
  unsigned long long start;
  /** Inclusive. */
  unsigned long long end;
  /** `bytes=a-` (no explicit end: `end` is the body's last byte). */
  BOOL openEnd;
  /** `bytes=-n` (the last n bytes: `start` and `end` come from the total). */
  BOOL suffix;
} AstryxWebBundleRange;

#ifdef __cplusplus
extern "C" {
#endif

/** Whether `name` can be a bundle's name: a DNS label (lower-case letters, digits and hyphens, 1–63 characters, no hyphen at either end). */
BOOL AstryxWebBundleIsName(NSString *_Nullable name);

/**
 * The checked, percent-decoded path `url` names under its origin (`/c/chunk.js`; `/` and a trailing slash give that
 * folder's `index.html` — in the folder only, never under the byte route; the query and fragment are not part of it),
 * or nil when the URL is refused: not the bundle scheme, an empty inner segment, `.` or `..`, a segment starting with a
 * dot, a backslash, a NUL or another control character (a percent-encoded slash is a separator). Pure.
 */
NSString *_Nullable AstryxWebBundleCheckedPath(NSURL *_Nullable url);

/**
 * The folder `resource` names inside the app bundle's resources (a relative path: no empty, `.` or `..` segment, no
 * backslash or control character; its real path strictly inside the resources folder's, never the folder itself; a
 * directory), or nil. Only the app's own runtime may serve bundle folders: a namespaced runtime's namespace answers nil.
 */
NSURL *_Nullable AstryxWebBundleResolveResource(NSString *_Nullable resource, NSString *ns, NSBundle *bundle);

/**
 * The file `checkedPath` names inside `root`, or nil: the file's real path (symlinks resolved) must start with the
 * root's real path, and it must be a regular file (never a directory, a symlink out of the root, or a missing file).
 */
NSURL *_Nullable AstryxWebBundleResolveFile(NSURL *root, NSString *checkedPath);

/** The media type served for `path`'s extension from the closed table, or nil for an extension not in it (not served). */
NSString *_Nullable AstryxWebBundleMIMEType(NSString *path);

/** Parses one `Range` header (`bytes=a-b`, `bytes=a-`, `bytes=-n`) for a body of `total` bytes. */
AstryxWebBundleRange AstryxWebBundleParseRange(NSString *_Nullable header, unsigned long long total);

/** The Content Security Policy every served HTML document carries: the page's own origin (`'self'`), `blob:`, `data:` and (frames) `about:` only. */
NSString *AstryxWebBundleContentSecurityPolicy(void);

/**
 * The headers every byte-route (`/_app/`) answer carries beyond the common ones: `Content-Security-Policy: sandbox`, so
 * an app-served document — framed, or navigated to — gets an opaque origin and never runs as the bundle origin (no
 * parent DOM, no channel, no readable byte route).
 */
NSDictionary<NSString *, NSString *> *AstryxWebBundleAppRouteHeaders(void);

/** The rule list's JSON: every load of an http(s), ws(s), ftp or file URL is blocked, whatever the resource type (one rule per scheme: WebKit's parser takes no disjunction). */
NSString *AstryxWebBundleNetworkBlockRules(void);

/**
 * The compiled network-block rule list (identifier `astryx-bundle-no-network`), compiled once per process on WebKit's
 * default rule list store and shared; nil when WebKit could not compile it (the view loads nothing and answers
 * `error`: fail closed). A compile error — the rules themselves refused, `WKErrorContentRuleListStoreCompileFailed` —
 * is deterministic and remembered for the process, so every later view fails closed the same way; any other error
 * (the store's I/O, a WebKit process interruption) is transient: this view fails closed and the next one compiles
 * again. Main thread; the completion runs on it.
 */
void AstryxWebBundleNetworkBlockRuleList(void (^completion)(WKContentRuleList *_Nullable ruleList));

/** Whether a rule-list compile error is about the rules (remembered for the process) rather than transient (the next view retries). */
BOOL AstryxWebBundleRuleListErrorIsPermanent(NSError *_Nullable error);

/**
 * Test seam: the rules compiled instead of `AstryxWebBundleNetworkBlockRules()` (a deliberately bad list proves the
 * closed path), under the identifier `astryx-bundle-no-network-test`; nil restores the shipped rules. Forgets the
 * compiled list and its verdict either way, so the next caller compiles afresh. Main thread, with no compile in flight.
 */
void AstryxWebBundleSetNetworkBlockRulesForTesting(NSString *_Nullable rules);

#ifdef __cplusplus
}
#endif

/**
 * Serves one bundle to one web view: the folder's files under the bundle's origin, 403 for another bundle's host, and
 * the byte route (`/_app/…`) through AstryxWebBundles (the app's answer streams back). Tasks WebKit stopped are never
 * spoken to again. Main thread.
 */
@interface AstryxWebBundleSchemeHandler : NSObject <WKURLSchemeHandler>
- (instancetype)initWithName:(NSString *)name root:(NSURL *)root namespace:(NSString *)ns NS_DESIGNATED_INITIALIZER;
- (instancetype)init NS_UNAVAILABLE;
/** The bundle this handler serves (the host of its origin). */
@property (nonatomic, copy, readonly) NSString *name;
/** The bundle's origin, `astryx-bundle://<name>`. */
@property (nonatomic, copy, readonly) NSString *origin;
/**
 * Told when the view's own main document (a request whose `mainDocumentURL` is its URL) is answered with a status
 * outside 2xx — a `bundlePath` that names no file, a refused path — so the view can report `onError` instead of
 * showing a blank page; subresources are not reported (the page handles its own). Main thread.
 */
@property (nonatomic, copy, nullable) void (^onMainDocumentStatus)(NSURL *url, NSInteger status);
/** How many requests this handler has answered from the folder with 200/206 (evidence for a smoke run; main thread). */
@property (nonatomic, readonly) NSUInteger servedFileCount;
/** How many requests this handler refused or could not find (403/404/405/416), main thread. */
@property (nonatomic, readonly) NSUInteger refusedCount;

// The byte route's delivery (AstryxWebBundles.mm answers a page's `/_app/…` request through the handler that received
// it, so the stopped-task guard is one). Main thread.
/** Whether WebKit has not stopped `task`. */
- (BOOL)isTaskLive:(id<WKURLSchemeTask>)task;
/** The whole answer: the response, the body (when any) and the finish; nothing when the task was stopped. */
- (void)deliverToTask:(id<WKURLSchemeTask>)task response:(NSHTTPURLResponse *)response body:(NSData *_Nullable)body;
/** A file's bytes `start`…`end` (inclusive) after `response`, streamed in pieces off the main thread. */
- (void)deliverToTask:(id<WKURLSchemeTask>)task response:(NSHTTPURLResponse *)response file:(NSURL *)file from:(unsigned long long)start to:(unsigned long long)end;
/** The start of a streamed answer (the response alone). */
- (void)beginStreamToTask:(id<WKURLSchemeTask>)task response:(NSHTTPURLResponse *)response;
/** A piece of a streamed answer. */
- (void)appendToTask:(id<WKURLSchemeTask>)task data:(NSData *)data;
/** The end of a streamed answer. */
- (void)endStreamToTask:(id<WKURLSchemeTask>)task;
/** A streamed answer abandoned (idle past the time bound): the task fails. */
- (void)failStreamToTask:(id<WKURLSchemeTask>)task;
@end

#ifdef __cplusplus
extern "C" {
#endif
/** A response of the handler's shape: `Content-Type`, `Content-Length` (when `length` is given), nosniff, no-store, `Accept-Ranges`, plus `extra`. */
NSHTTPURLResponse *AstryxWebBundleResponse(NSURL *url, NSInteger status, NSString *type, NSNumber *_Nullable length, NSDictionary<NSString *, NSString *> *_Nullable extra);
#ifdef __cplusplus
}
#endif

NS_ASSUME_NONNULL_END
