// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxWebContentView: the Astryx web view on iOS (src/specs/AstryxWebViewNativeComponent.ts has the contract), free of
// any engine: it adopts AstryxWebViewHost, and React Native's component view (AstryxWebView.mm) wraps it.
//
// - A WKWebView filling the component, transparent until the page paints, with a default (persistent) data store and
//   safe settings: no pop-up windows from script, no link previews (revision 10: on only while a link menu is set, whose
//   menu never carries a preview), no data detectors, no file URLs (only loadHTMLString
//   and loadRequest are used).
// - The documented channel: one WKUserScript at document start (AstryxWebBootstrap, main frame only) and one script
//   message handler named `astryx`, which answers only the main frame. Kinds: `message` (onWebMessage) and `height`
//   (onWebContentHeight). The postMessage command calls the bootstrap's `__astryxDeliver` with a JSON string literal.
// - Navigation (WKNavigationDelegate): a main-frame navigation a person starts (link, form) to an origin that is not
//   allowed, any non-web scheme, and any target="_blank" link open outside the view (onWebOpenExternal); the rest load
//   in place. In the app's runtime: UIApplication openURL. In a Preview project's runtime: the project's Linking gate
//   (the Preview package's link handler, registered with AstryxPlatformRegistry) — http(s), mailto, tel, sms, each after the person confirms; any
//   other scheme (another app's, this app's own deep links) is dropped, and onWebOpenExternal fires only for a link
//   that opened.
// - External links (version 3): `externalNavigation` `report` or `block` keeps every link the view would open outside
//   itself (another origin a person follows, a non-web scheme, target=_blank, window.open) in the app: `report` sends
//   onWebNavigationBlocked (`external`, `newWindow`), `block` sends nothing. Events raised while props are applied (a
//   refused first load) go to the event sink at once; React Native's sink keeps them until its emitter is attached.
// - User agent (version 3, AstryxWebViewInfo reports it): `applicationNameForUserAgent` sets the configuration's
//   applicationNameForUserAgent (a change rebuilds the WKWebView), `userAgent` its customUserAgent (wins); printable
//   ASCII only, else the default stays and onWebError says so. A change reloads the page.
// - Embedded session (version 2): `ephemeral` gives the view WKWebsiteDataStore.nonPersistentDataStore (a change on a
//   live view rebuilds the WKWebView with the new store — the README's embedded-sessions paragraph on `isEphemeral`;
//   Android refuses the change instead; a recycled view gets a new one); `sessionCookies` go into the view's store (WKHTTPCookieStore) before the
//   page loads, made from a Set-Cookie line for the page's https URL (HttpOnly, Secure, session, host-only; never logged;
//   checked by the platform's one cookie rule, network/AstryxCookieRules.h);
//   `pinnedOrigin`/`pinnedPathPrefix` cancel any main-frame navigation outside them (links, scripts, redirects,
//   history) and send it to onWebNavigationBlocked; the page itself must be under the pin.
// - Client certificates: a Preview project's view answers with the identity bound to the challenged host; the app's own
//   view (AstryxAppRuntimeClientIdentity on, no live project host) only when the protection space is its pinned origin
//   (`appIdentity`; Android's do the same, without the Preview-host guard).
// - Hardening (AstryxWebHardening.mm, src/web/hardening.ts): WebKit's peer connection (WebRTC), media device and DNS
//   prefetching switches off where this WebKit has them and the app opted in, and a document-start script in every frame that removes
//   RTCPeerConnection and its family and turns DNS prefetching off; media capture permission is always denied and media
//   plays only after a tap. A page cannot send UDP to a host of its choosing through ICE/STUN (no CSP covers that).
// - Appearance: `colorScheme` sets overrideUserInterfaceStyle (which drives prefers-color-scheme) and, through
//   `__astryxApply`, the root's CSS color-scheme; `textScale` sets -webkit-text-size-adjust (WebKit does not follow
//   Dynamic Type on its own).
// - Progress from estimatedProgress (KVO); load start, finish and failure (cancellations excluded) as events.
// - Data store per runtime: a web view a Preview project's runtime mounted uses the project's own persistent
//   WKWebsiteDataStore (iOS 17+: dataStoreForIdentifier with AstryxWebsiteDataStoreIdentifier; earlier: a
//   non-persistent store), so cookies, local storage and caches never mix with the app's or another project's. The
//   runtime is found from its component view registry (the Preview package's namespaceForView resolver), not the view hierarchy,
//   so a web view in a Modal or a presented sheet counts too. The WKWebView is created in the first props update, once
//   that is known, and before anything loads; a recycled view whose runtime differs gets a new one.
// - Revision 4 (W2): `sessionId` applies a session registered with AstryxWebSessions (its cookies, ephemeral store and
//   pin; cookie values never ride as props) when this view's runtime created it (else `invalid-config`); it wins over the
//   flat session props, which stay one revision. `grantsOrigin`: HTML gets its web `baseUrl` (origin and relative links)
//   only with it, else loads with no base (an opaque origin). `allowedExternalSchemes` (default mailto, tel, sms): a link
//   to any other non-web scheme is cancelled and reported as onWebNavigationBlocked (`scheme`). Config mistakes (a
//   cookie, a pin the page is outside, a session, a user agent) report `invalid-config`; a non-web URL `invalid-url`.
//   Navigation failures reach the event sink the same way as refusals, so a sink that holds events loses none.
// - Back swipe: with the page scrolled to its leading edge, a swipe toward the trailing side goes to iOS 26+'s full-width
//   back swipe instead of bouncing the page (AstryxScrollEdgeRelease on the web view's scroll view).
// - Revision 9 (docs/architecture/web-storage-policy.md §2.6): the app runtime's shared-store views use the page store
//   (`AstryxPageDataStoreIdentifier`, iOS 17+), apart from the default store whose cookies are the shared
//   NSHTTPCookieStorage (the app's fetch jar): AstryxWebData's clear and policy reach the page store and never that jar.
//   Before iOS 17 the pages fall back to the default store with no page storage (logged once). A shared-store view that
//   ran with no page storage drops its store's caches when it goes (scrubPageCache).
// - Revision 7 (docs/architecture/web-storage-policy.md): `allowsPageStorage` false adds the page-storage-off script
//   (AstryxWebHardening.mm, every frame, document start: no localStorage, sessionStorage, indexedDB, caches or service
//   worker) and loads the page's URL ignoring the local cache; a change rebuilds the WKWebView (the scripts live in its
//   configuration) and reloads. Every shared-store (non-ephemeral) view reports itself to AstryxWebData while it is up
//   (made, recycled, rebuilt, deallocated), so `setPolicy({clearsWhenLastViewCloses})` can empty the runtime's store
//   after the last one.
// - Revision 8 (docs/architecture/web-bundled-origin.md): `bundleName` names a bundled folder this view's runtime
//   registered with AstryxWebBundles (AstryxWebBundleLookup; another runtime's or an unknown one loads nothing,
//   `invalid-config`), `bundlePath` the page under it (default /index.html). The WKWebView is built with the bundle's
//   scheme handler (AstryxWebBundleSchemeHandler, one per view and bundle) and the non-persistent store (a bundle view
//   is ephemeral by construction and never counts as a shared-store view); a change of bundle rebuilds it. Before the
//   first load the network-block rule list must be compiled and added, else nothing loads (fail closed). The bundle
//   origin is the home origin and the implicit pin: a web link a person taps follows externalNavigation; every other
//   main-frame navigation outside the origin is cancelled and reported `pin`. No client identity, no session cookies
//   (`invalid-config`); html, url, baseUrl, grantsOrigin, ephemeral and allowedOrigins are ignored with it.
// - Revision 10 (link menu; src/web/linkMenu.ts has the rules, AstryxWebLinkMenu reads them): `linkMenu` is the app's
//   actions as JSON. Link previews are on in every view (with them off WebKit's long-press highlight keeps UIKit's back
//   swipes from following the finger; docs/architecture/web-link-menu.md), so WebKit asks contextMenuConfigurationForElement
//   for every long-pressed link or image. While `linkMenu` holds a well-formed action (and the view is not a Preview
//   project's by the shared fail-closed rule AstryxViewBelongsToProject, read at every long press), it answers a menu of
//   the actions fitting the long-pressed link (http, https, mailto, tel, sms only), titled with the link or untitled, with
//   no preview provider: nothing loads the link's page. A chosen action sends onWebLinkMenuAction (`id`, `href`); a commit
//   on the lifted link opens nothing. Every other element (no link menu, a Preview project's view, a link no action fits,
//   an image) gets a configuration with an empty menu and no preview — never nil (WebKit's default menu and a live
//   preview) and never a configuration without an action provider (WebKit's suggested image actions). A long press on
//   text selects it.
// - Revision 13: when the page's web content process ends (webViewWebContentProcessDidTerminate:), the view reports
//   onWebContentProcessEnded (`reason` `terminated`: WebKit gives no cause; `willReload`; the page's URL) and reloads
//   only with `reloadsOnContentProcessEnd` (default YES, today's behaviour); without it the view stays empty until the
//   `reload` command, which loads the page afresh from its last source.
#import <AstryxPlatform/AstryxCapabilityGate.h>
#import <AstryxPlatform/AstryxScrollEdgeRelease.h>
#import "AstryxWebContentView.h"
#import "AstryxWebSessions.h"
#import "AstryxWebData.h"
#import <AstryxPlatform/AstryxLogRedaction.h>
#import "AstryxWebBootstrap.h"
#import "AstryxWebBundleSchemeHandler.h"
#import "AstryxWebBundles.h"
#import "AstryxWebHardening.h"
#import <AstryxPlatform/AstryxClientIdentityStore.h>
#import <AstryxPlatform/AstryxCookieRules.h>
#import <AstryxPlatform/AstryxPlatformRegistry.h>
#import <AstryxPlatform/AstryxProjectNetworking.h>
#import <AstryxPlatform/AstryxSceneWindows.h>
#import "AstryxWebLinkMenu.h"
#import "AstryxWebWarmPool.h"

#import <WebKit/WebKit.h>
#import <os/log.h>

/** The Preview project namespace this view belongs to (the Preview package's resolver in core's registry), or nil. */
static NSString *_Nullable AstryxProjectNamespaceOfView(UIView *view)
{
  AstryxNamespaceForView resolve = AstryxPlatformRegistry.shared.namespaceForView;
  return resolve != nil ? resolve(view) : nil;
}


