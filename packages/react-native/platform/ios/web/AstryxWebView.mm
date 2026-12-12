// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxWebView: React Native's component view of the Astryx web view (src/specs/AstryxWebViewNativeComponent.ts has the
// contract). The behaviour lives in the engine-neutral AstryxWebContentView (AstryxWebContentView.mm describes it); this
// view keeps React Native's glue:
// - It makes the content view (filling it), names itself as the view the platform registry knows the content view by
//   (`namespaceView`: the Preview package's resolver finds component views by registry membership) and follows its
//   layout direction.
// - Props: each update writes the props that changed since the last one through AstryxWebViewHost, in the spec's
//   order, then calls didUpdateProps once.
// - Events (AstryxWebViewFabricEvents, the content view's event sink): Fabric applies an inserted or recycled view's
//   first props before it attaches the event emitter, so events raised before that are held in order and sent once it is
//   attached; the sink answers `deliversEventsNow` (AstryxWebViewEventDelivery), so the live-only events (load start,
//   progress, a page's messages and heights, a link opened outside) are sent only while the emitter is attached; a
//   recycled view drops what it held.
// - Commands: `postMessage` and `reload` go to the content view.
#import "AstryxWebView.h"

#import <React/RCTConversions.h>
#import <WebKit/WebKit.h>
#import <react/renderer/components/AstryxPlatformSpec/ComponentDescriptors.h>
#import <react/renderer/components/AstryxPlatformSpec/EventEmitters.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>
#import <react/renderer/components/AstryxPlatformSpec/RCTComponentViewHelpers.h>

using namespace facebook::react;

/**
 * React Native's AstryxWebViewEvents: each event goes to the view's Fabric event emitter with the same payload. Until
 * Fabric attaches the emitter (it applies an inserted or recycled view's first props before it does), events are held
 * in order and sent when it is attached; a recycled view drops what it held (detach).
 */
@interface AstryxWebViewFabricEvents : NSObject <AstryxWebViewEvents, AstryxWebViewEventDelivery>
- (void)attach:(const facebook::react::EventEmitter::Shared &)eventEmitter;
- (void)detach;
@end

@implementation AstryxWebViewFabricEvents {
  std::shared_ptr<const AstryxWebViewEventEmitter> _emitter;
  NSMutableArray<void (^)(const AstryxWebViewEventEmitter &)> *_pending;
}

- (void)attach:(const facebook::react::EventEmitter::Shared &)eventEmitter
{
  _emitter = std::static_pointer_cast<const AstryxWebViewEventEmitter>(eventEmitter);
  if (!_emitter || _pending.count == 0) return;
  NSArray *pending = _pending;
  _pending = nil;
  for (void (^send)(const AstryxWebViewEventEmitter &) in pending) send(*_emitter);
}

- (void)detach
{
  _emitter.reset();
  _pending = nil;
}

- (BOOL)deliversEventsNow
{
  return _emitter != nullptr;
}

- (void)send:(void (^)(const AstryxWebViewEventEmitter &))send
{
  if (_emitter) {
    send(*_emitter);
    return;
  }
  if (_pending == nil) _pending = [NSMutableArray array];
  [_pending addObject:[send copy]];
}

- (void)onWebLoadStart:(NSString *)url
{
  std::string u = RCTStringFromNSString(url);
  [self send:^(const AstryxWebViewEventEmitter &emitter) {
    emitter.onWebLoadStart(AstryxWebViewEventEmitter::OnWebLoadStart{.url = u});
  }];
}

- (void)onWebLoad:(NSString *)url title:(NSString *)title
{
  std::string u = RCTStringFromNSString(url);
  std::string t = RCTStringFromNSString(title);
  [self send:^(const AstryxWebViewEventEmitter &emitter) {
    emitter.onWebLoad(AstryxWebViewEventEmitter::OnWebLoad{.url = u, .title = t});
  }];
}

- (void)onWebError:(NSString *)url reason:(NSString *)reason message:(NSString *)message
{
  std::string u = RCTStringFromNSString(url);
  std::string r = RCTStringFromNSString(reason);
  std::string m = RCTStringFromNSString(message);
  [self send:^(const AstryxWebViewEventEmitter &emitter) {
    emitter.onWebError(AstryxWebViewEventEmitter::OnWebError{.url = u, .reason = r, .message = m});
  }];
}

