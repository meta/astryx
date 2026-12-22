// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxWebWarmPool: warm pages of a registered bundle (AstryxWebBundles version 3, `prewarm`/`releaseWarm`;
// AstryxWebView revision 12, `warm`). The reference is a native reference app's ViewerPool: a web view with the bundled
// page already loaded waits, parked in the key window out of sight, for the next view that opens the same page; that
// view adopts it (its first frame needs no page load), the pool warms a replacement off the open's path, and a taken
// page is never given back — every view keeps a page of its own, so no content is shared between two uses.
//
// - A page is built exactly as AstryxWebView builds a bundle page: AstryxWebViewMakeConfiguration (the hardening, the
//   bootstrap channel), a scheme handler of its own bound to the bundle's folder, the non-persistent data store, and the
//   network-block rule list added before anything loads (no rule list: no warm page, fail closed). While parked its
//   navigation policy is the bundle view's own (its origin's pages; in-page documents only in subframes; everything else
//   cancelled — nothing is opened, no person can touch it), new windows are refused and media capture denied.
// - Parked: in the app's key window (never a namespaced runtime's or the chrome window), below everything, at the window's
//   size (a page outside a window runs its timers and frames slowly), alpha 0.01, no user interaction, hidden from
//   accessibility. iOS has no public way to keep one view out of screen capture; the page sits under the app's own root
//   view, so a capture of the screen shows the app's content, not the page.
// - Each pool keeps `count` pages (the app chooses; no cap of the platform's own). A take warms a replacement after
//   0.4 s; a failed load retries twice, 5 s apart, then the pool stops trying until the next prewarm. A memory warning
//   or the app going to the background drops every page and holds the pools cold; the next return to the foreground (or
//   prewarm) warms them again. A removed or re-registered bundle drops its pools' pages; the runtime going (a reload:
//   its module is invalidated) releases every pool it made, so none outlives the JavaScript that could release it.
#import "AstryxWebWarmPool.h"

#import <UIKit/UIKit.h>
#import <AstryxPlatform/AstryxSceneWindows.h>
#import <os/log.h>

#import "AstryxWebBundleSchemeHandler.h"
#import "AstryxWebContentView.h"

static os_log_t AstryxWarmLog(void)
{
  static os_log_t log;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    log = os_log_create("org.astryx.platform", "web-warm");
  });
  return log;
}

#pragma mark - The channel proxy

@implementation AstryxWebMessageProxy {
  NSMutableArray<NSDictionary<NSString *, id> *> *_kept;
}

- (void)userContentController:(WKUserContentController *)controller didReceiveScriptMessage:(WKScriptMessage *)message
{
  id<WKScriptMessageHandler> target = self.target;
  if (target != nil) {
    [target userContentController:controller didReceiveScriptMessage:message];
    return;
  }
  // A warm page no view adopted yet: only its own main frame's messages count (the view's channel rule), kept in order.
  if (_keptOrigin == nil || !message.frameInfo.isMainFrame || ![message.body isKindOfClass:NSDictionary.class]) return;
  NSString *origin = AstryxWebMessageOrigin(message.frameInfo.securityOrigin);
  if (![origin isEqualToString:_keptOrigin]) return;
  NSDictionary *body = message.body;
  NSString *kind = [body[@"kind"] isKindOfClass:NSString.class] ? body[@"kind"] : @"";
  NSString *data = [body[@"data"] isKindOfClass:NSString.class] ? body[@"data"] : @"";
  if (_kept == nil) _kept = [NSMutableArray array];
  [_kept addObject:@{@"kind" : kind, @"data" : data, @"origin" : origin, @"isMainFrame" : @YES}];
}

- (NSArray<NSDictionary<NSString *, id> *> *)takeKept
{
  NSArray *kept = [_kept copy] ?: @[];
  _kept = nil;
  return kept;
}

@end

#pragma mark - A warm page

@class AstryxWebWarmEntry;

@interface AstryxWebWarmPage () <WKNavigationDelegate, WKUIDelegate>
@property (nonatomic, strong, readwrite) WKWebView *webView;
@property (nonatomic, strong, readwrite) AstryxWebBundleSchemeHandler *handler;
@property (nonatomic, strong, readwrite) AstryxWebMessageProxy *proxy;
@property (nonatomic, copy, readwrite) NSURL *page;
@property (nonatomic) BOOL loaded;
@property (nonatomic, weak) AstryxWebWarmEntry *entry;
@end

