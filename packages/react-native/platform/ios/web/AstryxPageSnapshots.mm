// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxPageSnapshots: a picture of an HTML document drawn inert by an offscreen WKWebView
// (src/specs/web/NativeAstryxPageSnapshots.ts; docs/architecture/inert-page-snapshot.md). The Android twin is
// android/…/web/AstryxPageSnapshotsModule.kt; the reference is a native reference app's PageSnapshots.
//
// The contract, fixed here (nothing in it comes from JavaScript but the document, the geometry, the load window and the
// canvas colour):
// - One web view per job, with a configuration of its own (AstryxPageSnapshotConfiguration): a non-persistent data
//   store, content JavaScript off, no automatic windows, fraud warnings off (their lookups would leave the device beside
//   the handler), no data detectors, no inline, AirPlay or picture-in-picture media; never in a window, never inspectable.
// - The document is served once by the job's own scheme handler at `astryx-snapshot://page/` with the CSP response header
//   (AstryxPageSnapshotContentSecurityPolicy, `sandbox` first); every other request of the scheme is an empty 403 with the
//   same header, and every other URL is blocked by the content rule list (all resource types, child-frame documents
//   included) except `data:image/…` images. Only the first navigation runs (the main frame, to the page URL); later ones
//   — a meta refresh, a link, any subframe — are cancelled, as are new windows, context menus and link previews.
// - Every authentication challenge is cancelled (no client certificate, no HTTP auth, no trust decision): the client
//   identity is never reached; there is no bridge, user script, message handler, cookie or user agent override.
// - One at a time, process-wide (AstryxPageSnapshotQueue, FIFO); `cancel` stops a queued or running job.
// - The picture is taken when the document finished loading or at `timeoutMs`, whichever comes first (Swift's
//   behaviour), drawn into an sRGB bitmap of the picture's size over the canvas colour, checked for blankness, encoded as
//   PNG and written through a hidden temporary file in the app's AstryxFiles cache, committed under its deterministic name
//   only if no AstryxFiles clear of the namespace ran meanwhile (AstryxFilesCache.h); a clear during the job answers
//   `cancelled`. `timeout` only when the picture itself does not come within a further `timeoutMs`.
// - The app's runtime only: a Preview project's runtime answers `not-allowed`.
#import "AstryxPageSnapshots.h"
#import <AstryxPlatform/AstryxFilesCache.h>
#import <AstryxPlatform/AstryxLogRedaction.h>
#import <AstryxPlatform/AstryxSceneWindows.h>
#import <AstryxPlatform/AstryxStorageNamespace.h>

#import <AstryxPlatformSpec/AstryxPlatformSpec.h>
#import <CommonCrypto/CommonDigest.h>
#import <React/RCTBridgeModule.h>
#import <React/RCTInvalidating.h>
#import <UIKit/UIKit.h>
#import <ctype.h>
#import <os/log.h>

static const double kModuleVersion = 1;

NSString *const AstryxPageSnapshotScheme = @"astryx-snapshot";
NSString *const AstryxPageSnapshotPageURLString = @"astryx-snapshot://page/";
NSString *const AstryxPageSnapshotContentSecurityPolicy = @"sandbox; default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'";
NSString *const AstryxPageSnapshotInertLinkTag = @"<x-astryx-inert-link";
NSString *const AstryxPageSnapshotRuleListIdentifier = @"astryx.page-snapshot.v1";
NSString *const AstryxPageSnapshotNamePrefix = @"page-snapshot-";
const NSInteger AstryxPageSnapshotMaxPixelSide = 16384;

static os_log_t AstryxPageSnapshotsLog(void)
{
  static os_log_t log;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    log = os_log_create("org.astryx.platform", "web");
  });
  return log;
}

#pragma mark - Pure pieces

NSURL *AstryxPageSnapshotPageURL(void)
{
  return [NSURL URLWithString:AstryxPageSnapshotPageURLString];
}

NSString *AstryxPageSnapshotInertDocument(NSString *html)
{
  // A start tag named `link` in any case, as the HTML tokenizer reads one: `<`, the four letters, then a tab, LF, FF, CR
  // (normalised to LF), space, `/` or `>`. Renamed, the element is an unknown one: no rel, so no preconnect, dns-prefetch,
  // prefetch, preload, prerender or stylesheet (a preconnect opens a socket without a request, which no handler sees).
  static NSRegularExpression *link;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    link = [NSRegularExpression regularExpressionWithPattern:@"<[lL][iI][nN][kK](?=[\\t\\n\\f\\r />])" options:0 error:nil];
  });
  return [link stringByReplacingMatchesInString:html options:0 range:NSMakeRange(0, html.length) withTemplate:AstryxPageSnapshotInertLinkTag];
}

NSString *AstryxPageSnapshotRuleListJSON(void)
{
  // 1: everything, every resource type (a trigger without `resource-type` applies to all of them, documents included).
  // 2: images whose URL is a data: image are let through (the content's own pictures; an SVG drawn as an image runs no
  //    script and loads nothing of its own). 3: the page document itself, which the handler serves once.
  return @"["
          "{\"trigger\":{\"url-filter\":\".*\"},\"action\":{\"type\":\"block\"}},"
          "{\"trigger\":{\"url-filter\":\"^data:image/\",\"resource-type\":[\"image\"]},\"action\":{\"type\":\"ignore-previous-rules\"}},"
          "{\"trigger\":{\"url-filter\":\"^astryx-snapshot://page/$\",\"resource-type\":[\"document\"]},\"action\":{\"type\":\"ignore-previous-rules\"}}"
          "]";
}