- (void)onWebProgress:(double)progress
{
  [self send:^(const AstryxWebViewEventEmitter &emitter) {
    emitter.onWebProgress(AstryxWebViewEventEmitter::OnWebProgress{.progress = progress});
  }];
}

- (void)onWebContentHeight:(double)height
{
  [self send:^(const AstryxWebViewEventEmitter &emitter) {
    emitter.onWebContentHeight(AstryxWebViewEventEmitter::OnWebContentHeight{.height = height});
  }];
}

- (void)onWebMessage:(NSString *)data origin:(NSString *)origin isMainFrame:(BOOL)isMainFrame
{
  std::string d = RCTStringFromNSString(data);
  std::string o = RCTStringFromNSString(origin);
  bool mainFrame = isMainFrame;
  [self send:^(const AstryxWebViewEventEmitter &emitter) {
    emitter.onWebMessage(AstryxWebViewEventEmitter::OnWebMessage{.data = d, .origin = o, .isMainFrame = mainFrame});
  }];
}

- (void)onWebOpenExternal:(NSString *)url
{
  std::string u = RCTStringFromNSString(url);
  [self send:^(const AstryxWebViewEventEmitter &emitter) {
    emitter.onWebOpenExternal(AstryxWebViewEventEmitter::OnWebOpenExternal{.url = u});
  }];
}

- (void)onWebNavigationBlocked:(NSString *)url reason:(NSString *)reason
{
  std::string u = RCTStringFromNSString(url);
  std::string r = RCTStringFromNSString(reason);
  [self send:^(const AstryxWebViewEventEmitter &emitter) {
    emitter.onWebNavigationBlocked(AstryxWebViewEventEmitter::OnWebNavigationBlocked{.url = u, .reason = r});
  }];
}

- (void)onWebLinkMenuAction:(NSString *)idValue href:(NSString *)href
{
  std::string i = RCTStringFromNSString(idValue);
  std::string h = RCTStringFromNSString(href);
  [self send:^(const AstryxWebViewEventEmitter &emitter) {
    emitter.onWebLinkMenuAction(AstryxWebViewEventEmitter::OnWebLinkMenuAction{.id = i, .href = h});
  }];
}

- (void)onWebContentProcessEnded:(NSString *)url reason:(NSString *)reason willReload:(BOOL)willReload
{
  std::string u = RCTStringFromNSString(url);
  std::string r = RCTStringFromNSString(reason);
  bool again = willReload;
  [self send:^(const AstryxWebViewEventEmitter &emitter) {
    emitter.onWebContentProcessEnded(AstryxWebViewEventEmitter::OnWebContentProcessEnded{.url = u, .reason = r, .willReload = again});
  }];
}

@end

@interface AstryxWebView () <RCTAstryxWebViewViewProtocol>
@end

@implementation AstryxWebView {
  AstryxWebContentView *_contentWebView;
  // The content view's event sink: forwards to the event emitter, holding events raised before Fabric attaches it (the
  // first props update of an inserted or recycled view) until it is set (updateEventEmitter:).
  AstryxWebViewFabricEvents *_fabricEvents;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxWebViewComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const AstryxWebViewProps>();
    _props = defaultProps;
    _fabricEvents = [AstryxWebViewFabricEvents new];
    _contentWebView = [[AstryxWebContentView alloc] initWithFrame:self.bounds];
    _contentWebView.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    _contentWebView.namespaceView = self;
    _contentWebView.eventSink = _fabricEvents;
    [self addSubview:_contentWebView];
    // The WKWebView comes in the first props update, once the runtime (and so the data store) is known.
  }
  return self;
}

- (AstryxWebContentView *)contentWebView
{
  return _contentWebView;
}

/** React Native sets the layout direction on the component view; the content view (its back swipe) reads the same one. */
- (void)setSemanticContentAttribute:(UISemanticContentAttribute)attribute
{
  [super setSemanticContentAttribute:attribute];
  _contentWebView.semanticContentAttribute = attribute;
}