static os_log_t AstryxWebLog(void)
{
  static os_log_t log;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    log = os_log_create("org.astryx.platform", "web");
  });
  return log;
}

// AstryxWebMessageProxy (AstryxWebWarmPool.h) breaks the retain cycle WKUserContentController keeps with its handler.

WKWebViewConfiguration *AstryxWebViewMakeConfiguration(AstryxWebMessageProxy *proxy, BOOL pageStorageOff, NSString *_Nullable applicationName)
{
  WKWebViewConfiguration *configuration = [WKWebViewConfiguration new];
  if (applicationName.length > 0) configuration.applicationNameForUserAgent = applicationName;
  configuration.preferences.javaScriptCanOpenWindowsAutomatically = NO;
  // Hardening (AstryxWebHardening.mm): WebKit's peer connection (WebRTC), media device and DNS prefetching features off,
  // where this WebKit has the switch; media plays only after a tap; capture permission is denied (UIDelegate below).
  static dispatch_once_t logged;
  NSArray<NSString *> *off = AstryxWebHardenPreferences(configuration.preferences);
  dispatch_once(&logged, ^{
    // Which layer is active: the document-start script always; WebKit's switches only when opted in and found.
    if (off.count > 0) {
      os_log_info(os_log_create("org.astryx.platform", "web"), "web view hardening applied: the script and WebKit's switches (disabled: %{public}@)", [off componentsJoinedByString:@", "]);
    } else {
      os_log_info(os_log_create("org.astryx.platform", "web"), "web view hardening applied: the document-start script only (%{public}@)", AstryxWebPrivateHardeningEnabled() ? @"no WebKit switch found" : @"AstryxWebViewPrivateHardening off");
    }
  });
  configuration.mediaTypesRequiringUserActionForPlayback = WKAudiovisualMediaTypeAll;
  configuration.dataDetectorTypes = WKDataDetectorTypeNone;
  configuration.allowsInlineMediaPlayback = YES;
  [configuration.userContentController addScriptMessageHandler:proxy name:@"astryx"];
  // First, in every frame (iframes and sandboxed ones too), before any page script: WebRTC removed, no DNS prefetching.
  WKUserScript *hardening = [[WKUserScript alloc] initWithSource:AstryxWebHardeningSource() injectionTime:WKUserScriptInjectionTimeAtDocumentStart forMainFrameOnly:NO];
  [configuration.userContentController addUserScript:hardening];
  WKUserScript *bootstrap = [[WKUserScript alloc] initWithSource:AstryxWebBootstrapSource() injectionTime:WKUserScriptInjectionTimeAtDocumentStart forMainFrameOnly:YES];
  [configuration.userContentController addUserScript:bootstrap];
  if (pageStorageOff) {
    // Revision 7: no web storage for the page, in every frame, before any page script (revision 9: always in the fallback).
    WKUserScript *storageOff = [[WKUserScript alloc] initWithSource:AstryxWebPageStorageOffSource() injectionTime:WKUserScriptInjectionTimeAtDocumentStart forMainFrameOnly:NO];
    [configuration.userContentController addUserScript:storageOff];
  }
  return configuration;
}

static NSString *_Nullable OriginOf(NSURL *_Nullable url);

@interface AstryxWebContentView () <WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler>
@end

/** The runtime namespace this view belongs to (a Preview project's), from the Preview package's resolver; nil = the app. */
static NSString *_Nullable AstryxWebViewNamespace(UIView *view)
{
  AstryxNamespaceForView resolve = AstryxPlatformRegistry.shared.namespaceForView;
  return resolve != nil ? resolve(view) : nil;
}

/** Whether a project host is alive in this process (the Preview package's answer; no Preview package, none). Main thread. */
static BOOL AstryxWebViewPreviewHostsLive(void)
{
  AstryxPreviewHostsLiveCheck live = AstryxPlatformRegistry.shared.previewHostsLive;
  return live != nil && live();
}

/**
 * Whose client identity a web view presents: its Preview project's namespace; else `app` only when the app declared the
 * app-runtime identity and no project host is alive (the standalone app); else none (the host app's own web views).
 */
static NSString *_Nullable AstryxWebViewIdentityNamespace(NSString *_Nullable projectNamespace, BOOL appRuntimeIdentity, BOOL previewHostsLive)
{
  if (projectNamespace != nil) return projectNamespace;
  if (appRuntimeIdentity && !previewHostsLive) return @"app";
  return nil;
}

/** Whether a challenge's protection space is exactly `pinOrigin` (scheme, host and port, as OriginOf writes it). */
static BOOL AstryxChallengeIsPinnedOrigin(NSURLProtectionSpace *space, NSString *_Nullable pinOrigin)
{
  if (pinOrigin == nil || space.host == nil || space.protocol == nil) return NO;
  NSURLComponents *components = [NSURLComponents new];
  components.scheme = space.protocol.lowercaseString;
  components.host = space.host;
  if (space.port > 0) components.port = @(space.port);
  return [OriginOf(components.URL) isEqualToString:pinOrigin];
}

@implementation AstryxWebContentView {
  WKWebView *_webView;
  // A swipe toward the trailing side at the page's leading edge goes to iOS 26's full-width back swipe.
  AstryxScrollEdgeRelease *_edgeRelease;
  NSString *_loadedKey;
  NSArray<NSString *> *_allowedOrigins;
  NSString *_homeOrigin;
  NSString *_colorScheme;
  double _textScale;
  double _reportedHeight;
  NSString *_dataNamespace;
  BOOL _hasWebView;
  // Embedded session (version 2).
  BOOL _ephemeral;
  BOOL _builtEphemeral;
  NSString *_pinOrigin;
  NSString *_pinPrefix;
  NSUInteger _loadGeneration;
  // User agent (version 3): the appended name is part of the WKWebView's configuration (a change rebuilds it).
  NSString *_applicationName;
  NSString *_builtApplicationName;
  NSString *_customUserAgent;
  // Revision 7.
  BOOL _allowsPageStorage;
  BOOL _builtAllowsPageStorage;
  /** The namespace this view is counted in as a shared-store view (AstryxWebData), or nil while it is not counted. */
  NSString *_countedNamespace;
  NSString *_externalNavigation;
  // Revision 4.
  BOOL _grantsOrigin;
  /** The registered session this view applied, kept for as long as `sessionId` names it (a later `remove` leaves it). */
  NSString *_appliedSessionId;
  AstryxWebSessionRecord *_appliedSession;
  /** The session id the current WKWebView was built for (an ephemeral view is rebuilt when it changes). */
  NSString *_builtSessionId;
  NSArray<NSString *> *_externalSchemes;
  // Revision 8: the bundle this view shows (nil: a web page or an HTML string), its page path, the record the runtime
  // registered (nil while unknown: nothing loads), the WKWebView's handler and the bundle it was built for.
  NSString *_bundleName;
  NSString *_bundlePath;
  AstryxWebBundleRecord *_bundleRecord;
  AstryxWebBundleSchemeHandler *_bundleHandler;
  NSString *_builtBundleName;
  // Revision 10: the link long-press menu (AstryxWebLinkMenuParse of `linkMenu`); nil — no menu (every long press gets the inert answer).
  NSDictionary *_linkMenu;
  NSString *_linkMenuSource;
  // Bumped when the menu changes or the view is recycled: a choice from a menu opened before is dropped, so it never
  // reaches the view's next owner (a recycled view is the same object serving another component).
  NSUInteger _linkMenuGeneration;
  // Revision 12 (warm pages, AstryxWebWarmPool): `warm` asks to adopt a loaded page of the bundle; a view whose session
  // would refuse the page (cookies) never adopts one. `_showsWarmPage`: the WKWebView is an adopted page whose load the
  // view has not reported yet (loadBundlePageWithCookies reports it at once instead of loading); `_warmPage` is the
  // page it adopted (its URL and the messages the page sent before), dropped once reported.
  BOOL _warm;
  BOOL _warmBlocked;
  BOOL _showsWarmPage;
  AstryxWebWarmPage *_warmPage;
  BOOL _adoptedWarmPage;
  NSUInteger _loadEvents;
  // Revision 13 (content process end): `reloadsOnContentProcessEnd` (default YES: reload as before revision 13);
  // `_contentProcessEnded`: the page's process ended and the view did not reload (the `reload` command loads the page
  // afresh from the last source below); the reports, for the hosted tests.
  BOOL _reloadsOnContentProcessEnd;
  BOOL _contentProcessEnded;
  NSString *_lastHtml;
  NSString *_lastBase;
  NSString *_lastUrl;
  NSArray<NSDictionary<NSString *, NSString *> *> *_lastCookies;
  NSMutableArray<NSDictionary *> *_contentProcessEnds;
  // The props as set (one value per prop, the contract's types); didUpdateProps derives the view's state from them.
  NSString *_pHtml;
  NSString *_pBaseUrl;
  NSString *_pUrl;
  NSArray<NSString *> *_pAllowedOrigins;
  NSString *_pColorScheme;
  double _pTextScale;
  BOOL _pScrollEnabled;
  NSString *_pLayerTypeAndroid;
  NSArray<AstryxWebViewSeamWebSessionCookie *> *_pSessionCookies;
  BOOL _pEphemeral;
  NSString *_pSessionId;
  BOOL _pGrantsOrigin;
  NSArray<NSString *> *_pAllowedExternalSchemes;
  BOOL _pNoExternalSchemes;
  BOOL _pPreventsCapture;
  BOOL _pAllowsPageStorage;
  NSString *_pPinnedOrigin;
  NSString *_pPinnedPathPrefix;
  NSString *_pBundleName;
  NSString *_pBundlePath;
  BOOL _pWarm;
  NSString *_pApplicationNameForUserAgent;
  NSString *_pUserAgent;
  NSString *_pExternalNavigation;
  NSString *_pLinkMenu;
  BOOL _pReloadsOnContentProcessEnd;
}