WKWebViewConfiguration *AstryxPageSnapshotConfiguration(WKContentRuleList *_Nullable rules, id<WKURLSchemeHandler> handler)
{
  WKWebViewConfiguration *configuration = [WKWebViewConfiguration new];
  configuration.websiteDataStore = [WKWebsiteDataStore nonPersistentDataStore];
  configuration.defaultWebpagePreferences.allowsContentJavaScript = NO;
  configuration.preferences.javaScriptCanOpenWindowsAutomatically = NO;
  configuration.preferences.fraudulentWebsiteWarningEnabled = NO;
  configuration.dataDetectorTypes = WKDataDetectorTypeNone;
  configuration.allowsInlineMediaPlayback = NO;
  configuration.allowsAirPlayForMediaPlayback = NO;
  configuration.allowsPictureInPictureMediaPlayback = NO;
  configuration.mediaTypesRequiringUserActionForPlayback = WKAudiovisualMediaTypeAll;
  configuration.suppressesIncrementalRendering = NO; // a page cut off by the load window is pictured as it stands
  if (rules != nil) [configuration.userContentController addContentRuleList:rules];
  [configuration setURLSchemeHandler:handler forURLScheme:AstryxPageSnapshotScheme];
  return configuration;
}

BOOL AstryxPageSnapshotAllowsNavigation(BOOL isFirstNavigation, BOOL isMainFrame, NSURL *_Nullable url)
{
  return isFirstNavigation && isMainFrame && [url.absoluteString isEqualToString:AstryxPageSnapshotPageURLString];
}

NSURLSessionAuthChallengeDisposition AstryxPageSnapshotChallengeDisposition(NSURLAuthenticationChallenge *_Nullable challenge)
{
  return NSURLSessionAuthChallengeCancelAuthenticationChallenge;
}

BOOL AstryxPageSnapshotParseColour(NSString *_Nullable hex, uint8_t rgb[3])
{
  if (hex.length != 7 || [hex characterAtIndex:0] != '#') return NO;
  for (NSUInteger index = 1; index < 7; index++) {
    unichar c = [hex characterAtIndex:index];
    if (c > 127 || !isxdigit(c)) return NO;
  }
  unsigned int value = 0;
  if (![[NSScanner scannerWithString:[hex substringFromIndex:1]] scanHexInt:&value]) return NO;
  rgb[0] = (value >> 16) & 0xff;
  rgb[1] = (value >> 8) & 0xff;
  rgb[2] = value & 0xff;
  return YES;
}

CGSize AstryxPageSnapshotPixelSize(double width, double height, double scale, double maxPixels)
{
  double factor = maxPixels > 0 ? maxPixels / MAX(width, height) : scale;
  return CGSizeMake(MAX(1.0, round(width * factor)), MAX(1.0, round(height * factor)));
}

NSString *_Nullable AstryxPageSnapshotSizeRefusal(CGSize pixels)
{
  if (pixels.width <= AstryxPageSnapshotMaxPixelSide && pixels.height <= AstryxPageSnapshotMaxPixelSide) return nil;
  return [NSString stringWithFormat:@"The picture would be %.0f×%.0f pixels; iOS draws web content into GPU textures of at most %ld pixels per side (Metal's limit): pass maxPixels.", pixels.width, pixels.height, (long)AstryxPageSnapshotMaxPixelSide];
}

BOOL AstryxPageSnapshotIsBlank(const uint8_t *pixels, size_t width, size_t height, size_t bytesPerRow, const uint8_t rgb[3])
{
  for (size_t y = 0; y < height; y++) {
    const uint8_t *row = pixels + y * bytesPerRow;
    for (size_t x = 0; x < width; x++) {
      const uint8_t *pixel = row + x * 4;
      for (int channel = 0; channel < 3; channel++) {
        if (abs((int)pixel[channel] - (int)rgb[channel]) > 2) return NO;
      }
    }
  }
  return YES;
}

NSString *AstryxPageSnapshotName(NSString *html, double width, double height, NSString *background, double maxPixels)
{
  CC_SHA256_CTX context;
  CC_SHA256_Init(&context);
  NSData *document = [html dataUsingEncoding:NSUTF8StringEncoding allowLossyConversion:YES] ?: [NSData data];
  // The document's length first, so no document can end in another input's text.
  NSString *head = [NSString stringWithFormat:@"%lu\n", (unsigned long)document.length];
  NSData *headData = [head dataUsingEncoding:NSUTF8StringEncoding];
  CC_SHA256_Update(&context, headData.bytes, (CC_LONG)headData.length);
  CC_SHA256_Update(&context, document.bytes, (CC_LONG)document.length);
  NSString *rest = [NSString stringWithFormat:@"\n%.17g\n%.17g\n%@\n%.17g", width, height, background.lowercaseString, maxPixels];
  NSData *restData = [rest dataUsingEncoding:NSUTF8StringEncoding];
  CC_SHA256_Update(&context, restData.bytes, (CC_LONG)restData.length);
  unsigned char digest[CC_SHA256_DIGEST_LENGTH];
  CC_SHA256_Final(digest, &context);
  NSMutableString *name = [NSMutableString stringWithString:AstryxPageSnapshotNamePrefix];
  for (int index = 0; index < CC_SHA256_DIGEST_LENGTH; index++) [name appendFormat:@"%02x", digest[index]];
  [name appendString:@".png"];
  return name;
}