- (void)updateEventEmitter:(const facebook::react::EventEmitter::Shared &)eventEmitter
{
  [super updateEventEmitter:eventEmitter];
  [_fabricEvents attach:eventEmitter];
}

static BOOL AstryxSameString(NSString *_Nullable a, NSString *_Nullable b)
{
  return a == b || [a isEqualToString:b];
}

static NSArray<NSString *> *AstryxStrings(const std::vector<std::string> &values)
{
  NSMutableArray<NSString *> *out = [NSMutableArray arrayWithCapacity:values.size()];
  for (const auto &value : values) [out addObject:RCTNSStringFromString(value)];
  return out;
}

static BOOL AstryxSameCookies(NSArray<AstryxWebViewSeamWebSessionCookie *> *a, NSArray<AstryxWebViewSeamWebSessionCookie *> *b)
{
  if (a.count != b.count) return NO;
  for (NSUInteger i = 0; i < a.count; i++) {
    AstryxWebViewSeamWebSessionCookie *x = a[i], *y = b[i];
    if (!AstryxSameString(x.name, y.name) || !AstryxSameString(x.value, y.value) || !AstryxSameString(x.domain, y.domain) || !AstryxSameString(x.path, y.path)) return NO;
  }
  return YES;
}

/** Writes each prop whose value differs from the host's through AstryxWebViewHost, in the spec's order. */
- (void)writeChangedProps:(const AstryxWebViewProps &)next
{
  id<AstryxWebViewHost> host = _contentWebView;
  NSString *html = RCTNSStringFromStringNilIfEmpty(next.html);
  if (!AstryxSameString(html, host.html)) host.html = html;
  NSString *baseUrl = RCTNSStringFromStringNilIfEmpty(next.baseUrl);
  if (!AstryxSameString(baseUrl, host.baseUrl)) host.baseUrl = baseUrl;
  NSString *url = RCTNSStringFromStringNilIfEmpty(next.url);
  if (!AstryxSameString(url, host.url)) host.url = url;
  NSArray<NSString *> *allowedOrigins = AstryxStrings(next.allowedOrigins);
  if (![allowedOrigins isEqualToArray:host.allowedOrigins]) host.allowedOrigins = allowedOrigins;
  NSString *colorScheme = RCTNSStringFromString(next.colorScheme);
  if (!AstryxSameString(colorScheme, host.colorScheme)) host.colorScheme = colorScheme;
  if (next.textScale != host.textScale) host.textScale = next.textScale;
  if ((BOOL)next.scrollEnabled != host.scrollEnabled) host.scrollEnabled = next.scrollEnabled;
  NSString *layerTypeAndroid = RCTNSStringFromString(next.layerTypeAndroid);
  if (!AstryxSameString(layerTypeAndroid, host.layerTypeAndroid)) host.layerTypeAndroid = layerTypeAndroid;
  NSMutableArray<AstryxWebViewSeamWebSessionCookie *> *cookies = [NSMutableArray arrayWithCapacity:next.sessionCookies.size()];
  for (const auto &cookie : next.sessionCookies) {
    [cookies addObject:[[AstryxWebViewSeamWebSessionCookie alloc] initWithName:RCTNSStringFromString(cookie.name) value:RCTNSStringFromString(cookie.value) domain:RCTNSStringFromString(cookie.domain) path:RCTNSStringFromStringNilIfEmpty(cookie.path)]];
  }
  if (!AstryxSameCookies(cookies, host.sessionCookies)) host.sessionCookies = cookies;
  if ((BOOL)next.ephemeral != host.ephemeral) host.ephemeral = next.ephemeral;
  NSString *sessionId = RCTNSStringFromStringNilIfEmpty(next.sessionId);
  if (!AstryxSameString(sessionId, host.sessionId)) host.sessionId = sessionId;
  if ((BOOL)next.grantsOrigin != host.grantsOrigin) host.grantsOrigin = next.grantsOrigin;
  NSArray<NSString *> *allowedExternalSchemes = AstryxStrings(next.allowedExternalSchemes);
  if (![allowedExternalSchemes isEqualToArray:host.allowedExternalSchemes]) host.allowedExternalSchemes = allowedExternalSchemes;
  if ((BOOL)next.noExternalSchemes != host.noExternalSchemes) host.noExternalSchemes = next.noExternalSchemes;
  if ((BOOL)next.preventsCapture != host.preventsCapture) host.preventsCapture = next.preventsCapture;
  if ((BOOL)next.allowsPageStorage != host.allowsPageStorage) host.allowsPageStorage = next.allowsPageStorage;
  NSString *pinnedOrigin = RCTNSStringFromStringNilIfEmpty(next.pinnedOrigin);
  if (!AstryxSameString(pinnedOrigin, host.pinnedOrigin)) host.pinnedOrigin = pinnedOrigin;
  NSString *pinnedPathPrefix = RCTNSStringFromStringNilIfEmpty(next.pinnedPathPrefix);
  if (!AstryxSameString(pinnedPathPrefix, host.pinnedPathPrefix)) host.pinnedPathPrefix = pinnedPathPrefix;
  NSString *bundleName = RCTNSStringFromStringNilIfEmpty(next.bundleName);
  if (!AstryxSameString(bundleName, host.bundleName)) host.bundleName = bundleName;
  NSString *bundlePath = RCTNSStringFromStringNilIfEmpty(next.bundlePath);
  if (!AstryxSameString(bundlePath, host.bundlePath)) host.bundlePath = bundlePath;
  if ((BOOL)next.warm != host.warm) host.warm = next.warm;
  NSString *appName = RCTNSStringFromStringNilIfEmpty(next.applicationNameForUserAgent);
  if (!AstryxSameString(appName, host.applicationNameForUserAgent)) host.applicationNameForUserAgent = appName;
  NSString *userAgent = RCTNSStringFromStringNilIfEmpty(next.userAgent);
  if (!AstryxSameString(userAgent, host.userAgent)) host.userAgent = userAgent;
  NSString *externalNavigation = RCTNSStringFromString(next.externalNavigation);
  if (!AstryxSameString(externalNavigation, host.externalNavigation)) host.externalNavigation = externalNavigation;
  NSString *linkMenu = RCTNSStringFromStringNilIfEmpty(next.linkMenu);
  if (!AstryxSameString(linkMenu, host.linkMenu)) host.linkMenu = linkMenu;
  if ((BOOL)next.reloadsOnContentProcessEnd != host.reloadsOnContentProcessEnd) host.reloadsOnContentProcessEnd = next.reloadsOnContentProcessEnd;
}

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps
{
  [super updateProps:props oldProps:oldProps];
  const auto &next = *std::static_pointer_cast<const AstryxWebViewProps>(props);
  [self writeChangedProps:next];
  [_contentWebView didUpdateProps];
}