// AstryxWebViewHost: each prop is stored as set; didUpdateProps applies them together.
@synthesize html = _pHtml;
@synthesize baseUrl = _pBaseUrl;
@synthesize url = _pUrl;
@synthesize allowedOrigins = _pAllowedOrigins;
@synthesize colorScheme = _pColorScheme;
@synthesize textScale = _pTextScale;
@synthesize scrollEnabled = _pScrollEnabled;
@synthesize layerTypeAndroid = _pLayerTypeAndroid;
@synthesize sessionCookies = _pSessionCookies;
@synthesize ephemeral = _pEphemeral;
@synthesize sessionId = _pSessionId;
@synthesize grantsOrigin = _pGrantsOrigin;
@synthesize allowedExternalSchemes = _pAllowedExternalSchemes;
@synthesize noExternalSchemes = _pNoExternalSchemes;
@synthesize preventsCapture = _pPreventsCapture;
@synthesize allowsPageStorage = _pAllowsPageStorage;
@synthesize pinnedOrigin = _pPinnedOrigin;
@synthesize pinnedPathPrefix = _pPinnedPathPrefix;
@synthesize bundleName = _pBundleName;
@synthesize bundlePath = _pBundlePath;
@synthesize warm = _pWarm;
@synthesize applicationNameForUserAgent = _pApplicationNameForUserAgent;
@synthesize userAgent = _pUserAgent;
@synthesize externalNavigation = _pExternalNavigation;
@synthesize linkMenu = _pLinkMenu;
@synthesize reloadsOnContentProcessEnd = _pReloadsOnContentProcessEnd;
@synthesize eventSink = _eventSink;

- (instancetype)initWithFrame:(CGRect)frame
{
  if ((self = [super initWithFrame:frame])) {
    _colorScheme = @"system";
    _textScale = 1;
    _reportedHeight = -1;
    _allowsPageStorage = YES;
    _reloadsOnContentProcessEnd = YES;
    // The contract's defaults.
    _pColorScheme = @"system";
    _pTextScale = 1;
    _pScrollEnabled = YES;
    _pLayerTypeAndroid = @"software";
    _pAllowsPageStorage = YES;
    _pExternalNavigation = @"allow";
    _pReloadsOnContentProcessEnd = YES;
    _pAllowedOrigins = @[];
    _pSessionCookies = @[];
    _pAllowedExternalSchemes = @[];
    // The WKWebView comes in the first props update, once the runtime (and so the data store) is known.
  }
  return self;
}

/** The view the platform registry's runtime lookups ask about (`namespaceView`, else this view). */
- (UIView *)registryView
{
  return _namespaceView ?: self;
}

/** What `allowsPageStorage` is read as: never YES in the page store fallback (the default store is the runtime's own). */
- (BOOL)effectiveAllowsPageStorage
{
  return _allowsPageStorage && !AstryxWebPageStoreFallback(_dataNamespace, _ephemeral);
}

/**
 * Revision 9, before the WKWebView goes (rebuilt, recycled, deallocated): a shared-store view that ran with no page
 * storage drops its store's disk and memory caches — subresources still go through the store's HTTP cache with the main
 * request's cache policy ignoring it (the Android twin: LOAD_NO_CACHE writes what it loads) — so nothing of the page
 * outlives its screen. The page store (or, in the fallback, the default store) holds no cookies in those types.
 */
- (void)scrubPageCache
{
  if (!_hasWebView || _builtEphemeral || _builtAllowsPageStorage || _bundleHandler != nil) return;
  WKWebsiteDataStore *store = _webView.configuration.websiteDataStore;
  if (store == nil || !store.persistent) return;
  NSSet<NSString *> *caches = [NSSet setWithObjects:WKWebsiteDataTypeDiskCache, WKWebsiteDataTypeMemoryCache, nil];
  // The block holds the store: a removal started from dealloc is not cut short when the last WKWebView on it goes.
  [store removeDataOfTypes:caches modifiedSince:NSDate.distantPast completionHandler:^{
    (void)store;
  }];
}

- (void)makeWebView
{
  _bundleHandler = nil;
  _showsWarmPage = NO;
  if (_bundleName != nil && _bundleRecord != nil && [self adoptWarmPage]) return;
  if (_bundleName != nil && _bundleRecord != nil) {
    // Revision 8: this view's bundle, served by a handler bound to it; the store keeps nothing (a bundle view is ephemeral).
    _bundleHandler = [[AstryxWebBundleSchemeHandler alloc] initWithName:_bundleRecord.name root:_bundleRecord.root namespace:_bundleRecord.ns];
    [self watchMainDocumentStatus];
  }
  AstryxWebMessageProxy *proxy = [AstryxWebMessageProxy new];
  proxy.target = self;
  WKWebViewConfiguration *configuration = AstryxWebViewMakeConfiguration(proxy, ![self effectiveAllowsPageStorage], _applicationName);
  if (_bundleHandler != nil) [configuration setURLSchemeHandler:_bundleHandler forURLScheme:AstryxWebBundleScheme];
  if (_ephemeral) {
    // A store of this view's own that keeps nothing on disk (cookies, storage, caches end with the view).
    configuration.websiteDataStore = WKWebsiteDataStore.nonPersistentDataStore;
  } else if (_dataNamespace != nil) {
    if (@available(iOS 17.0, *)) {
      configuration.websiteDataStore = [WKWebsiteDataStore dataStoreForIdentifier:AstryxWebsiteDataStoreIdentifier(_dataNamespace)];
    } else {
      configuration.websiteDataStore = WKWebsiteDataStore.nonPersistentDataStore;
    }
  } else if (@available(iOS 17.0, *)) {
    // Revision 9 (docs/architecture/web-storage-policy.md §2.6): the app runtime's page store, apart from the default
    // store — whose cookies are the shared NSHTTPCookieStorage, the app's fetch jar, which AstryxWebData never clears.
    configuration.websiteDataStore = [WKWebsiteDataStore dataStoreForIdentifier:AstryxPageDataStoreIdentifier()];
  } else {
    // The fallback (before iOS 17): the default store, with no page storage (below) and a clear that spares its cookies.
    AstryxWebPageStoreLogFallbackOnce();
  }
  [self installWebView:[[WKWebView alloc] initWithFrame:self.bounds configuration:configuration]];
}

/** Reports a refused main document of this view's bundle (`bundlePath` naming no file) as onError, not a blank page. */
- (void)watchMainDocumentStatus
{
  __weak AstryxWebContentView *weakSelf = self;
  _bundleHandler.onMainDocumentStatus = ^(NSURL *url, NSInteger status) {
    AstryxWebContentView *strongSelf = weakSelf;
    if (strongSelf == nil) return;
    [strongSelf reportError:url.absoluteString reason:"error" message:[NSString stringWithFormat:@"The bundled page answered %ld (the folder has no such file, or the path was refused).", (long)status]];
  };
}

/**
 * Revision 12: adopts a loaded warm page of this view's bundle and page (AstryxWebWarmTake), when `warm` asks and the
 * page fits what this view would build — the app runtime's bundle with the same folder, no appended or replaced user
 * agent, page storage on (a warm page is built with the defaults) and no session cookies. The page is this view's from
 * now on: its handler reports to this view, its channel answers this view, and it goes with this view (a taken page is
 * never given back). Answers whether a page was adopted; with none ready the view builds its own as before.
 */
- (BOOL)adoptWarmPage
{
  if (!_warm || _warmBlocked || _applicationName != nil || _customUserAgent != nil || ![self effectiveAllowsPageStorage]) return NO;
  if (AstryxProjectNamespaceOfView(self.registryView) != nil) return NO;
  AstryxWebWarmPage *page = AstryxWebWarmTake(_bundleRecord, _bundlePath ?: @"/index.html");
  if (page == nil) return NO;
  _bundleHandler = page.handler;
  [self watchMainDocumentStatus];
  page.proxy.target = self;
  _warmPage = page;
  _showsWarmPage = YES;
  _adoptedWarmPage = YES;
  [self installWebView:page.webView];
  return YES;
}

/** Puts `webView` in this view: its look, the delegates, the progress observer and the edge release. */
- (void)installWebView:(WKWebView *)webView
{
  _webView = webView;
  _webView.frame = self.bounds;
  _webView.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
  _webView.opaque = NO;
  _webView.backgroundColor = UIColor.clearColor;
  _webView.scrollView.backgroundColor = UIColor.clearColor;
  // Link previews on, in every view (WebKit's default): with them off WebKit turns on its own long-press highlight
  // recognizer, which begins at touch-down and keeps UIKit's back swipes (the edge pop and the iOS 26 content pop) from
  // starting for the whole touch (docs/architecture/web-link-menu.md, "Previews and the back swipe"). WebKit then asks
  // this view for every long-pressed link or image, and contextMenuConfigurationForElement answers the app's link menu
  // where one fits and the inert configuration otherwise: never a preview, never WebKit's own menu.
  _webView.allowsLinkPreview = YES;
  _webView.navigationDelegate = self;
  _webView.UIDelegate = self;
  [_webView addObserver:self forKeyPath:@"estimatedProgress" options:NSKeyValueObservingOptionNew context:nil];
  [self addSubview:_webView];
  if (_edgeRelease == nil) {
    __weak AstryxWebContentView *weakSelf = self;
    _edgeRelease = [[AstryxScrollEdgeRelease alloc] initWithHost:self
                                                       scrollView:^UIScrollView * {
                                                         AstryxWebContentView *strongSelf = weakSelf;
                                                         return strongSelf ? strongSelf->_webView.scrollView : nil;
                                                       }];
  }
}

/**
 * A WKWebView over the data store of the runtime that mounted this view, rebuilt when that runtime, the ephemeral
 * setting (the README's embedded-sessions paragraph on `isEphemeral`), the appended user-agent name or an ephemeral
 * view's session changed.
 */