/** One pool: a bundle (its record when the pool was made) and page path of a runtime, and its pages. */
@interface AstryxWebWarmEntry : NSObject
@property (nonatomic, strong) AstryxWebBundleRecord *record;
@property (nonatomic, copy) NSString *path;
@property (nonatomic) NSInteger count;
@property (nonatomic, copy) NSString *poolId;
@property (nonatomic, strong) NSMutableArray<AstryxWebWarmPage *> *pages;
@property (nonatomic) NSInteger failures;
@property (nonatomic) BOOL fillScheduled;
@end

@implementation AstryxWebWarmEntry
@end

static void AstryxWarmPageFinished(AstryxWebWarmPage *page, BOOL finished);
static void AstryxWarmFill(AstryxWebWarmEntry *entry);
static void AstryxWarmScheduleFill(AstryxWebWarmEntry *entry, NSTimeInterval delay);

@implementation AstryxWebWarmPage

- (void)webView:(WKWebView *)webView decidePolicyForNavigationAction:(WKNavigationAction *)action decisionHandler:(void (^)(WKNavigationActionPolicy))decisionHandler
{
  // The bundle view's policy (AstryxWebView.mm, revision 8), with nothing opened: no person can touch a parked page.
  NSURL *url = action.request.URL;
  NSString *scheme = url.scheme.lowercaseString ?: @"";
  if ([scheme isEqualToString:AstryxWebBundleScheme] && [url.host.lowercaseString isEqualToString:_handler.name]) {
    decisionHandler(WKNavigationActionPolicyAllow);
    return;
  }
  BOOL internal = [scheme isEqualToString:@"about"] || [scheme isEqualToString:@"data"] || [scheme isEqualToString:@"blob"];
  decisionHandler(internal && !action.targetFrame.isMainFrame ? WKNavigationActionPolicyAllow : WKNavigationActionPolicyCancel);
}

- (void)webView:(WKWebView *)webView didFinishNavigation:(WKNavigation *)navigation
{
  AstryxWarmPageFinished(self, YES);
}

- (void)webView:(WKWebView *)webView didFailNavigation:(WKNavigation *)navigation withError:(NSError *)error
{
  AstryxWarmPageFinished(self, NO);
}

- (void)webView:(WKWebView *)webView didFailProvisionalNavigation:(WKNavigation *)navigation withError:(NSError *)error
{
  AstryxWarmPageFinished(self, NO);
}

- (void)webViewWebContentProcessDidTerminate:(WKWebView *)webView
{
  // Memory pressure ended the page's process: it holds nothing now; drop it and warm another later.
  AstryxWarmPageFinished(self, NO);
}

- (WKWebView *)webView:(WKWebView *)webView createWebViewWithConfiguration:(WKWebViewConfiguration *)configuration forNavigationAction:(WKNavigationAction *)action windowFeatures:(WKWindowFeatures *)features
{
  return nil;
}

- (void)webView:(WKWebView *)webView
    requestMediaCapturePermissionForOrigin:(WKSecurityOrigin *)origin
                          initiatedByFrame:(WKFrameInfo *)frame
                                      type:(WKMediaCaptureType)type
                           decisionHandler:(void (^)(WKPermissionDecision))decisionHandler API_AVAILABLE(ios(15.0))
{
  decisionHandler(WKPermissionDecisionDeny);
}

@end

#pragma mark - The pools

static NSMutableDictionary<NSString *, AstryxWebWarmEntry *> *AstryxWarmEntries(void)
{
  static NSMutableDictionary *entries;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    entries = [NSMutableDictionary new];
  });
  return entries;
}

static NSString *AstryxWarmKey(NSString *ns, NSString *name, NSString *path)
{
  return [NSString stringWithFormat:@"%@|%@|%@", ns, name, path];
}

static NSTimeInterval gRewarmDelay = -1;
/** Set by a memory warning or the background: nothing is warmed until the app comes back to the foreground (or a prewarm). */
static BOOL gCold = NO;
static NSUInteger gPoolCounter = 0;

static NSTimeInterval AstryxWarmRewarmDelay(void)
{
  return gRewarmDelay >= 0 ? gRewarmDelay : 0.4;
}

/** The app's key window to park in: never a namespaced runtime's window or the host's chrome window. */
static UIWindow *_Nullable AstryxWarmParkingWindow(void)
{
  UIWindow *fallback = nil;
  for (UIScene *scene in UIApplication.sharedApplication.connectedScenes) {
    if (![scene isKindOfClass:UIWindowScene.class]) continue;
    for (UIWindow *window in ((UIWindowScene *)scene).windows) {
      if ([window isKindOfClass:AstryxProjectWindow.class] || [window isKindOfClass:AstryxChromeWindow.class]) continue;
      if (window.windowLevel != UIWindowLevelNormal || window.hidden) continue;
      if (window.isKeyWindow) return window;
      if (fallback == nil && scene.activationState == UISceneActivationStateForegroundActive) fallback = window;
    }
  }
  return fallback;
}

