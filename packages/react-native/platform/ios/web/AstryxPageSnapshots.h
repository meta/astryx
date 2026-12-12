// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The inert page snapshot (src/specs/web/NativeAstryxPageSnapshots.ts;
// docs/architecture/inert-page-snapshot.md): the `AstryxPageSnapshots` TurboModule and the pure pieces its tests reach
// without a page — the origin, the CSP header, the content rule list, the navigation and challenge rules, the web view
// configuration, the one-document scheme handler, the picture's size, its blankness and its cache name, and the FIFO queue.
// The Android twin is android/…/web/AstryxPageSnapshotsModule.kt. See AstryxPageSnapshots.mm.
#import <CoreGraphics/CoreGraphics.h>
#import <Foundation/Foundation.h>
#import <WebKit/WebKit.h>

NS_ASSUME_NONNULL_BEGIN

/** The snapshot page's scheme (`astryx-snapshot`): its own, never the bundle scheme, so no bundle host can serve or reach it. */
FOUNDATION_EXPORT NSString *const AstryxPageSnapshotScheme;
/** The one URL the scheme handler serves, once: `astryx-snapshot://page/`. */
FOUNDATION_EXPORT NSString *const AstryxPageSnapshotPageURLString;
/**
 * The response header on every answer of the handler: `sandbox; default-src 'none'; img-src data:; style-src
 * 'unsafe-inline'; base-uri 'none'; form-action 'none'`.
 */
FOUNDATION_EXPORT NSString *const AstryxPageSnapshotContentSecurityPolicy;
/** What a `<link` start tag becomes in the served document (`<x-astryx-inert-link`: an unknown element, no rel). */
FOUNDATION_EXPORT NSString *const AstryxPageSnapshotInertLinkTag;
/** The content rule list's identifier in the module's own rule store (a fixed list: it holds no page data). */
FOUNDATION_EXPORT NSString *const AstryxPageSnapshotRuleListIdentifier;
/** The prefix of every snapshot's AstryxFiles cache name. */
FOUNDATION_EXPORT NSString *const AstryxPageSnapshotNamePrefix;
/** The longest side a picture may have, in pixels: the GPU texture limit WebKit draws into on iOS (Metal: 16384 per side). */
FOUNDATION_EXPORT const NSInteger AstryxPageSnapshotMaxPixelSide;

/** One FIFO queue of jobs, one running at a time. Main thread only. */
@interface AstryxPageSnapshotQueue : NSObject
/** Adds a job; `start` runs when it reaches the front (at once when nothing runs). NO: the id is already queued or running. */
- (BOOL)enqueue:(NSString *)requestId start:(dispatch_block_t)start;
/** A queued job leaves the queue (`start` never runs) and answers YES; a running one answers YES too (the caller stops it); unknown: NO. */
- (BOOL)cancel:(NSString *)requestId wasRunning:(BOOL *_Nullable)wasRunning;
/** The running job ended: the next one starts. */
- (void)finish:(NSString *)requestId;
@property (nonatomic, readonly, nullable) NSString *running;
@property (nonatomic, readonly) NSUInteger waiting;
@end

/**
 * One job's scheme handler: serves `html` at the page URL once, with the CSP header, `Cache-Control: no-store` and
 * `X-Content-Type-Options: nosniff`; every other request — another URL, the page a second time — is an empty 403 with
 * the same CSP header (never the network: the scheme is the handler's alone).
 */
@interface AstryxPageSnapshotSchemeHandler : NSObject <WKURLSchemeHandler>
- (instancetype)initWithHTML:(NSString *)html NS_DESIGNATED_INITIALIZER;
- (instancetype)init NS_UNAVAILABLE;
/** How many requests it answered, and how many of them it refused (tests and the proofs read these). */
@property (nonatomic, readonly) NSUInteger answered;
@property (nonatomic, readonly) NSUInteger refused;
@end