- (void)ensureWebView
{
  NSString *ns = AstryxWebViewNamespace(self.registryView);
  BOOL sameName = (_builtApplicationName ?: @"").length == (_applicationName ?: @"").length && [(_builtApplicationName ?: @"") isEqualToString:(_applicationName ?: @"")];
  // Another session in a live ephemeral view (A to B, or A to none) gets a new view and data store: ephemeral views share
  // nothing, within one view too.
  BOOL sameSession = [(_builtSessionId ?: @"") isEqualToString:(_appliedSessionId ?: @"")] || !(_ephemeral || _builtEphemeral);
  // Revision 8: the handler lives in the configuration, so another bundle (or none), or a bundle resolved since the
  // WKWebView was built without one, means a new WKWebView.
  BOOL sameBundle = [(_builtBundleName ?: @"") isEqualToString:(_bundleName ?: @"")] && (_bundleHandler != nil) == (_bundleRecord != nil);
  BOOL allowsPageStorage = _allowsPageStorage && !AstryxWebPageStoreFallback(ns, _ephemeral);
  if (_hasWebView && (ns == _dataNamespace || [ns isEqualToString:_dataNamespace]) && _builtEphemeral == _ephemeral && sameName && sameSession && sameBundle && _builtAllowsPageStorage == allowsPageStorage) {
    // A recycled view back in use counts again (prepareForRecycle took it out).
    [self setCountedAsSharedStoreView:!_builtEphemeral];
    return;
  }
  if (_hasWebView) {
    [self setCountedAsSharedStoreView:NO];
    [self scrubPageCache];
    [_webView removeObserver:self forKeyPath:@"estimatedProgress"];
    [_webView.configuration.userContentController removeScriptMessageHandlerForName:@"astryx"];
    [_webView stopLoading];
    [_webView removeFromSuperview];
  }
  _dataNamespace = ns;
  _builtEphemeral = _ephemeral;
  _builtAllowsPageStorage = allowsPageStorage;
  _builtApplicationName = [_applicationName copy];
  _builtSessionId = [_appliedSessionId copy];
  _builtBundleName = [_bundleName copy];
  [self makeWebView];
  _hasWebView = YES;
  _loadedKey = nil;
  [self setCountedAsSharedStoreView:!_builtEphemeral];
}

/**
 * Revision 7: whether this view counts as one of its runtime's shared-store web views (AstryxWebData's policy clears
 * the store after the last one). Counted while a non-ephemeral WKWebView is up and in use; taken out when it is torn
 * down, recycled or deallocated, and re-counted when a recycled view is used again.
 */
- (void)setCountedAsSharedStoreView:(BOOL)counted
{
  if (counted) {
    NSString *ns = _dataNamespace ?: @"app";
    if (_countedNamespace != nil && ![_countedNamespace isEqualToString:ns]) {
      AstryxWebDataViewClosed(_countedNamespace);
      _countedNamespace = nil;
    }
    if (_countedNamespace == nil) {
      _countedNamespace = [ns copy];
      AstryxWebDataViewOpened(ns);
    }
  } else if (_countedNamespace != nil) {
    AstryxWebDataViewClosed(_countedNamespace);
    _countedNamespace = nil;
  }
}

/** Whether `url` is under the pin (always, without one): the pinned origin, and the path prefix as whole segments. */
- (BOOL)isPinnedURL:(NSURL *)url
{
  if (_pinOrigin == nil) return YES;
  if (![OriginOf(url) isEqualToString:_pinOrigin]) return NO;
  NSString *prefix = _pinPrefix ?: @"/";
  NSString *path = url.path.length > 0 ? url.path : @"/";
  // NSURL's path drops a trailing slash; the raw path keeps it (and percent-encoding, so %2F does not count as a slash).
  NSString *raw = [NSURLComponents componentsWithURL:url resolvingAgainstBaseURL:NO].percentEncodedPath;
  if (raw.length > 0) path = raw;
  if ([prefix isEqualToString:@"/"]) return YES;
  if ([prefix hasSuffix:@"/"]) return [path hasPrefix:prefix] || [[path stringByAppendingString:@"/"] isEqualToString:prefix];
  return [path isEqualToString:prefix] || [path hasPrefix:[prefix stringByAppendingString:@"/"]];
}

/**
 * Whether the event sink delivers now (AstryxWebViewEventDelivery; a sink without the method does): the live-only
 * events go out only then. No sink, no events.
 */
- (BOOL)eventSinkDeliversNow
{
  id<AstryxWebViewEvents> sink = _eventSink;
  if (sink == nil) return NO;
  if ([sink respondsToSelector:@selector(deliversEventsNow)]) return [(id<AstryxWebViewEventDelivery>)sink deliversEventsNow];
  return YES;
}

- (void)reportBlocked:(NSURL *)url reason:(const char *)reason
{
  [_eventSink onWebNavigationBlocked:url.absoluteString ?: @"" reason:@(reason)];
}

- (void)reportBlocked:(NSURL *)url
{
  [self reportBlocked:url reason:"pin"];
}

- (void)reportError:(NSString *)url reason:(const char *)reason message:(NSString *)message
{
  [_eventSink onWebError:url ?: @"" reason:@(reason) message:message ?: @""];
}

/** A user agent or its appended name: printable ASCII (space included), no CR or LF; empty means none. */
static BOOL AstryxUserAgentText(NSString *text)
{
  for (NSUInteger i = 0; i < text.length; i++) {
    unichar c = [text characterAtIndex:i];
    if (c < 0x20 || c > 0x7E) return NO;
  }
  return YES;
}


- (void)dealloc
{
  [self setCountedAsSharedStoreView:NO];
  if (!_hasWebView) return;
  [self scrubPageCache];
  [_webView removeObserver:self forKeyPath:@"estimatedProgress"];
  [_webView.configuration.userContentController removeScriptMessageHandlerForName:@"astryx"];
}


#pragma mark Props

static NSString *_Nullable OriginOf(NSURL *_Nullable url)
{
  if (url.scheme == nil || url.host == nil) return nil;
  NSString *scheme = url.scheme.lowercaseString;
  NSString *origin = [NSString stringWithFormat:@"%@://%@", scheme, url.host.lowercaseString];
  if (url.port != nil && !(([scheme isEqualToString:@"https"] && url.port.intValue == 443) || ([scheme isEqualToString:@"http"] && url.port.intValue == 80))) {
    origin = [origin stringByAppendingFormat:@":%@", url.port];
  }
  return origin;
}

/**
 * Applies the props as one step, after every changed prop is set: the session resolves first and decides the store,
 * the pin and the cookies; a bundle forces an ephemeral store and clears `allowedOrigins`; the WKWebView is (re)built;
 * then the user agent, origins, look and the page load (once per load key) and the page's settings, in that order.
 */
- (void)didUpdateProps
{
  // Revision 4: a registered session (AstryxWebSessions) wins over the flat session props.
  NSString *sessionId = _pSessionId ?: @"";
  AstryxWebSessionRecord *session = nil;
  BOOL unknownSession = NO;
  if (sessionId.length > 0) {
    // Resolved once per `sessionId` value: a view that loaded with a session keeps it after AstryxWebSessions.remove
    // (the spec's lifecycle), so a later prop change does not blank its page.
    if (_appliedSession != nil && [sessionId isEqualToString:_appliedSessionId]) {
      session = _appliedSession;
    } else {
      session = AstryxWebSessionLookup(sessionId, AstryxWebViewNamespace(self.registryView) ?: @"app");
      unknownSession = session == nil;
    }
  }
  _appliedSessionId = sessionId;
  _appliedSession = session;
  // Revision 8: a bundled folder of this view's runtime; a bundle view is ephemeral whatever the session says.
  NSString *bundleName = _pBundleName ?: @"";
  _bundleName = bundleName.length > 0 ? bundleName : nil;
  _bundlePath = _pBundlePath ?: @"";
  if (_bundlePath.length == 0) _bundlePath = @"/index.html";
  // Resolved once per name: a live view keeps the folder it resolved (a re-registered bundle reaches views mounted
  // afterwards); a view whose runtime had not registered the bundle yet looks again on its next props update.
  if (_bundleName == nil) {
    _bundleRecord = nil;
  } else if (_bundleRecord == nil || ![_bundleRecord.name isEqualToString:_bundleName]) {
    _bundleRecord = AstryxWebBundleLookup(_bundleName, AstryxWebViewNamespace(self.registryView) ?: @"app");
  }
  _ephemeral = _bundleName != nil ? YES : session != nil ? session.ephemeral : _pEphemeral;
  _allowsPageStorage = session != nil ? session.allowsPageStorage : _pAllowsPageStorage;
  NSString *pinned = session != nil ? (session.pinnedOrigin ?: @"") : (_pPinnedOrigin ?: @"");
  // https only, as AstryxWebSessions' pin: an http pin matches nothing, so every page is outside it.
  NSURL *pinURL = pinned.length > 0 ? [NSURL URLWithString:pinned] : nil;
  _pinOrigin = pinned.length == 0 ? nil : [pinURL.scheme.lowercaseString isEqualToString:@"https"] ? OriginOf(pinURL) : @"invalid:";
  NSString *pinPrefix = session != nil ? (session.pinnedPathPrefix ?: @"") : (_pPinnedPathPrefix ?: @"");
  _pinPrefix = [pinPrefix hasPrefix:@"/"] ? pinPrefix : nil;
  _grantsOrigin = _pGrantsOrigin;
  NSMutableArray<NSString *> *schemes = [NSMutableArray array];
  for (NSString *scheme in _pAllowedExternalSchemes) [schemes addObject:scheme.lowercaseString];
  // An empty list from the caller (noExternalSchemes) is none; absent is the default.
  _externalSchemes = _pNoExternalSchemes ? @[] : _pAllowedExternalSchemes.count == 0 ? @[ @"mailto", @"tel", @"sms" ] : schemes;
  NSString *external = _pExternalNavigation ?: @"";
  _externalNavigation = [@[ @"report", @"block" ] containsObject:external] ? external : @"allow";
  NSString *appName = _pApplicationNameForUserAgent ?: @"";
  NSString *agent = _pUserAgent ?: @"";
  BOOL badName = appName.length > 0 && !AstryxUserAgentText(appName);
  BOOL badAgent = agent.length > 0 && !AstryxUserAgentText(agent);
  _applicationName = badName ? nil : (appName.length > 0 ? appName : nil);
  _customUserAgent = badAgent ? nil : (agent.length > 0 ? agent : nil);
  // Revision 10: the link menu. A Preview project's view never offers it (the security review has not admitted projects);
  // at props time a view may not be in its window yet, so the project test runs where the menu is used
  // (contextMenuConfigurationForElement), failing closed (AstryxViewBelongsToProject).
  NSString *linkMenuSource = _pLinkMenu ?: @"";
  if (![linkMenuSource isEqualToString:_linkMenuSource ?: @""]) {
    _linkMenuSource = linkMenuSource;
    _linkMenu = AstryxWebLinkMenuParse(linkMenuSource);
    _linkMenuGeneration++;
  }
  // Revision 12: adopt a warm page only where this view's page would be the same one (no session cookies to refuse).
  _warm = _pWarm;
  // Revision 13: whether a page whose content process ends is loaded again by itself (the default, as before).
  _reloadsOnContentProcessEnd = _pReloadsOnContentProcessEnd;
  _warmBlocked = (session != nil && session.cookies.count > 0) || _pSessionCookies.count > 0;
  [self ensureWebView];
  _webView.customUserAgent = _customUserAgent;
  if (badName || badAgent) {
    [self reportError:_pUrl ?: @"" reason:"invalid-config" message:@"A user agent must be printable ASCII (no line breaks); the default is kept."];
  }
  NSMutableArray<NSString *> *origins = [NSMutableArray array];
  for (NSString *origin in _pAllowedOrigins) {
    NSString *value = OriginOf([NSURL URLWithString:origin]);
    if (value) [origins addObject:value];
  }
  // Revision 8: a bundle view's only origin is its own — `allowedOrigins` is ignored with `bundleName` (the header's rule),
  // so neither the channel nor the navigation policy ever admits a listed remote origin.
  _allowedOrigins = _bundleName != nil ? @[] : origins;
  _colorScheme = _pColorScheme ?: @"";
  _textScale = _pTextScale > 0 ? _pTextScale : 1;
  _webView.scrollView.scrollEnabled = _pScrollEnabled;
  _webView.scrollView.bounces = _pScrollEnabled;
  _webView.overrideUserInterfaceStyle = [_colorScheme isEqualToString:@"dark"] ? UIUserInterfaceStyleDark : [_colorScheme isEqualToString:@"light"] ? UIUserInterfaceStyleLight : UIUserInterfaceStyleUnspecified;

  NSString *html = _pHtml ?: @"";
  NSString *base = _pBaseUrl ?: @"";
  NSString *url = _pUrl ?: @"";
  NSMutableArray<NSDictionary<NSString *, NSString *> *> *cookies = [NSMutableArray array];
  if (session != nil) {
    [cookies addObjectsFromArray:session.cookies];
  } else {
    for (AstryxWebViewSeamWebSessionCookie *cookie in _pSessionCookies) {
      NSString *path = cookie.path ?: @"";
      [cookies addObject:@{
        @"name" : cookie.name ?: @"", @"value" : cookie.value ?: @"",
        @"domain" : (cookie.domain ?: @"").lowercaseString, @"path" : path.length > 0 ? path : @"/",
      }];
    }
  }
  NSMutableString *cookieKey = [NSMutableString string];
  for (NSDictionary *cookie in cookies) [cookieKey appendFormat:@"%lu|", (unsigned long)[NSString stringWithFormat:@"%@=%@;%@;%@", cookie[@"name"], cookie[@"value"], cookie[@"domain"], cookie[@"path"]].hash];
  NSString *source = html.length > 0 ? [NSString stringWithFormat:@"html:%lu:%@:%@", (unsigned long)html.hash, base, html] : [@"url:" stringByAppendingString:url];
  NSString *key = [NSString stringWithFormat:@"%@#c:%@#p:%@%@#e:%d#u:%lu:%lu#s:%@#g:%d#ps:%d#b:%@%@", source, cookieKey, _pinOrigin ?: @"", _pinPrefix ?: @"", _ephemeral, (unsigned long)_applicationName.hash, (unsigned long)_customUserAgent.hash, sessionId, _grantsOrigin, _allowsPageStorage, _bundleName ?: @"", _bundleName != nil ? [_bundlePath stringByAppendingFormat:@"|%d", _bundleRecord != nil] : @""];
  if (![key isEqualToString:_loadedKey ?: @""]) {
    _loadedKey = key;
    _reportedHeight = -1;
    if (unknownSession) {
      // Not this runtime's session (or removed): nothing loads, rather than the page without its session.
      [_webView loadHTMLString:@"" baseURL:nil];
      [self reportError:url.length > 0 ? url : base reason:"invalid-config" message:@"The session is unknown to this runtime (AstryxWebSessions.create, then pass its id)."];
    } else {
      _contentProcessEnded = NO;
      _lastHtml = html;
      _lastBase = base;
      _lastUrl = url;
      _lastCookies = [cookies copy];
      [self loadHTML:html base:base url:url cookies:cookies];
    }
  }
  [self applySettings];
}