#pragma mark - The queue

@implementation AstryxPageSnapshotQueue {
  NSMutableArray<NSString *> *_ids;
  NSMutableDictionary<NSString *, dispatch_block_t> *_starts;
}

- (instancetype)init
{
  if (self = [super init]) {
    _ids = [NSMutableArray new];
    _starts = [NSMutableDictionary new];
  }
  return self;
}

- (BOOL)enqueue:(NSString *)requestId start:(dispatch_block_t)start
{
  if ([requestId isEqualToString:_running ?: @""] || _starts[requestId] != nil) return NO;
  [_ids addObject:requestId];
  _starts[requestId] = [start copy];
  [self startNext];
  return YES;
}

- (BOOL)cancel:(NSString *)requestId wasRunning:(BOOL *)wasRunning
{
  if (wasRunning != NULL) *wasRunning = NO;
  if ([requestId isEqualToString:_running ?: @""]) {
    if (wasRunning != NULL) *wasRunning = YES;
    return YES;
  }
  if (_starts[requestId] == nil) return NO;
  [_ids removeObject:requestId];
  [_starts removeObjectForKey:requestId];
  return YES;
}

- (void)finish:(NSString *)requestId
{
  if (![requestId isEqualToString:_running ?: @""]) return;
  _running = nil;
  [self startNext];
}

- (NSUInteger)waiting
{
  return _ids.count;
}

- (void)startNext
{
  if (_running != nil || _ids.count == 0) return;
  NSString *next = _ids.firstObject;
  [_ids removeObjectAtIndex:0];
  dispatch_block_t start = _starts[next];
  [_starts removeObjectForKey:next];
  _running = next;
  start();
}

@end

/** The process's one queue (one snapshot at a time across runtimes). Main thread. */
static AstryxPageSnapshotQueue *AstryxPageSnapshotSharedQueue(void)
{
  static AstryxPageSnapshotQueue *queue;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    queue = [AstryxPageSnapshotQueue new];
  });
  return queue;
}

#pragma mark - The scheme handler

@implementation AstryxPageSnapshotSchemeHandler {
  NSData *_document;
  BOOL _served;
}

- (instancetype)initWithHTML:(NSString *)html
{
  if (self = [super init]) {
    _document = [AstryxPageSnapshotInertDocument(html) dataUsingEncoding:NSUTF8StringEncoding] ?: [NSData data];
  }
  return self;
}

- (void)webView:(WKWebView *)webView startURLSchemeTask:(id<WKURLSchemeTask>)task
{
  _answered += 1;
  NSURLRequest *request = task.request;
  BOOL page = !_served && [request.URL.absoluteString isEqualToString:AstryxPageSnapshotPageURLString] && [(request.HTTPMethod ?: @"GET") isEqualToString:@"GET"];
  NSMutableDictionary<NSString *, NSString *> *headers = [@{
    @"Content-Security-Policy" : AstryxPageSnapshotContentSecurityPolicy,
    @"X-Content-Type-Options" : @"nosniff",
    @"Cache-Control" : @"no-store",
    @"X-DNS-Prefetch-Control" : @"off",
  } mutableCopy];
  NSData *body = nil;
  NSInteger status = 403;
  if (page) {
    _served = YES;
    status = 200;
    body = _document;
    headers[@"Content-Type"] = @"text/html; charset=utf-8";
  } else {
    _refused += 1;
    headers[@"X-Astryx-Error"] = @"page-snapshot";
  }
  headers[@"Content-Length"] = [NSString stringWithFormat:@"%lu", (unsigned long)body.length];
  NSURL *url = request.URL ?: AstryxPageSnapshotPageURL();
  NSHTTPURLResponse *response = [[NSHTTPURLResponse alloc] initWithURL:url statusCode:status HTTPVersion:@"HTTP/1.1" headerFields:headers];
  @try {
    [task didReceiveResponse:response];
    if (body.length > 0) [task didReceiveData:body];
    [task didFinish];
  } @catch (NSException *exception) {
    // The task was stopped (the job ended) while it was answered: nothing to do.
  }
}

- (void)webView:(WKWebView *)webView stopURLSchemeTask:(id<WKURLSchemeTask>)task
{
  // Every answer is synchronous: nothing is in flight to stop.
}

@end

#pragma mark - The rule list

/** The compiled rule list, compiled once per process into the module's own store; nil while compiling or after a failure (no job runs without it). Main thread. */
static WKContentRuleList *gRules;
static NSMutableArray<void (^)(WKContentRuleList *_Nullable, NSString *_Nullable)> *gRuleWaiters;