/** In the window, out of sight, at the window's size (a web view outside a window runs its page's timers and frames slowly). */
static void AstryxWarmPark(WKWebView *view)
{
  view.alpha = 0.01;
  view.userInteractionEnabled = NO;
  view.accessibilityElementsHidden = YES;
  UIWindow *window = AstryxWarmParkingWindow();
  if (window == nil) return; // No window yet (launch): the page loads unparked.
  view.frame = window.bounds;
  [window insertSubview:view atIndex:0];
}

static void AstryxWarmDiscard(AstryxWebWarmPage *page)
{
  page.webView.navigationDelegate = nil;
  page.webView.UIDelegate = nil;
  [page.webView stopLoading];
  [page.webView.configuration.userContentController removeScriptMessageHandlerForName:@"astryx"];
  [page.webView removeFromSuperview];
  page.entry = nil;
}

static void AstryxWarmDropPages(AstryxWebWarmEntry *entry)
{
  for (AstryxWebWarmPage *page in entry.pages) AstryxWarmDiscard(page);
  [entry.pages removeAllObjects];
}

static void AstryxWarmDropAll(NSString *why)
{
  NSUInteger dropped = 0;
  for (AstryxWebWarmEntry *entry in AstryxWarmEntries().allValues) {
    dropped += entry.pages.count;
    AstryxWarmDropPages(entry);
  }
  if (dropped > 0) os_log_info(AstryxWarmLog(), "warm pages dropped (%{public}@): %lu", why, (unsigned long)dropped);
}

static void AstryxWarmObserveLifecycle(void)
{
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    NSNotificationCenter *center = NSNotificationCenter.defaultCenter;
    void (^cool)(NSNotification *) = ^(NSNotification *note) {
      gCold = YES;
      AstryxWarmDropAll([note.name isEqualToString:UIApplicationDidReceiveMemoryWarningNotification] ? @"memory warning" : @"background");
    };
    [center addObserverForName:UIApplicationDidReceiveMemoryWarningNotification object:nil queue:NSOperationQueue.mainQueue usingBlock:cool];
    [center addObserverForName:UIApplicationDidEnterBackgroundNotification object:nil queue:NSOperationQueue.mainQueue usingBlock:cool];
    [center addObserverForName:UIApplicationWillEnterForegroundNotification
                        object:nil
                         queue:NSOperationQueue.mainQueue
                    usingBlock:^(NSNotification *note) {
                      gCold = NO;
                      for (AstryxWebWarmEntry *entry in AstryxWarmEntries().allValues) AstryxWarmScheduleFill(entry, AstryxWarmRewarmDelay());
                    }];
  });
}

static void AstryxWarmScheduleFill(AstryxWebWarmEntry *entry, NSTimeInterval delay)
{
  if (entry.fillScheduled) return;
  entry.fillScheduled = YES;
  __weak AstryxWebWarmEntry *weakEntry = entry;
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(delay * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
    AstryxWebWarmEntry *strongEntry = weakEntry;
    if (strongEntry == nil) return;
    strongEntry.fillScheduled = NO;
    AstryxWarmFill(strongEntry);
  });
}