/**
 * Loads the page, after checking it against the pin and putting the session cookies in the view's store. The cookies
 * are HttpOnly, Secure, session and host-only (made from a Set-Cookie line for the page's own https URL), so page
 * scripts never read them and they go only to that host. Neither values nor names are logged.
 */
- (void)loadHTML:(NSString *)html base:(NSString *)base url:(NSString *)url cookies:(NSArray<NSDictionary<NSString *, NSString *> *> *)cookies
{
  NSUInteger generation = ++_loadGeneration;
  if (_bundleName != nil) {
    [self loadBundlePageWithCookies:cookies generation:generation];
    return;
  }
  NSURL *page = nil;
  NSURL *baseURL = nil;
  if (html.length > 0) {
    baseURL = base.length > 0 ? [NSURL URLWithString:base] : nil;
    // A file base would grant the page file access; only web bases count, and (revision 4) only with grantsOrigin.
    if (baseURL != nil && ![@[ @"http", @"https" ] containsObject:baseURL.scheme.lowercaseString]) baseURL = nil;
    if (!_grantsOrigin) baseURL = nil;
    _homeOrigin = OriginOf(baseURL);
    page = baseURL;
  } else if (url.length > 0) {
    NSURL *target = [NSURL URLWithString:url];
    if (target == nil || ![@[ @"http", @"https" ] containsObject:target.scheme.lowercaseString]) {
      _homeOrigin = nil;
      [self reportError:url reason:"invalid-url" message:@"Only http and https URLs load in the web view."];
      return;
    }
    _homeOrigin = OriginOf(target);
    page = target;
  } else {
    return;
  }
  if (_pinOrigin != nil && (page == nil || ![self isPinnedURL:page])) {
    [self reportError:url.length > 0 ? url : base reason:"invalid-config" message:@"The page is outside the pinned origin and path."];
    return;
  }
  NSMutableArray<NSHTTPCookie *> *made = [NSMutableArray array];
  if (cookies.count > 0 && !_ephemeral) {
    // In a shared store (the runtime's) the cookie would reach that host from every other web view of the runtime and
    // outlive this one: session cookies go only into a store of the view's own.
    [self reportError:url.length > 0 ? url : base reason:"invalid-config" message:@"Session cookies need an ephemeral web view (session.isEphemeral)."];
    return;
  }
  if (cookies.count > 0) {
    // The platform's one cookie rule (AstryxCookieRules.h): the page is https, each cookie for exactly its host, a plain
    // name, value and path, the `__Host-` prefix rule — refused as the jar would refuse it.
    NSURL *pageURL = page.host.length > 0 ? page : nil;
    for (NSDictionary<NSString *, NSString *> *cookie in cookies) {
      NSString *problem = AstryxSessionCookieCheck(pageURL, cookie[@"name"], cookie[@"value"], cookie[@"domain"], cookie[@"path"]);
      if (problem == nil && pageURL == nil) problem = @"Session cookies need an https page";
      if (problem != nil) {
        [self reportError:url.length > 0 ? url : base reason:"invalid-config" message:problem];
        return;
      }
      NSString *host = pageURL.host.lowercaseString;
      NSURL *scope = [NSURL URLWithString:[NSString stringWithFormat:@"https://%@%@", host, cookie[@"path"]]];
      NSString *line = [NSString stringWithFormat:@"%@=%@; Path=%@; Secure; HttpOnly", cookie[@"name"], cookie[@"value"], cookie[@"path"]];
      NSHTTPCookie *made1 = scope ? [NSHTTPCookie cookiesWithResponseHeaderFields:@{@"Set-Cookie" : line} forURL:scope].firstObject : nil;
      if (made1 == nil || !made1.isHTTPOnly || !made1.isSecure || [made1.domain hasPrefix:@"."]) {
        [self reportError:url.length > 0 ? url : base reason:"invalid-config" message:@"The cookie store refused a session cookie."];
        return;
      }
      [made addObject:made1];
    }
  }
  // W2b: `web-view` is in the Preview baseline; under the app's `block` override a project's page never loads.
  NSString *projectNamespace = AstryxProjectNamespaceOfView(self.registryView);
  if (projectNamespace != nil && AstryxCapabilityBlocked(@"web-view", projectNamespace)) {
    [self reportError:url.length > 0 ? url : base reason:"not-allowed" message:@"Web views are not allowed for this Preview project."];
    return;
  }
  __weak __typeof(self) weakSelf = self;
  void (^load)(void) = ^{
    __typeof(self) strongSelf = weakSelf;
    if (strongSelf == nil || strongSelf->_loadGeneration != generation) return;
    if (html.length > 0) {
      [strongSelf->_webView loadHTMLString:html baseURL:baseURL];
    } else {
      NSMutableURLRequest *request = [NSMutableURLRequest requestWithURL:page];
      // Revision 7: with page storage off the page's own load does not come from the local cache.
      if (![strongSelf effectiveAllowsPageStorage]) request.cachePolicy = NSURLRequestReloadIgnoringLocalCacheData;
      [strongSelf->_webView loadRequest:request];
    }
  };
  if (made.count == 0) {
    load();
    return;
  }
  WKHTTPCookieStore *store = _webView.configuration.websiteDataStore.httpCookieStore;
  dispatch_group_t group = dispatch_group_create();
  for (NSHTTPCookie *cookie in made) {
    dispatch_group_enter(group);
    [store setCookie:cookie completionHandler:^{
      dispatch_group_leave(group);
    }];
  }
  dispatch_group_notify(group, dispatch_get_main_queue(), load);
}

/**
 * Revision 8: loads the bundle's page. Refused with `invalid-config` when the runtime did not register the bundle, the
 * path is one the handler would refuse, or session cookies came along (no https host takes them); `not-allowed` under
 * a project's `web-view` block; `error` when the network-block rule list cannot be compiled (nothing loads without it).
 */