static void AstryxPageSnapshotRules(void (^done)(WKContentRuleList *_Nullable rules, NSString *_Nullable error))
{
  if (gRules != nil) {
    done(gRules, nil);
    return;
  }
  if (gRuleWaiters != nil) {
    [gRuleWaiters addObject:[done copy]];
    return;
  }
  gRuleWaiters = [NSMutableArray arrayWithObject:[done copy]];
  void (^settle)(WKContentRuleList *, NSError *) = ^(WKContentRuleList *rules, NSError *error) {
    dispatch_async(dispatch_get_main_queue(), ^{
      gRules = rules;
      NSArray *waiters = gRuleWaiters;
      gRuleWaiters = nil;
      NSString *message = rules != nil ? nil : AstryxResultText(error.localizedDescription ?: @"The page snapshot's content rule list did not compile");
      for (void (^waiter)(WKContentRuleList *, NSString *) in waiters) waiter(rules, message);
    });
  };
  NSURL *caches = [NSFileManager.defaultManager URLsForDirectory:NSCachesDirectory inDomains:NSUserDomainMask].firstObject;
  NSURL *folder = [caches URLByAppendingPathComponent:@"AstryxPageSnapshots" isDirectory:YES];
  [NSFileManager.defaultManager createDirectoryAtURL:folder withIntermediateDirectories:YES attributes:nil error:nil];
  WKContentRuleListStore *store = [WKContentRuleListStore storeWithURL:folder] ?: WKContentRuleListStore.defaultStore;
  [store compileContentRuleListForIdentifier:AstryxPageSnapshotRuleListIdentifier encodedContentRuleList:AstryxPageSnapshotRuleListJSON() completionHandler:settle];
}

#pragma mark - One job

/** How many jobs took their picture again in a window (main thread; the hosted proofs read it). */
static NSUInteger gWindowedRetries;

NSUInteger AstryxPageSnapshotWindowedRetries(void)
{
  return gWindowedRetries;
}

/** The app's own window: normal level, never a Preview project's window (nor the chrome above it). */
static BOOL AstryxPageSnapshotIsAppWindow(UIWindow *window)
{
  // Read only (no window is made or raised here; the Preview boundary test greps for level assignments).
  return UIWindowLevelNormal == window.windowLevel && ![window isKindOfClass:AstryxProjectWindow.class];
}

/**
 * The app's own window in its foreground-active window scene (the key one when it is the app's, else the first app
 * window): never a Preview project's window, which can be key while a project shows; nil when none is in the foreground.
 */
static UIWindow *_Nullable AstryxPageSnapshotHostWindow(void)
{
  for (UIScene *scene in UIApplication.sharedApplication.connectedScenes) {
    if (scene.activationState != UISceneActivationStateForegroundActive || ![scene isKindOfClass:UIWindowScene.class]) continue;
    UIWindowScene *windowScene = (UIWindowScene *)scene;
    UIWindow *first = nil;
    for (UIWindow *window in windowScene.windows) {
      if (!AstryxPageSnapshotIsAppWindow(window)) continue;
      if (window.isKeyWindow) return window;
      if (first == nil) first = window;
    }
    if (first != nil) return first;
  }
  return nil;
}

static NSDictionary *AstryxPageSnapshotFailure(NSString *status, NSString *reason, NSString *message)
{
  return @{@"status" : status, @"file" : @"", @"name" : @"", @"width" : @0, @"height" : @0, @"isBlank" : @NO, @"reason" : reason ?: @"", @"message" : message ?: @""};
}

@interface AstryxPageSnapshotJob : NSObject <WKNavigationDelegate, WKUIDelegate>
@property (nonatomic, copy) NSString *requestId;
@property (nonatomic, copy) NSString *html;
@property (nonatomic, copy) NSString *background;
@property (nonatomic, copy) NSString *ns;
@property (nonatomic) double width;
@property (nonatomic) double height;
@property (nonatomic) double timeoutMs;
@property (nonatomic) double maxPixels;
/** The namespace's AstryxFiles clear generation when the call arrived (a clear after it drops the picture). */
@property (nonatomic) uint64_t generation;
/** Called once, on the main queue, with the module's result. */
@property (nonatomic, copy) void (^completion)(NSDictionary *result);
- (void)start;
- (void)cancel;
@end

@implementation AstryxPageSnapshotJob {
  WKWebView *_webView;
  AstryxPageSnapshotSchemeHandler *_handler;
  uint8_t _rgb[3];
  CGSize _pixels;
  BOOL _navigated;
  BOOL _picturing;
  BOOL _done;
  /** Which picture attempt the picture window's timer belongs to (a retry re-arms it). */
  NSUInteger _attempt;
  /** The retry in a window ran (the view offscreen in the app's key window). */
  BOOL _inWindow;
}