/** Warms pages until the pool holds `count` (loading or loaded). */
static void AstryxWarmFill(AstryxWebWarmEntry *entry)
{
  if (gCold) return;
  NSMutableDictionary *entries = AstryxWarmEntries();
  if (entries[AstryxWarmKey(entry.record.ns, entry.record.name, entry.path)] != entry) return; // released or replaced
  while ((NSInteger)entry.pages.count < entry.count) {
    AstryxWebWarmPage *page = [AstryxWebWarmPage new];
    page.entry = entry;
    page.page = [NSURL URLWithString:[NSString stringWithFormat:@"%@://%@%@", AstryxWebBundleScheme, entry.record.name, entry.path]];
    page.handler = [[AstryxWebBundleSchemeHandler alloc] initWithName:entry.record.name root:entry.record.root namespace:entry.record.ns];
    page.proxy = [AstryxWebMessageProxy new];
    page.proxy.keptOrigin = page.handler.origin;
    WKWebViewConfiguration *configuration = AstryxWebViewMakeConfiguration(page.proxy, NO, nil);
    [configuration setURLSchemeHandler:page.handler forURLScheme:AstryxWebBundleScheme];
    configuration.websiteDataStore = WKWebsiteDataStore.nonPersistentDataStore;
    UIWindow *window = AstryxWarmParkingWindow();
    page.webView = [[WKWebView alloc] initWithFrame:window != nil ? window.bounds : CGRectMake(0, 0, 390, 844) configuration:configuration];
    page.webView.opaque = NO;
    page.webView.backgroundColor = UIColor.clearColor;
    page.webView.scrollView.backgroundColor = UIColor.clearColor;
    page.webView.allowsLinkPreview = YES;
    page.webView.navigationDelegate = page;
    page.webView.UIDelegate = page;
    AstryxWarmPark(page.webView);
    [entry.pages addObject:page];
    __weak AstryxWebWarmPage *weakPage = page;
    // The network block is in place before anything loads; without it the page never loads (fail closed).
    AstryxWebBundleNetworkBlockRuleList(^(WKContentRuleList *_Nullable ruleList) {
      AstryxWebWarmPage *strongPage = weakPage;
      if (strongPage == nil || strongPage.entry == nil) return;
      if (ruleList == nil) {
        AstryxWarmPageFinished(strongPage, NO);
        return;
      }
      [strongPage.webView.configuration.userContentController addContentRuleList:ruleList];
      NSMutableURLRequest *request = [NSMutableURLRequest requestWithURL:strongPage.page];
      request.cachePolicy = NSURLRequestReloadIgnoringLocalCacheData;
      [strongPage.webView loadRequest:request];
    });
  }
}

static void AstryxWarmPageFinished(AstryxWebWarmPage *page, BOOL finished)
{
  AstryxWebWarmEntry *entry = page.entry;
  if (entry == nil) return;
  if (finished) {
    if (page.loaded) return;
    page.loaded = YES;
    entry.failures = 0;
    return;
  }
  // A page that did not load (or lost its process) is never handed out: it holds no page.
  [entry.pages removeObject:page];
  AstryxWarmDiscard(page);
  entry.failures += 1;
  os_log_info(AstryxWarmLog(), "warm page of %{public}@ did not load (attempt %ld)", entry.record.name, (long)entry.failures);
  if (entry.failures <= 2) AstryxWarmScheduleFill(entry, 5);
}

#pragma mark - The functions

static NSDictionary<NSString *, id> *AstryxWarmAnswer(NSString *status, NSString *poolId, NSString *reason, NSString *message)
{
  return @{@"status" : status, @"poolId" : poolId, @"reason" : reason, @"message" : message};
}

NSDictionary<NSString *, id> *AstryxWebWarmPrewarm(NSString *name, NSString *path, NSInteger count, NSString *ns)
{
  if (!AstryxWebBundleIsName(name)) return AstryxWarmAnswer(@"error", @"", @"invalid-config", @"A bundle name is a DNS label: lower-case letters, digits and hyphens, 1–63 characters.");
  NSURL *page = [NSURL URLWithString:[NSString stringWithFormat:@"%@://%@%@", AstryxWebBundleScheme, name, path ?: @""]];
  if (![path hasPrefix:@"/"] || page == nil || ![page.host.lowercaseString isEqualToString:name] || AstryxWebBundleCheckedPath(page) == nil) {
    return AstryxWarmAnswer(@"error", @"", @"invalid-config", @"The page path starts with / and has no '..', '.', hidden or empty segment.");
  }
  if (count < 1) return AstryxWarmAnswer(@"error", @"", @"invalid-config", @"count is a whole number of pages, 1 or more.");
  // The app's runtime only: a namespaced runtime never parks pages running its code in the app's window (adoption refuses
  // project views anyway, so its pages could only run off-surface).
  if (![ns isEqualToString:@"app"]) return AstryxWarmAnswer(@"error", @"", @"not-allowed", @"Only the app's own runtime keeps warm pages.");
  AstryxWebBundleRecord *record = AstryxWebBundleLookup(name, ns);
  if (record == nil) return AstryxWarmAnswer(@"error", @"", @"not-found", @"The bundle is unknown to this runtime (AstryxWebBundles.register first).");
  AstryxWarmObserveLifecycle();
  gCold = NO;
  NSMutableDictionary *entries = AstryxWarmEntries();
  NSString *key = AstryxWarmKey(ns, name, path);
  AstryxWebWarmEntry *entry = entries[key];
  if (entry != nil && entry.record.root != nil && ![entry.record.root isEqual:record.root]) {
    // Re-registered with another folder since: the old pages show the old folder.
    AstryxWarmDropPages(entry);
    entry = nil;
  }
  if (entry == nil) {
    entry = [AstryxWebWarmEntry new];
    entry.pages = [NSMutableArray array];
    entries[key] = entry;
  }
  entry.record = record;
  entry.path = path;
  entry.count = count;
  entry.failures = 0;
  entry.poolId = [NSString stringWithFormat:@"warm-%lu-%@", (unsigned long)++gPoolCounter, NSUUID.UUID.UUIDString];
  // Extra pages beyond a lowered count go now (the newest first: the older ones are likelier loaded).
  while ((NSInteger)entry.pages.count > count) {
    AstryxWebWarmPage *last = entry.pages.lastObject;
    [entry.pages removeLastObject];
    AstryxWarmDiscard(last);
  }
  AstryxWarmFill(entry);
  return AstryxWarmAnswer(@"ok", entry.poolId, @"", @"");
}