- (void)loadBundlePageWithCookies:(NSArray<NSDictionary<NSString *, NSString *> *> *)cookies generation:(NSUInteger)generation
{
  NSString *origin = [NSString stringWithFormat:@"%@://%@", AstryxWebBundleScheme, _bundleName];
  NSString *pageText = [origin stringByAppendingString:_bundlePath];
  _homeOrigin = nil;
  if (_bundleRecord == nil || _bundleHandler == nil) {
    [self reportError:pageText reason:"invalid-config" message:@"The bundle is unknown to this runtime (AstryxWebBundles.register, then source={{bundle}})."];
    return;
  }
  NSURL *page = [NSURL URLWithString:pageText];
  if (page == nil || ![page.host.lowercaseString isEqualToString:_bundleName] || AstryxWebBundleCheckedPath(page) == nil) {
    [self reportError:pageText reason:"invalid-config" message:@"The bundle page's path is refused (it starts with / and has no '..', '.', hidden or empty segment)."];
    return;
  }
  if (cookies.count > 0) {
    [self reportError:pageText reason:"invalid-config" message:@"Session cookies do not apply to a bundled origin (no https host takes them)."];
    return;
  }
  NSString *projectNamespace = AstryxProjectNamespaceOfView(self.registryView);
  if (projectNamespace != nil && AstryxCapabilityBlocked(@"web-view", projectNamespace)) {
    [self reportError:pageText reason:"not-allowed" message:@"Web views are not allowed for this Preview project."];
    return;
  }
  _homeOrigin = origin;
  if (_showsWarmPage && [_warmPage.page isEqual:page]) {
    // Revision 12: an adopted warm page is this page, loaded already (under the same network block): no load, and the
    // load is reported at once — then what the page said before it was adopted, in order.
    _showsWarmPage = NO;
    NSArray<NSDictionary<NSString *, id> *> *kept = [_warmPage.proxy takeKept];
    _warmPage = nil;
    [self applySettings];
    _loadEvents += 1;
    NSString *loadedURL = _webView.URL.absoluteString ?: pageText;
    NSString *title = _webView.title ?: @"";
    [_eventSink onWebLoad:loadedURL title:title];
    for (NSDictionary<NSString *, id> *message in kept) [self deliverChannelKind:message[@"kind"] data:message[@"data"] origin:message[@"origin"] isMainFrame:[message[@"isMainFrame"] boolValue]];
    return;
  }
  if (_showsWarmPage) {
    // Another page of the bundle than the adopted one: load it in this WKWebView as usual (its block is already in).
    _showsWarmPage = NO;
    _warmPage = nil;
  }
  __weak __typeof(self) weakSelf = self;
  // The network block is in place before anything loads; without it nothing loads (fail closed).
  AstryxWebBundleNetworkBlockRuleList(^(WKContentRuleList *_Nullable ruleList) {
    __typeof(self) strongSelf = weakSelf;
    if (strongSelf == nil || strongSelf->_loadGeneration != generation) return;
    if (ruleList == nil) {
      [strongSelf reportError:pageText reason:"error" message:@"The network block for the bundled origin could not be compiled; the page is not loaded."];
      return;
    }
    [strongSelf->_webView.configuration.userContentController addContentRuleList:ruleList];
    NSMutableURLRequest *request = [NSMutableURLRequest requestWithURL:page];
    request.cachePolicy = NSURLRequestReloadIgnoringLocalCacheData;
    [strongSelf->_webView loadRequest:request];
  });
}

- (void)applySettings
{
  NSString *adjust = [NSString stringWithFormat:@"%ld%%", (long)lround(_textScale * 100)];
  NSString *script = [NSString stringWithFormat:@"window.__astryxApply && window.__astryxApply({colorScheme: '%@', textAdjust: '%@'});", [_colorScheme isEqualToString:@"dark"] ? @"dark" : [_colorScheme isEqualToString:@"light"] ? @"light" : @"system", adjust];
  [_webView evaluateJavaScript:script completionHandler:nil];
}

#pragma mark Commands

- (void)postMessage:(NSString *)data
{
  NSData *json = [NSJSONSerialization dataWithJSONObject:@[ data ?: @"" ] options:0 error:nil];
  if (json == nil) return;
  NSString *array = [[NSString alloc] initWithData:json encoding:NSUTF8StringEncoding];
  NSString *literal = [array substringWithRange:NSMakeRange(1, array.length - 2)];
  // Only the page the app loaded (or an allowed origin) receives the app's messages.
  NSURL *current = _webView.URL;
  BOOL opaque = current == nil || [current.scheme.lowercaseString isEqualToString:@"about"] || [current.scheme.lowercaseString isEqualToString:@"data"];
  if (![self channelOpenForOrigin:opaque ? nil : OriginOf(current)]) return;
  [_webView evaluateJavaScript:[NSString stringWithFormat:@"window.__astryxDeliver && window.__astryxDeliver(%@);", literal] completionHandler:nil];
}

- (void)reload
{
  if (_contentProcessEnded) {
    // Revision 13: the page's process ended and the view did not reload (`reloadsOnContentProcessEnd` false): load the
    // page afresh from its source (a new content process), as the app asks after showing its own card.
    _contentProcessEnded = NO;
    _reportedHeight = -1;
    [self loadHTML:_lastHtml ?: @"" base:_lastBase ?: @"" url:_lastUrl ?: @"" cookies:_lastCookies ?: @[]];
    return;
  }
  [_webView reload];
}

#pragma mark Channel

/**
 * Whether a page of this origin may use the channel: the home origin (the URL's, or the HTML's web base), an allowed
 * origin, or, for HTML without a base, the page's own opaque origin. A page the main frame reached some other way (a
 * redirect, a script navigation) neither sends nor receives messages.
 */
- (BOOL)channelOpenForOrigin:(nullable NSString *)origin
{
  return AstryxWebChannelAccepts(YES, origin, _homeOrigin, _allowedOrigins, _homeOrigin == nil && _loadedKey.length > 0 && [_loadedKey hasPrefix:@"html:"]);
}

BOOL AstryxWebChannelAccepts(BOOL isMainFrame, NSString *_Nullable frameOrigin, NSString *_Nullable homeOrigin, NSArray<NSString *> *_Nullable allowedOrigins, BOOL opaqueHtml)
{
  if (!isMainFrame) return NO;
  if (homeOrigin == nil && opaqueHtml) return frameOrigin == nil;
  if (frameOrigin == nil) return NO;
  return [frameOrigin isEqualToString:homeOrigin ?: @""] || [allowedOrigins containsObject:frameOrigin];
}

static NSString *_Nullable OriginOfSecurityOrigin(WKSecurityOrigin *origin);

NSString *AstryxWebMessageOrigin(WKSecurityOrigin *_Nullable origin)
{
  return OriginOfSecurityOrigin(origin) ?: @"null";
}

static NSString *_Nullable OriginOfSecurityOrigin(WKSecurityOrigin *origin)
{
  if (origin == nil || origin.protocol.length == 0 || origin.host.length == 0) return nil;
  NSURLComponents *components = [NSURLComponents new];
  components.scheme = origin.protocol;
  components.host = origin.host;
  if (origin.port != 0) components.port = @(origin.port);
  return OriginOf(components.URL);
}

- (void)userContentController:(WKUserContentController *)controller didReceiveScriptMessage:(WKScriptMessage *)message
{
  if (![message.body isKindOfClass:NSDictionary.class]) return;
  // The one rule (AstryxWebChannelAccepts): the main frame of the page's own origin, nothing else — a sandboxed or
  // cross-origin frame that obtained a handle to the handler is dropped here, natively.
  if (!AstryxWebChannelAccepts(message.frameInfo.isMainFrame, OriginOfSecurityOrigin(message.frameInfo.securityOrigin), _homeOrigin, _allowedOrigins, _homeOrigin == nil && _loadedKey.length > 0 && [_loadedKey hasPrefix:@"html:"])) return;
  NSString *kind = message.body[@"kind"];
  id data = message.body[@"data"];
  NSString *text = [data isKindOfClass:NSString.class] ? data : @"";
  if (![self eventSinkDeliversNow]) return;
  if ([kind isEqualToString:@"message"]) {
    // Revision 11: who sent it — WebKit's frame info (the engine's word, never the page's); an opaque origin is "null".
    [_eventSink onWebMessage:text origin:AstryxWebMessageOrigin(message.frameInfo.securityOrigin) isMainFrame:message.frameInfo.isMainFrame];
  } else if ([kind isEqualToString:@"height"]) {
    double height = text.doubleValue;
    if (height > 0 && height != _reportedHeight) {
      _reportedHeight = height;
      [_eventSink onWebContentHeight:height];
    }
  }
}

/**
 * Revision 12: a message an adopted warm page sent before this view adopted it (kept by its proxy under the same rule:
 * the page's main frame, its own origin), delivered now in order — a sink that holds events keeps them until it delivers.
 */
- (void)deliverChannelKind:(NSString *)kind data:(NSString *)text origin:(NSString *)origin isMainFrame:(BOOL)isMainFrame
{
  if (!AstryxWebChannelAccepts(isMainFrame, [origin isEqualToString:@"null"] ? nil : origin, _homeOrigin, _allowedOrigins, NO)) return;
  if ([kind isEqualToString:@"message"]) {
    [_eventSink onWebMessage:text ?: @"" origin:origin ?: @"" isMainFrame:isMainFrame];
  } else if ([kind isEqualToString:@"height"]) {
    double height = text.doubleValue;
    if (height > 0 && height != _reportedHeight) {
      _reportedHeight = height;
      [_eventSink onWebContentHeight:height];
    }
  }
}

- (WKWebView *_Nullable)webViewForTesting
{
  return _hasWebView ? _webView : nil;
}

- (BOOL)adoptedWarmPageForTesting
{
  return _adoptedWarmPage;
}

- (NSUInteger)loadEventsForTesting
{
  return _loadEvents;
}

#pragma mark Navigation

- (BOOL)isAllowedURL:(NSURL *)url
{
  NSString *origin = OriginOf(url);
  if (origin == nil) return NO;
  return [origin isEqualToString:_homeOrigin ?: @""] || [_allowedOrigins containsObject:origin];
}

- (void)openExternal:(NSURL *)url
{
  [self openExternal:url reason:"external"];
}