- (void)start
{
  if (!AstryxPageSnapshotParseColour(self.background, _rgb)) {
    [self finish:AstryxPageSnapshotFailure(@"error", @"invalid-option", @"background is a #rrggbb colour")];
    return;
  }
  if (!(self.width > 0 && self.height > 0 && isfinite(self.width) && isfinite(self.height) && self.timeoutMs > 0 && isfinite(self.timeoutMs) && self.maxPixels >= 0)) {
    [self finish:AstryxPageSnapshotFailure(@"error", @"invalid-option", @"width, height and timeoutMs are finite and above 0")];
    return;
  }
  if ([self.html dataUsingEncoding:NSUTF8StringEncoding] == nil) {
    [self finish:AstryxPageSnapshotFailure(@"error", @"unsupported-content", @"The document is not valid Unicode text (an unpaired surrogate)")];
    return;
  }
  // Offscreen the view has no screen to take a scale from: 3 is the phones' (Swift's PageSnapshots does the same).
  CGFloat scale = UITraitCollection.currentTraitCollection.displayScale > 0 ? UITraitCollection.currentTraitCollection.displayScale : 3;
  _pixels = AstryxPageSnapshotPixelSize(self.width, self.height, scale, self.maxPixels);
  NSString *refusal = AstryxPageSnapshotSizeRefusal(_pixels);
  if (refusal != nil) {
    [self finish:AstryxPageSnapshotFailure(@"error", @"invalid-option", refusal)];
    return;
  }
  // A clear since the call arrived (a sign-out while the job waited in the queue): nothing is drawn.
  if (AstryxFilesCacheGeneration(self.ns) != self.generation) {
    [self finish:AstryxPageSnapshotFailure(@"cancelled", @"", @"The cache was cleared before the picture was made")];
    return;
  }
  __weak AstryxPageSnapshotJob *weakSelf = self;
  AstryxPageSnapshotRules(^(WKContentRuleList *rules, NSString *error) {
    AstryxPageSnapshotJob *job = weakSelf;
    if (job == nil || job->_done) return;
    // Fail closed: without the rule list nothing loads.
    if (rules == nil) {
      [job finish:AstryxPageSnapshotFailure(@"error", @"unavailable", error)];
      return;
    }
    [job loadWithRules:rules];
  });
}

- (void)loadWithRules:(WKContentRuleList *)rules
{
  _handler = [[AstryxPageSnapshotSchemeHandler alloc] initWithHTML:self.html];
  WKWebViewConfiguration *configuration = AstryxPageSnapshotConfiguration(rules, _handler);
  UIColor *canvas = [UIColor colorWithRed:_rgb[0] / 255.0 green:_rgb[1] / 255.0 blue:_rgb[2] / 255.0 alpha:1];
  _webView = [[WKWebView alloc] initWithFrame:CGRectMake(0, 0, self.width, self.height) configuration:configuration];
  _webView.navigationDelegate = self;
  _webView.UIDelegate = self;
  _webView.allowsLinkPreview = NO;
  _webView.allowsBackForwardNavigationGestures = NO;
  // The web's own canvas as a browser in light draws it (Swift's PageSnapshots): never the app's dark mode.
  _webView.overrideUserInterfaceStyle = UIUserInterfaceStyleLight;
  _webView.opaque = YES;
  _webView.backgroundColor = canvas;
  _webView.underPageBackgroundColor = canvas;
  _webView.scrollView.backgroundColor = canvas;
  _webView.scrollView.scrollEnabled = NO;
  _webView.scrollView.contentInsetAdjustmentBehavior = UIScrollViewContentInsetAdjustmentNever;
  if (@available(iOS 16.4, *)) _webView.inspectable = NO;
  [_webView loadRequest:[NSURLRequest requestWithURL:AstryxPageSnapshotPageURL()]];
  __weak AstryxPageSnapshotJob *weakSelf = self;
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(self.timeoutMs * NSEC_PER_MSEC)), dispatch_get_main_queue(), ^{
    [weakSelf picture];
  });
}

/** Takes the picture once: at the load's end or at the load window's, whichever comes first. */
- (void)picture
{
  if (_done || _picturing || _webView == nil) return;
  _picturing = YES;
  NSUInteger attempt = ++_attempt;
  __weak AstryxPageSnapshotJob *weakSelf = self;
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(self.timeoutMs * NSEC_PER_MSEC)), dispatch_get_main_queue(), ^{
    AstryxPageSnapshotJob *job = weakSelf;
    if (job == nil || job->_attempt != attempt) return;
    [job finish:AstryxPageSnapshotFailure(@"error", @"timeout", @"The picture did not come within the load window after the load")];
  });
  WKSnapshotConfiguration *configuration = [WKSnapshotConfiguration new];
  configuration.rect = _webView.bounds;
  CGFloat imageScale = _webView.traitCollection.displayScale > 0 ? _webView.traitCollection.displayScale : 3;
  configuration.snapshotWidth = @(_pixels.width / imageScale);
  configuration.afterScreenUpdates = YES;
  [_webView takeSnapshotWithConfiguration:configuration
                        completionHandler:^(UIImage *_Nullable image, NSError *_Nullable error) {
                          [weakSelf pictured:image error:error];
                        }];
}