#pragma mark Commands

- (void)handleCommand:(const NSString *)commandName args:(const NSArray *)args
{
  RCTAstryxWebViewHandleCommand(self, commandName, args);
}

- (void)postMessage:(NSString *)data
{
  [_contentWebView postMessage:data];
}

- (void)reload
{
  [_contentWebView reload];
}

- (void)prepareForRecycle
{
  [super prepareForRecycle];
  [_contentWebView prepareForReuse];
  // Fabric took the event emitter away (super); what the forwarder still held was for the previous user.
  [_fabricEvents detach];
}

#pragma mark Testing

- (NSArray<NSDictionary *> *)linkMenuActionsForURL:(NSURL *)url
{
  return [_contentWebView linkMenuActionsForURL:url];
}

- (WKWebView *_Nullable)webViewForTesting
{
  return [_contentWebView webViewForTesting];
}

/** The WKWebView shown (the `webView` key the tests read). */
- (WKWebView *_Nullable)webView
{
  return [_contentWebView webViewForTesting];
}

- (BOOL)adoptedWarmPageForTesting
{
  return [_contentWebView adoptedWarmPageForTesting];
}

- (NSUInteger)loadEventsForTesting
{
  return [_contentWebView loadEventsForTesting];
}

- (void)endContentProcessForTesting
{
  [_contentWebView endContentProcessForTesting];
}

- (NSArray<NSDictionary *> *)contentProcessEndsForTesting
{
  return [_contentWebView contentProcessEndsForTesting];
}

@end