/** A link leaving the view: opened (externalNavigation `allow`), reported (`report`) or dropped (`block`). */
- (void)openExternal:(NSURL *)url reason:(const char *)reason
{
  if ([_externalNavigation isEqualToString:@"report"]) {
    [self reportBlocked:url reason:reason];
    return;
  }
  if ([_externalNavigation isEqualToString:@"block"]) return;
  NSString *ns = AstryxWebViewNamespace(self.registryView) ?: _dataNamespace;
  if (ns != nil) {
    // A Preview project's page: the project's Linking gate (scheme allow-list, then the person confirms); anything else
    // is dropped. onWebOpenExternal only for a link that opened.
    __weak AstryxWebContentView *weakSelf = self;
    NSString *absolute = url.absoluteString ?: @"";
    NSString *scheme = url.scheme.lowercaseString ?: @"";
    AstryxExternalLinkHandler openLink = AstryxPlatformRegistry.shared.externalLinkHandler;
    if (openLink == nil) {
      // No Preview package to run the project's Linking gate (should not happen in a project runtime): fail closed.
      os_log_info(AstryxWebLog(), "project link dropped: no link handler");
      return;
    }
    openLink(ns, url, ^(NSString *code, NSString *message) {
      dispatch_async(dispatch_get_main_queue(), ^{
        if (code != nil) {
          os_log_info(AstryxWebLog(), "project link not opened (%{public}@): %{public}@", code, scheme);
          return;
        }
        AstryxWebContentView *strongSelf = weakSelf;
        if ([strongSelf eventSinkDeliversNow]) [strongSelf.eventSink onWebOpenExternal:absolute];
      });
    });
    return;
  }
  os_log_debug(AstryxWebLog(), "opening outside the web view: %{public}@", url.scheme);
  [UIApplication.sharedApplication openURL:url options:@{} completionHandler:nil];
  if ([self eventSinkDeliversNow]) [_eventSink onWebOpenExternal:url.absoluteString ?: @""];
}

- (void)webView:(WKWebView *)webView decidePolicyForNavigationAction:(WKNavigationAction *)action decisionHandler:(void (^)(WKNavigationActionPolicy))decisionHandler
{
  NSURL *url = action.request.URL;
  NSString *scheme = url.scheme.lowercaseString ?: @"";
  BOOL web = [scheme isEqualToString:@"http"] || [scheme isEqualToString:@"https"];
  BOOL internal = [scheme isEqualToString:@"about"] || [scheme isEqualToString:@"data"] || [scheme isEqualToString:@"blob"];
  if (_bundleName != nil) {
    // Revision 8: the bundle origin is the home origin and the pin. Its own pages load, and in-page documents in
    // subframes; a web link a person taps follows externalNavigation (opened outside, reported or dropped); a non-web
    // link a person taps follows allowedExternalSchemes; everything else (a script or redirect to another origin,
    // another bundle, a top-level about:/blob:/data: document) is cancelled and reported `pin`. Subresources never
    // reach this policy: the rule list and the handler decide those.
    if ([scheme isEqualToString:AstryxWebBundleScheme] && [url.host.lowercaseString isEqualToString:_bundleName]) {
      decisionHandler(WKNavigationActionPolicyAllow);
      return;
    }
    // In-page documents (about:, blob:, data:) load in subframes only: the main frame stays on its own origin (a
    // top-level opaque-origin page would inherit nothing of the bundle's vetting).
    if (internal && !action.targetFrame.isMainFrame) {
      decisionHandler(WKNavigationActionPolicyAllow);
      return;
    }
    decisionHandler(WKNavigationActionPolicyCancel);
    BOOL tapped = action.navigationType == WKNavigationTypeLinkActivated;
    if (tapped && web) {
      [self openExternal:url];
    } else if (tapped && !web && ![scheme isEqualToString:AstryxWebBundleScheme]) {
      if ([_externalSchemes containsObject:scheme]) [self openExternal:url];
      else [self reportBlocked:url reason:"scheme"];
    } else {
      [self reportBlocked:url];
    }
    return;
  }
  if (!web && !internal) {
    decisionHandler(WKNavigationActionPolicyCancel);
    // Only a link a person follows leaves the app: a page cannot launch other apps (or this one) by script. Revision 4:
    // only to a scheme the view allows (allowedExternalSchemes); any other is reported, never opened.
    if (action.navigationType != WKNavigationTypeLinkActivated) return;
    if (![_externalSchemes containsObject:scheme]) {
      [self reportBlocked:url reason:"scheme"];
      return;
    }
    [self openExternal:url];
    return;
  }
  // Pinned: a main-frame navigation (a link, a script, a redirect, history) outside the pin is cancelled and reported.
  if (_pinOrigin != nil && action.targetFrame.isMainFrame && !(web && [self isPinnedURL:url])) {
    decisionHandler(WKNavigationActionPolicyCancel);
    [self reportBlocked:url];
    return;
  }
  BOOL personStarted = action.navigationType == WKNavigationTypeLinkActivated || action.navigationType == WKNavigationTypeFormSubmitted;
  if (action.targetFrame.isMainFrame && personStarted && web && ![self isAllowedURL:url]) {
    decisionHandler(WKNavigationActionPolicyCancel);
    [self openExternal:url];
    return;
  }
  decisionHandler(WKNavigationActionPolicyAllow);
}

// target="_blank" and window.open: no new web view; a web URL opens in the system browser.
/** No page gets the camera or microphone (with WebRTC off there is nothing to use them for). */
- (void)webView:(WKWebView *)webView
    requestMediaCapturePermissionForOrigin:(WKSecurityOrigin *)origin
                          initiatedByFrame:(WKFrameInfo *)frame
                                      type:(WKMediaCaptureType)type
                           decisionHandler:(void (^)(WKPermissionDecision))decisionHandler API_AVAILABLE(ios(15.0))
{
  decisionHandler(WKPermissionDecisionDeny);
}

- (WKWebView *)webView:(WKWebView *)webView createWebViewWithConfiguration:(WKWebViewConfiguration *)configuration forNavigationAction:(WKNavigationAction *)action windowFeatures:(WKWindowFeatures *)features
{
  // A new window leaves the view only as a web link (defence in depth: the navigation policy already stops other schemes).
  NSURL *url = action.request.URL;
  NSString *scheme = url.scheme.lowercaseString;
  if ([scheme isEqualToString:@"https"] || [scheme isEqualToString:@"http"]) {
    [self openExternal:url reason:"newWindow"];
  } else if (url != nil) {
    [self reportBlocked:url reason:"scheme"];
  }
  return nil;
}

#pragma mark Link menu (revision 10)

/**
 * A configuration with an empty menu and no preview: UIKit lifts the element's own highlight at most and offers nothing.
 * WebKit reads a nil configuration from this delegate as "use mine" — its default link menu (Open Link, Add to Reading
 * List, Copy Link, Share…) with a live preview that loads the link's page — and a configuration without an action
 * provider still gets WebKit's suggested actions for an image (Share, Save to Photos, Copy, Copy Subject, Look Up); both
 * measured on the simulator (iOS 27.0). So every element this view does not offer the app's menu for gets this: an action
 * provider that ignores the suggestions and answers an empty menu.
 */
static UIContextMenuConfiguration *AstryxInertContextMenu(void)
{
  return [UIContextMenuConfiguration configurationWithIdentifier:nil
                                                 previewProvider:nil
                                                  actionProvider:^UIMenu *(NSArray<UIMenuElement *> *suggested) {
                                                    return [UIMenu menuWithTitle:@"" children:@[]];
                                                  }];
}

/**
 * A long-pressed element's context menu: for a link (`linkURL`) whose scheme is http, https, mailto, tel or sms, the
 * actions of `linkMenu` that fit it (AstryxWebLinkMenu), in order, titled with the link or untitled; choosing one sends
 * onWebLinkMenuAction (`id`, `href`) and opens nothing. Never a preview: the configuration's preview provider is nil, so
 * UIKit lifts the link's own highlight and nothing loads the link's page (the Swift viewer's HostedViewerBody does the
 * same). Anything else — no link menu, a Preview project's view (AstryxViewBelongsToProject: the resolver, else a project
 * window, boundary or project host — fail closed), an element that is not a link (an image), a scheme
 * outside the list, or a link no action fits — gets the inert configuration: no menu, no preview, nothing loaded.
 * Previews are on in every view (the creation path), so WebKit asks this for every long-pressed link or image.
 */
/** Whether this view may offer its link menu: one is set and the view is the app's (fail closed: AstryxViewBelongsToProject). */
- (BOOL)offersLinkMenu
{
  return _linkMenu != nil && !AstryxViewBelongsToProject(self.registryView);
}

- (NSArray<NSDictionary *> *)linkMenuActionsForURL:(NSURL *)url
{
  if (url == nil || ![self offersLinkMenu]) return @[];
  return AstryxWebLinkMenuActionsFor(_linkMenu, url.absoluteString ?: @"");
}

- (void)webView:(WKWebView *)webView contextMenuConfigurationForElement:(WKContextMenuElementInfo *)elementInfo completionHandler:(void (^)(UIContextMenuConfiguration *_Nullable))completionHandler
{
  NSDictionary *menu = _linkMenu;
  NSURL *link = elementInfo.linkURL;
  // The project test runs here too, at the long press (the real gate): a view in a project's window gets nothing.
  NSArray<NSDictionary *> *actions = [self linkMenuActionsForURL:link];
  if (actions.count == 0) {
    completionHandler(AstryxInertContextMenu());
    return;
  }
  NSString *href = link.absoluteString ?: @"";
  NSString *title = [menu[@"title"] isEqualToString:@"none"] ? @"" : href;
  __weak AstryxWebContentView *weakSelf = self;
  NSUInteger generation = _linkMenuGeneration;
  UIMenu * (^build)(NSArray<UIMenuElement *> *) = ^UIMenu *(NSArray<UIMenuElement *> *suggested) {
    NSMutableArray<UIMenuElement *> *items = [NSMutableArray arrayWithCapacity:actions.count];
    for (NSDictionary *action in actions) {
      NSString *identifier = action[@"id"];
      NSString *symbol = action[@"image"];
      // A name the catalog lacks yields nil: no image, never a wrong one.
      UIImage *image = symbol.length > 0 ? [UIImage systemImageNamed:symbol] : nil;
      UIAction *item = [UIAction actionWithTitle:action[@"title"] image:image identifier:nil handler:^(__kindof UIAction *chosen) {
        [weakSelf reportLinkMenuAction:identifier href:href generation:generation];
      }];
      if ([action[@"destructive"] boolValue]) item.attributes = UIMenuElementAttributesDestructive;
      [items addObject:item];
    }
    return [UIMenu menuWithTitle:title children:items];
  };
  UIContextMenuConfiguration *configuration = [UIContextMenuConfiguration configurationWithIdentifier:nil previewProvider:nil actionProvider:build];
  completionHandler(configuration);
}