- (void)pictured:(UIImage *_Nullable)image error:(NSError *_Nullable)error
{
  if (_done) return;
  if (image.CGImage == nil) {
    if ([self retryInWindow]) return;
    [self finish:AstryxPageSnapshotFailure(@"error", @"unsupported-content", AstryxResultText(error.localizedDescription ?: @"The web view drew no picture"))];
    return;
  }
  size_t width = (size_t)_pixels.width;
  size_t height = (size_t)_pixels.height;
  CGColorSpaceRef space = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
  CGContextRef context = CGBitmapContextCreate(NULL, width, height, 8, width * 4, space, (CGBitmapInfo)kCGImageAlphaPremultipliedLast | kCGBitmapByteOrder32Big);
  CGColorSpaceRelease(space);
  if (context == NULL) {
    [self finish:AstryxPageSnapshotFailure(@"error", @"unavailable", @"The picture's bitmap could not be allocated")];
    return;
  }
  CGContextSetRGBFillColor(context, _rgb[0] / 255.0, _rgb[1] / 255.0, _rgb[2] / 255.0, 1);
  CGContextFillRect(context, CGRectMake(0, 0, width, height));
  CGContextSetInterpolationQuality(context, kCGInterpolationHigh);
  CGContextDrawImage(context, CGRectMake(0, 0, width, height), image.CGImage);
  BOOL blank = AstryxPageSnapshotIsBlank((const uint8_t *)CGBitmapContextGetData(context), width, height, CGBitmapContextGetBytesPerRow(context), _rgb);
  // A view in no window may load without painting on some iOS versions (its web process takes it as hidden): a blank
  // picture is taken once more with the view offscreen in the app's key window. A page that is really empty stays blank.
  if (blank && [self retryInWindow]) {
    CGContextRelease(context);
    return;
  }
  CGImageRef picture = CGBitmapContextCreateImage(context);
  CGContextRelease(context);
  NSData *png = picture != NULL ? UIImagePNGRepresentation([UIImage imageWithCGImage:picture]) : nil;
  if (picture != NULL) CGImageRelease(picture);
  // The web view has done its part: it goes before the file work.
  [self tearDown];
  if (png == nil) {
    [self finish:AstryxPageSnapshotFailure(@"error", @"unavailable", @"The picture could not be encoded")];
    return;
  }
  NSString *ns = self.ns;
  NSString *name = AstryxPageSnapshotName(self.html, self.width, self.height, self.background, self.maxPixels);
  uint64_t generation = self.generation;
  __weak AstryxPageSnapshotJob *weakSelf = self;
  dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^{
    NSURL *temporary = AstryxFilesTemporaryURLForName(ns, name);
    BOOL written = temporary != nil && [png writeToURL:temporary options:0 error:nil];
    dispatch_async(dispatch_get_main_queue(), ^{
      AstryxPageSnapshotJob *job = weakSelf;
      // Cancelled meanwhile (cancel and this run on the main queue): the file never appears.
      if (job == nil || job->_done) {
        if (temporary != nil) [NSFileManager.defaultManager removeItemAtURL:temporary error:nil];
        return;
      }
      if (!written) {
        if (temporary != nil) [NSFileManager.defaultManager removeItemAtURL:temporary error:nil];
        [job finish:AstryxPageSnapshotFailure(@"error", @"unavailable", @"The picture could not be written to the cache")];
        return;
      }
      NSURL *file = AstryxFilesCommitIfGeneration(ns, generation, temporary, name);
      if (file == nil) {
        [job finish:AstryxPageSnapshotFailure(@"cancelled", @"", @"The cache was cleared while the picture was made")];
        return;
      }
      [job finish:@{@"status" : @"ok", @"file" : file.absoluteString, @"name" : name, @"width" : @(width), @"height" : @(height), @"isBlank" : @(blank), @"reason" : @"", @"message" : @""}];
    });
  });
}

/**
 * Puts the view offscreen in the app's key window (origin far outside the screen, not hidden, no interaction, hidden from
 * accessibility) and takes the picture again — once per job, and only where the app has a foreground window. NO: no
 * retry (already in a window, or no window).
 */
- (BOOL)retryInWindow
{
  if (_inWindow || _webView == nil) return NO;
  UIWindow *window = AstryxPageSnapshotHostWindow();
  if (window == nil) return NO;
  _inWindow = YES;
  gWindowedRetries += 1;
  _webView.userInteractionEnabled = NO;
  _webView.accessibilityElementsHidden = YES;
  _webView.isAccessibilityElement = NO;
  CGRect frame = _webView.frame;
  frame.origin = CGPointMake(-10000 - frame.size.width, -10000 - frame.size.height);
  _webView.frame = frame;
  [window addSubview:_webView];
  _picturing = NO;
  __weak AstryxPageSnapshotJob *weakSelf = self;
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(50 * NSEC_PER_MSEC)), dispatch_get_main_queue(), ^{
    [weakSelf picture];
  });
  return YES;
}

- (void)cancel
{
  [self finish:AstryxPageSnapshotFailure(@"cancelled", @"", @"")];
}

- (void)finish:(NSDictionary *)result
{
  if (_done) return;
  _done = YES;
  [self tearDown];
  if ([result[@"status"] isEqualToString:@"error"]) os_log_info(AstryxPageSnapshotsLog(), "page snapshot: %{public}@", result[@"reason"]);
  void (^completion)(NSDictionary *) = self.completion;
  self.completion = nil;
  if (completion != nil) completion(result);
}