#ifdef __cplusplus
extern "C" {
#endif

/** The page URL. */
NSURL *AstryxPageSnapshotPageURL(void);

/**
 * The document as it is served: every `<link` start tag (any case, as the HTML tokenizer reads one) renamed to an unknown
 * element, so no resource hint (preconnect, dns-prefetch, prefetch, preload, prerender) or stylesheet link acts — a
 * preconnect opens a socket without a request, which no handler or rule list sees. Everything else is unchanged.
 */
NSString *AstryxPageSnapshotInertDocument(NSString *html);

/**
 * The content rule list (JSON): every URL of every resource type blocked — documents of child frames included — except
 * `data:image/…` images, and the page document itself (`astryx-snapshot://page/`, the top frame).
 */
NSString *AstryxPageSnapshotRuleListJSON(void);

/**
 * The web view configuration of one job: `nonPersistentDataStore`, content JavaScript off, no automatic windows, fraud
 * warnings off, no data detectors, no inline or AirPlay or picture-in-picture media, `rules` and `handler` installed for
 * the snapshot scheme. Nothing in it comes from the caller.
 */
WKWebViewConfiguration *AstryxPageSnapshotConfiguration(WKContentRuleList *_Nullable rules, id<WKURLSchemeHandler> handler);

/** Only the job's first navigation runs: the main frame, to the page URL. Every later one (a meta refresh, a link, any subframe) is cancelled. */
BOOL AstryxPageSnapshotAllowsNavigation(BOOL isFirstNavigation, BOOL isMainFrame, NSURL *_Nullable url);

/** Every authentication challenge (client certificate, HTTP auth, server trust) is cancelled: the client identity is never reached. */
NSURLSessionAuthChallengeDisposition AstryxPageSnapshotChallengeDisposition(NSURLAuthenticationChallenge *_Nullable challenge);

/** `#rrggbb` into its three channels; NO for anything else. */
BOOL AstryxPageSnapshotParseColour(NSString *_Nullable hex, uint8_t rgb[_Nonnull 3]);

/**
 * The picture's pixel size: the layout size × `scale`, or scaled so its longest side is `maxPixels` when that is above 0;
 * each side rounded, at least 1.
 */
CGSize AstryxPageSnapshotPixelSize(double width, double height, double scale, double maxPixels);

/** nil, or why `pixels` cannot be drawn (a side above AstryxPageSnapshotMaxPixelSide, naming that limit). */
NSString *_Nullable AstryxPageSnapshotSizeRefusal(CGSize pixels);

/** Whether every pixel of an RGBA8 buffer (`width`×`height`, `bytesPerRow`) is `rgb` (each channel within 2: colour matching). */
BOOL AstryxPageSnapshotIsBlank(const uint8_t *pixels, size_t width, size_t height, size_t bytesPerRow, const uint8_t rgb[_Nonnull 3]);

/** `page-snapshot-<SHA-256 hex of the inputs>.png`: the same inputs, the same name. */
NSString *AstryxPageSnapshotName(NSString *html, double width, double height, NSString *background, double maxPixels);

/**
 * Queues one snapshot (main thread): the module's own path, also what the hosted tests and proofs drive without a
 * runtime. `generation` is the namespace's AstryxFiles clear generation when the call arrived (a clear after it — while
 * the job waits or runs — answers `cancelled` and leaves no file). `completion` runs once on the main queue with the
 * module's result dictionary. NO: `requestId` is empty or already queued or running (nothing is queued).
 */
BOOL AstryxPageSnapshotEnqueue(NSString *requestId, NSString *ns, uint64_t generation, NSString *html, double width, double height, double timeoutMs, NSString *background, double maxPixels, void (^completion)(NSDictionary *result));

/** Cancels a queued or running snapshot (main thread); it resolves `cancelled` and leaves no file. NO: none has that id. */
BOOL AstryxPageSnapshotCancel(NSString *requestId);

/** Deletes the namespace's leftover hidden temporary pictures (a process that ended mid-job); call when no job runs. */
void AstryxPageSnapshotSweepResidue(NSString *ns);

/** How many jobs this process took their picture again with the view offscreen in a window (a blank or failed picture in no window). */
NSUInteger AstryxPageSnapshotWindowedRetries(void);

#ifdef __cplusplus
}
#endif

@interface AstryxPageSnapshots : NSObject
@end

NS_ASSUME_NONNULL_END