NSDictionary<NSString *, id> *AstryxWebWarmRelease(NSString *poolId, NSString *ns)
{
  NSMutableDictionary<NSString *, AstryxWebWarmEntry *> *entries = AstryxWarmEntries();
  for (NSString *key in entries.allKeys) {
    AstryxWebWarmEntry *entry = entries[key];
    if (![entry.poolId isEqualToString:poolId] || ![entry.record.ns isEqualToString:ns]) continue;
    AstryxWarmDropPages(entry);
    [entries removeObjectForKey:key];
  }
  return AstryxWarmAnswer(@"ok", @"", @"", @"");
}

AstryxWebWarmPage *_Nullable AstryxWebWarmTake(AstryxWebBundleRecord *record, NSString *path)
{
  if (record == nil || path == nil) return nil;
  AstryxWebWarmEntry *entry = AstryxWarmEntries()[AstryxWarmKey(record.ns, record.name, path)];
  if (entry == nil) return nil;
  if (![entry.record.root isEqual:record.root]) return nil; // another folder: the view loads its own page
  AstryxWebWarmPage *ready = nil;
  for (AstryxWebWarmPage *page in entry.pages) {
    if (page.loaded) {
      ready = page;
      break;
    }
  }
  if (ready == nil) return nil;
  [entry.pages removeObject:ready];
  ready.entry = nil;
  ready.webView.navigationDelegate = nil;
  ready.webView.UIDelegate = nil;
  [ready.webView removeFromSuperview];
  ready.webView.alpha = 1;
  ready.webView.userInteractionEnabled = YES;
  ready.webView.accessibilityElementsHidden = NO;
  ready.proxy.keptOrigin = nil;
  AstryxWarmScheduleFill(entry, AstryxWarmRewarmDelay());
  return ready;
}

void AstryxWebWarmDropBundle(NSString *name, NSString *ns)
{
  for (AstryxWebWarmEntry *entry in AstryxWarmEntries().allValues) {
    if ([entry.record.name isEqualToString:name] && [entry.record.ns isEqualToString:ns]) AstryxWarmDropPages(entry);
  }
}

void AstryxWebWarmReleaseRuntime(NSString *ns)
{
  NSMutableDictionary<NSString *, AstryxWebWarmEntry *> *entries = AstryxWarmEntries();
  for (NSString *key in entries.allKeys) {
    AstryxWebWarmEntry *entry = entries[key];
    if (![entry.record.ns isEqualToString:ns]) continue;
    AstryxWarmDropPages(entry);
    [entries removeObjectForKey:key];
  }
}

NSUInteger AstryxWebWarmReadyCountForTesting(NSString *name, NSString *path, NSString *ns)
{
  AstryxWebWarmEntry *entry = AstryxWarmEntries()[AstryxWarmKey(ns, name, path)];
  NSUInteger ready = 0;
  for (AstryxWebWarmPage *page in entry.pages) ready += page.loaded ? 1 : 0;
  return ready;
}

NSArray<WKWebView *> *AstryxWebWarmHeldViewsForTesting(void)
{
  NSMutableArray<WKWebView *> *views = [NSMutableArray array];
  for (AstryxWebWarmEntry *entry in AstryxWarmEntries().allValues) {
    for (AstryxWebWarmPage *page in entry.pages) [views addObject:page.webView];
  }
  return views;
}

void AstryxWebWarmSetRewarmDelayForTesting(NSTimeInterval seconds)
{
  gRewarmDelay = seconds;
}

void AstryxWebWarmResetForTesting(void)
{
  AstryxWarmDropAll(@"reset");
  [AstryxWarmEntries() removeAllObjects];
  gCold = NO;
}