- (void)tearDown
{
  if (_webView == nil) return;
  [_webView stopLoading];
  [_webView removeFromSuperview];
  _webView.navigationDelegate = nil;
  _webView.UIDelegate = nil;
  _webView = nil;
  _handler = nil;
}

#pragma mark WKNavigationDelegate

- (void)webView:(WKWebView *)webView decidePolicyForNavigationAction:(WKNavigationAction *)action decisionHandler:(void (^)(WKNavigationActionPolicy))decisionHandler
{
  BOOL allow = AstryxPageSnapshotAllowsNavigation(!_navigated, action.targetFrame.isMainFrame, action.request.URL);
  if (allow) _navigated = YES;
  decisionHandler(allow ? WKNavigationActionPolicyAllow : WKNavigationActionPolicyCancel);
}

- (void)webView:(WKWebView *)webView decidePolicyForNavigationResponse:(WKNavigationResponse *)response decisionHandler:(void (^)(WKNavigationResponsePolicy))decisionHandler
{
  BOOL page = response.isForMainFrame && [response.response.URL.absoluteString isEqualToString:AstryxPageSnapshotPageURLString];
  decisionHandler(page ? WKNavigationResponsePolicyAllow : WKNavigationResponsePolicyCancel);
}

- (void)webView:(WKWebView *)webView didReceiveAuthenticationChallenge:(NSURLAuthenticationChallenge *)challenge completionHandler:(void (^)(NSURLSessionAuthChallengeDisposition, NSURLCredential *_Nullable))completionHandler
{
  completionHandler(AstryxPageSnapshotChallengeDisposition(challenge), nil);
}

- (void)webView:(WKWebView *)webView didFinishNavigation:(WKNavigation *)navigation
{
  [self picture];
}

- (void)webView:(WKWebView *)webView didFailProvisionalNavigation:(WKNavigation *)navigation withError:(NSError *)error
{
  [self loadFailed:error];
}

- (void)webView:(WKWebView *)webView didFailNavigation:(WKNavigation *)navigation withError:(NSError *)error
{
  [self loadFailed:error];
}

/** The document's own load failed: the engine refused this document. A later navigation we cancelled is not a failure: the page as it stands is pictured. */
- (void)loadFailed:(NSError *)error
{
  if (_done) return;
  BOOL ourCancel = ([error.domain isEqualToString:NSURLErrorDomain] && error.code == NSURLErrorCancelled) || ([error.domain isEqualToString:@"WebKitErrorDomain"] && error.code == 102 /* WebKitErrorFrameLoadInterruptedByPolicyChange */);
  if (ourCancel) {
    [self picture];
    return;
  }
  [self finish:AstryxPageSnapshotFailure(@"error", @"unsupported-content", AstryxResultText(error.localizedDescription ?: @"The document did not load"))];
}

- (void)webViewWebContentProcessDidTerminate:(WKWebView *)webView
{
  [self finish:AstryxPageSnapshotFailure(@"error", @"unsupported-content", @"The web content process ended while drawing the document")];
}

#pragma mark WKUIDelegate

- (WKWebView *)webView:(WKWebView *)webView createWebViewWithConfiguration:(WKWebViewConfiguration *)configuration forNavigationAction:(WKNavigationAction *)action windowFeatures:(WKWindowFeatures *)features
{
  return nil;
}

- (void)webView:(WKWebView *)webView contextMenuConfigurationForElement:(WKContextMenuElementInfo *)elementInfo completionHandler:(void (^)(UIContextMenuConfiguration *_Nullable))completionHandler
{
  completionHandler(nil);
}

@end

#pragma mark - Jobs by request id

/** The queued and running jobs by request id (main thread; one queue for the process, H1). */
static NSMutableDictionary<NSString *, AstryxPageSnapshotJob *> *gJobs;

BOOL AstryxPageSnapshotEnqueue(NSString *requestId, NSString *ns, uint64_t generation, NSString *html, double width, double height, double timeoutMs, NSString *background, double maxPixels, void (^completion)(NSDictionary *result))
{
  if (gJobs == nil) gJobs = [NSMutableDictionary new];
  if (requestId.length == 0 || gJobs[requestId] != nil) return NO;
  AstryxPageSnapshotJob *job = [AstryxPageSnapshotJob new];
  job.requestId = requestId;
  job.ns = ns;
  job.html = html;
  job.width = width;
  job.height = height;
  job.timeoutMs = timeoutMs;
  job.background = background;
  job.maxPixels = maxPixels;
  job.generation = generation;
  void (^done)(NSDictionary *) = [completion copy];
  job.completion = ^(NSDictionary *result) {
    [gJobs removeObjectForKey:requestId];
    [AstryxPageSnapshotSharedQueue() finish:requestId];
    done(result);
  };
  gJobs[requestId] = job;
  __weak AstryxPageSnapshotJob *weakJob = job;
  if (![AstryxPageSnapshotSharedQueue() enqueue:requestId start:^{ [weakJob start]; }]) {
    [gJobs removeObjectForKey:requestId];
    return NO;
  }
  return YES;
}