/** A tap on the lifted link: nothing opens (the menu's actions are the only way out; a plain tap follows the link as ever). */
- (void)webView:(WKWebView *)webView contextMenuForElement:(WKContextMenuElementInfo *)elementInfo willCommitWithAnimator:(id<UIContextMenuInteractionCommitAnimating>)animator
{
  animator.preferredCommitStyle = UIContextMenuInteractionCommitStyleDismiss;
}

/** A chosen action, unless the menu it came from is gone (the view was recycled or its menu changed since it opened). */
- (void)reportLinkMenuAction:(NSString *)identifier href:(NSString *)href generation:(NSUInteger)generation
{
  if (generation != _linkMenuGeneration) return;
  [_eventSink onWebLinkMenuAction:identifier ?: @"" href:href ?: @""];
}

/**
 * A server's TLS client-certificate request: in a Preview project's web view, the project's identity bound to that host
 * (AstryxClientIdentity.bindToHosts, read through core's AstryxPlatformRegistry certificate provider; the same key and
 * chain its fetch presents). In the app's own runtime, the `app`
 * identity bound to that host — only when the app declared AstryxAppRuntimeClientIdentity (Info.plist) and no Preview
 * host is alive in the process (so a project's web view whose runtime lookup missed never gets the app's identity), and
 * only for the view's pinned origin (`session.pin`): WebKit asks for subresource and iframe loads too, so content the
 * page names on another bound host (exact hosts, AstryxIdentityHostMatches) gets nothing; a view with no pin presents
 * nothing. Otherwise none. Server trust and every
 * other challenge: the system's default handling. The data store is not affected (an ephemeral view stays ephemeral).
 */
- (void)webView:(WKWebView *)webView
    didReceiveAuthenticationChallenge:(NSURLAuthenticationChallenge *)challenge
                    completionHandler:(void (^)(NSURLSessionAuthChallengeDisposition, NSURLCredential *_Nullable))completionHandler
{
  // Revision 8: a bundle view presents no identity to anyone (its origin reaches no server; defence in depth).
  NSString *ns = _bundleName != nil ? nil : AstryxWebViewIdentityNamespace(_dataNamespace, AstryxAppRuntimeClientIdentityEnabled(), AstryxWebViewPreviewHostsLive());
  if (ns == nil || ![challenge.protectionSpace.authenticationMethod isEqualToString:NSURLAuthenticationMethodClientCertificate]) {
    completionHandler(NSURLSessionAuthChallengePerformDefaultHandling, nil);
    return;
  }
  // The app's identity: only to the pinned origin itself (never a subresource or iframe on another host); no pin, none.
  if (_dataNamespace == nil && !AstryxChallengeIsPinnedOrigin(challenge.protectionSpace, _pinOrigin)) {
    completionHandler(NSURLSessionAuthChallengePerformDefaultHandling, nil);
    return;
  }
  NSString *host = challenge.protectionSpace.host;
  // Keychain and Secure Enclave lookups off the main thread; the answer goes back on the main thread, where WebKit
  // delivered the challenge (its navigation-delegate completion handlers are not documented as thread-safe).
  dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^{
    id<AstryxClientCertificateProvider> provider = AstryxPlatformRegistry.shared.clientCertificateProvider;
    NSURLCredential *credential = [provider credentialForHost:host namespace:ns];
    dispatch_async(dispatch_get_main_queue(), ^{
      completionHandler(credential != nil ? NSURLSessionAuthChallengeUseCredential : NSURLSessionAuthChallengePerformDefaultHandling, credential);
    });
  });
}

/** A safety net for the pin: a server redirect WebKit did not ask the navigation policy about is stopped here. */
- (void)webView:(WKWebView *)webView didReceiveServerRedirectForProvisionalNavigation:(WKNavigation *)navigation
{
  NSURL *url = webView.URL;
  if (_pinOrigin != nil && url != nil && ![self isPinnedURL:url]) {
    [webView stopLoading];
    [self reportBlocked:url];
  }
}

- (void)webView:(WKWebView *)webView didStartProvisionalNavigation:(WKNavigation *)navigation
{
  if ([self eventSinkDeliversNow]) [_eventSink onWebLoadStart:webView.URL.absoluteString ?: @""];
}

- (void)webView:(WKWebView *)webView didFinishNavigation:(WKNavigation *)navigation
{
  [self applySettings];
  _loadEvents += 1;
  if ([self eventSinkDeliversNow]) [_eventSink onWebLoad:webView.URL.absoluteString ?: @"" title:webView.title ?: @""];
}

static NSString *ReasonFor(NSError *error)
{
  if ([error.domain isEqualToString:NSURLErrorDomain]) {
    switch (error.code) {
      case NSURLErrorNotConnectedToInternet:
      case NSURLErrorNetworkConnectionLost:
      case NSURLErrorCannotFindHost:
      case NSURLErrorCannotConnectToHost:
      case NSURLErrorDNSLookupFailed:
        return @"offline";
      case NSURLErrorTimedOut:
        return @"timeout";
      case NSURLErrorSecureConnectionFailed:
      case NSURLErrorServerCertificateHasBadDate:
      case NSURLErrorServerCertificateUntrusted:
      case NSURLErrorServerCertificateHasUnknownRoot:
      case NSURLErrorServerCertificateNotYetValid:
        return @"ssl";
      default:
        break;
    }
  }
  return @"error";
}

- (void)failNavigation:(NSError *)error
{
  // A cancelled load (a new load, a link opened outside) and a load the policy stopped are not failures.
  if ([error.domain isEqualToString:NSURLErrorDomain] && error.code == NSURLErrorCancelled) return;
  if ([error.domain isEqualToString:WKErrorDomain] && error.code == 102) return;
  NSString *url = error.userInfo[NSURLErrorFailingURLStringErrorKey] ?: _webView.URL.absoluteString ?: @"";
  [self reportError:url reason:ReasonFor(error).UTF8String message:AstryxResultText(error.localizedDescription ?: @"")];
}

- (void)webView:(WKWebView *)webView didFailProvisionalNavigation:(WKNavigation *)navigation withError:(NSError *)error
{
  [self failNavigation:error];
}

- (void)webView:(WKWebView *)webView didFailNavigation:(WKNavigation *)navigation withError:(NSError *)error
{
  [self failNavigation:error];
}

// Revision 13: the web content process ended (memory pressure in practice: a page too large to show; WebKit gives no
// cause, so the reason is `terminated`). Reported as onWebContentProcessEnded; the view loads the page again only with
// `reloadsOnContentProcessEnd` (the default, as before revision 13), else it stays empty until the `reload` command.
- (void)webViewWebContentProcessDidTerminate:(WKWebView *)webView
{
  if (webView != _webView) return;
  BOOL reloads = _reloadsOnContentProcessEnd;
  NSString *url = webView.URL.absoluteString ?: (_lastUrl.length > 0 ? _lastUrl : @"");
  os_log_info(AstryxWebLog(), "web content process ended; %{public}s", reloads ? "reloading" : "waiting for the app");
  [self reportContentProcessEnded:url reason:"terminated" willReload:reloads];
  if (reloads) {
    [webView reload];
  } else {
    _contentProcessEnded = YES;
  }
}

- (void)reportContentProcessEnded:(NSString *)url reason:(const char *)reason willReload:(BOOL)willReload
{
  if (_contentProcessEnds == nil) _contentProcessEnds = [NSMutableArray array];
  [_contentProcessEnds addObject:@{@"url" : url ?: @"", @"reason" : @(reason), @"willReload" : @(willReload)}];
  [_eventSink onWebContentProcessEnded:url ?: @"" reason:@(reason) willReload:willReload];
}

- (void)endContentProcessForTesting
{
  if (_webView != nil) [self webViewWebContentProcessDidTerminate:_webView];
}

- (NSArray<NSDictionary *> *)contentProcessEndsForTesting
{
  return [_contentProcessEnds copy] ?: @[];
}

- (void)observeValueForKeyPath:(NSString *)keyPath ofObject:(id)object change:(NSDictionary *)change context:(void *)context
{
  if (![keyPath isEqualToString:@"estimatedProgress"]) return;
  if ([self eventSinkDeliversNow]) [_eventSink onWebProgress:_webView.estimatedProgress];
}

- (void)prepareForReuse
{
  // A recycled view's screen is gone: it no longer counts as a live shared-store view (counted again when reused), and a
  // storage-less page's cache goes with its screen (revision 9).
  [self setCountedAsSharedStoreView:NO];
  [self scrubPageCache];
  // Revision 8: no longer a bundle view, before the blank page below (an about:blank main-frame load the bundle policy would refuse).
  _bundleName = nil;
  _bundlePath = nil;
  _bundleRecord = nil;
  [_webView stopLoading];
  [_webView loadHTMLString:@"" baseURL:nil];
  _loadedKey = nil;
  _appliedSessionId = nil;
  _appliedSession = nil;
  _builtSessionId = nil;
  _loadGeneration++;
  if (_builtEphemeral) {
    // A recycled view never hands its throwaway store (and its cookies) to the next use: a new one is made.
    [_webView removeObserver:self forKeyPath:@"estimatedProgress"];
    [_webView.configuration.userContentController removeScriptMessageHandlerForName:@"astryx"];
    [_webView removeFromSuperview];
    _webView = nil;
    _hasWebView = NO;
    _bundleHandler = nil;
    _builtBundleName = nil;
  }
  _homeOrigin = nil;
  _reportedHeight = -1;
  // Revision 12: an adopted page went with the recycled bundle view's WKWebView above (bundle views are ephemeral):
  // it is never shown again, by this view or any other.
  _showsWarmPage = NO;
  _warmPage = nil;
  _adoptedWarmPage = NO;
  _warm = NO;
  // Revision 13: the next use starts with the default and nothing ended.
  _reloadsOnContentProcessEnd = YES;
  _contentProcessEnded = NO;
  _lastHtml = nil;
  _lastBase = nil;
  _lastUrl = nil;
  _lastCookies = nil;
  _contentProcessEnds = nil;
  // Revision 10: the next use sets its own menu (or none); a menu still open drops its choice.
  _linkMenu = nil;
  _linkMenuSource = nil;
  _linkMenuGeneration++;
}

@end