BOOL AstryxPageSnapshotCancel(NSString *requestId)
{
  AstryxPageSnapshotJob *job = gJobs[requestId];
  if (job == nil || ![AstryxPageSnapshotSharedQueue() cancel:requestId wasRunning:NULL]) return NO;
  // A queued job left the queue; a running one stops. Either resolves `cancelled` (its completion frees the queue).
  [job cancel];
  return YES;
}

void AstryxPageSnapshotSweepResidue(NSString *ns)
{
  NSURL *folder = AstryxFilesCacheDirectoryForNamespace(ns);
  NSString *prefix = [@"." stringByAppendingString:AstryxPageSnapshotNamePrefix];
  for (NSURL *url in [NSFileManager.defaultManager contentsOfDirectoryAtURL:folder includingPropertiesForKeys:nil options:0 error:nil]) {
    NSString *last = url.lastPathComponent;
    if ([last hasPrefix:prefix] && [last containsString:@".tmp-"]) [NSFileManager.defaultManager removeItemAtURL:url error:nil];
  }
}

#pragma mark - The module

@interface AstryxPageSnapshots () <NativeAstryxPageSnapshotsSpec, RCTInvalidating>
@end

@implementation AstryxPageSnapshots {
  /** This module's request ids, queued or running (main thread): an invalidated runtime's jobs are cancelled. */
  NSMutableSet<NSString *> *_mine;
}

RCT_EXPORT_MODULE(AstryxPageSnapshots)

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

/** AstryxFiles' queue: a capture and a later AstryxFiles clear run in the order JavaScript called them (AstryxFilesCache.h). */
- (dispatch_queue_t)methodQueue
{
  return AstryxFilesCacheQueue();
}

- (instancetype)init
{
  if (self = [super init]) {
    _mine = [NSMutableSet new];
    static dispatch_once_t once;
    dispatch_once(&once, ^{
      // Residue of a process that ended mid-job: hidden temporary pictures in the app's cache (no job runs yet).
      dispatch_async(dispatch_get_global_queue(QOS_CLASS_UTILITY, 0), ^{
        AstryxPageSnapshotSweepResidue(@"app");
      });
    });
  }
  return self;
}

- (void)capture:(JS::NativeAstryxPageSnapshots::PageSnapshotCaptureRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  NSString *ns = AstryxStorageNamespaceForModule(self);
  if (![ns isEqualToString:@"app"]) {
    resolve(AstryxPageSnapshotFailure(@"error", @"not-allowed", @"Page snapshots are the app's own: a Preview project cannot take one"));
    return;
  }
  // Read at the call's entry, on AstryxFiles' queue: a clear JavaScript calls after this capture bumps it later.
  uint64_t generation = AstryxFilesCacheGeneration(ns);
  NSString *requestId = request.requestId() ?: @"";
  NSString *html = request.html() ?: @"";
  NSString *background = request.background() ?: @"";
  double width = request.width();
  double height = request.height();
  double timeoutMs = request.timeoutMs();
  double maxPixels = request.maxPixels();
  dispatch_async(dispatch_get_main_queue(), ^{
    __weak AstryxPageSnapshots *weakSelf = self;
    BOOL queued = AstryxPageSnapshotEnqueue(requestId, ns, generation, html, width, height, timeoutMs, background, maxPixels, ^(NSDictionary *result) {
      [weakSelf forget:requestId];
      resolve(result);
    });
    if (!queued) {
      resolve(AstryxPageSnapshotFailure(@"error", @"invalid-option", @"requestId is empty or already in use"));
      return;
    }
    // A job that settled at once (a refused size) has already been forgotten.
    if (gJobs[requestId] != nil) [self->_mine addObject:requestId];
  });
}

- (void)forget:(NSString *)requestId
{
  [_mine removeObject:requestId];
}

- (void)cancel:(JS::NativeAstryxPageSnapshots::PageSnapshotCancelRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  NSString *requestId = request.requestId() ?: @"";
  dispatch_async(dispatch_get_main_queue(), ^{
    if (![self->_mine containsObject:requestId] || !AstryxPageSnapshotCancel(requestId)) {
      resolve(@{@"status" : @"error", @"reason" : @"no-request", @"message" : @"No queued or running snapshot has that id"});
      return;
    }
    resolve(@{@"status" : @"ok", @"reason" : @"", @"message" : @""});
  });
}

- (void)invalidate
{
  dispatch_async(dispatch_get_main_queue(), ^{
    for (NSString *requestId in self->_mine.allObjects) AstryxPageSnapshotCancel(requestId);
  });
}

- (facebook::react::ModuleConstants<JS::NativeAstryxPageSnapshots::Constants>)constantsToExport
{
  return [self getConstants];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxPageSnapshots::Constants>)getConstants
{
  // Every piece of the contract is in WebKit on every iOS this package supports (rule lists, scheme handlers, the
  // non-persistent store, content JavaScript off): the binary's word is yes. A rule list that fails to compile answers
  // `unavailable` per job (nothing loads without it).
  return facebook::react::typedConstants<JS::NativeAstryxPageSnapshots::Constants>({.version = kModuleVersion, .isSupported = true});
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:(const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeAstryxPageSnapshotsSpecJSI>(params);
}

@end
