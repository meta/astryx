// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxStackHostView: Astryx's iOS stack, React Native's half (the navigation design §3.2, host contract §3.6). The
// stack's UIKit work — its navigation controller, containment, reconcile, gestures, events and chrome style — is
// AstryxStackHostSurfaceView's (no React Native types), which fills this view.
//
// Props: each update writes the props that changed since the surface's values through the seam (AstryxStackHostHost),
// in spec order, then calls didUpdateProps once. Events: the seam's go to the Fabric event emitter.
// Children: each React child is an AstryxStackScreenView; its surface joins the host's screens (React's order), and the
// child is not added as a subview (the stack holds the screen's controller). After every mount transaction the surface
// reconciles (RCTMountingTransactionObserving). A back swipe that begins cancels React Native's touch: the surface asks
// this view (AstryxStackHostEngine).
#import "AstryxStackHostView.h"
#import "AstryxScrollOffsetSync.h"
#import "AstryxStackHostSurfaceView.h"
#import "AstryxStackScreenView.h"
#import "AstryxStackScreenSurfaceView.h"

#import <React/RCTConversions.h>
#import <React/RCTMountingTransactionObserving.h>
#import <react/renderer/components/AstryxPlatformSpec/ComponentDescriptors.h>
#import <react/renderer/components/AstryxPlatformSpec/EventEmitters.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>
#import <react/renderer/components/AstryxPlatformSpec/RCTComponentViewHelpers.h>
#import <os/log.h>

#include <string>
#include <vector>

using namespace facebook::react;

static os_log_t AstryxStackLog(void)
{
  static os_log_t log;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    log = os_log_create("org.astryx.platform", "stack");
  });
  return log;
}

// Codegen's enum and the seam's both list the spec's cases in order from 0: a case converts by value.
static_assert((int)AstryxStackHostColorScheme::Dark == AstryxStackHostSeamColorSchemeDark, "colorScheme cases");

/** React Native's side of the seam's events: forwards each to the host's Fabric event emitter. */
@interface AstryxStackHostFabricEvents : NSObject <AstryxStackHostEvents>
- (instancetype)initWithHost:(AstryxStackHostView *)host;
@end

@interface AstryxStackHostView () <RCTMountingTransactionObserving, AstryxStackHostEngine>
- (std::shared_ptr<const facebook::react::AstryxStackHostEventEmitter>)hostEmitter;
@end

@implementation AstryxStackHostView {
  AstryxStackHostSurfaceView *_surface;
  /** React Native's event forwarder (the surface's sink is weak). */
  AstryxStackHostFabricEvents *_fabricEvents;
  /** Mount-transaction timing (debug log only): when the current transaction started mounting (wall clock). */
  CFAbsoluteTime _mountStart;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxStackHostComponentDescriptor>();
}

+ (BOOL)shouldBeRecycled
{
  return NO;
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if ((self = [super initWithFrame:frame])) {
    _props = AstryxStackHostShadowNode::defaultSharedProps();
    _surface = [[AstryxStackHostSurfaceView alloc] initWithFrame:self.bounds];
    _surface.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    _fabricEvents = [[AstryxStackHostFabricEvents alloc] initWithHost:self];
    _surface.eventSink = _fabricEvents;
    _surface.engine = self;
    [self addSubview:_surface];
  }
  return self;
}

- (AstryxStackHostSurfaceView *)surface
{
  return _surface;
}

- (std::shared_ptr<const AstryxStackHostEventEmitter>)hostEmitter
{
  if (!_eventEmitter) return nullptr;
  return std::static_pointer_cast<const AstryxStackHostEventEmitter>(_eventEmitter);
}

- (void)layoutSubviews
{
  [super layoutSubviews];
  if (!CGRectEqualToRect(_surface.frame, self.bounds)) _surface.frame = self.bounds;
}

#pragma mark Props

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps
{
  const auto &next = static_cast<const AstryxStackHostProps &>(*props);
  [super updateProps:props oldProps:oldProps];
  // Every prop goes through the seam (AstryxStackHostHost), changed ones only, in spec order; didUpdateProps applies them.
  AstryxStackHostSurfaceView *surface = _surface;
  NSString *navigatorKey = RCTNSStringFromString(next.navigatorKey);
  if (![navigatorKey isEqualToString:surface.navigatorKey ?: @""]) surface.navigatorKey = navigatorKey;
  if ((BOOL)next.canPop != surface.canPop) surface.canPop = next.canPop;
  if ((BOOL)next.swipeEnabled != surface.swipeEnabled) surface.swipeEnabled = next.swipeEnabled;
  if ((BOOL)next.backEnabled != surface.backEnabled) surface.backEnabled = next.backEnabled;
  if ((BOOL)next.popToRootEnabled != surface.popToRootEnabled) surface.popToRootEnabled = next.popToRootEnabled;
  AstryxStackHostSeamColorScheme scheme = (AstryxStackHostSeamColorScheme)next.colorScheme;
  if (scheme != surface.colorScheme) surface.colorScheme = scheme;
  if ((double)next.estimatedWidth != surface.estimatedWidth) surface.estimatedWidth = next.estimatedWidth;
  if ((double)next.estimatedHeight != surface.estimatedHeight) surface.estimatedHeight = next.estimatedHeight;
  [surface didUpdateProps];
}

#pragma mark Children

- (void)mountChildComponentView:(UIView<RCTComponentViewProtocol> *)childComponentView index:(NSInteger)index
{
  if (![childComponentView isKindOfClass:AstryxStackScreenView.class]) {
    os_log_error(AstryxStackLog(), "only AstryxStackScreen children are supported; got %{public}@", NSStringFromClass(childComponentView.class));
    return;
  }
  [_surface insertScreen:((AstryxStackScreenView *)childComponentView).surface atIndex:(NSUInteger)MAX((NSInteger)0, index)];
}

- (void)unmountChildComponentView:(UIView<RCTComponentViewProtocol> *)childComponentView index:(NSInteger)index
{
  if (![childComponentView isKindOfClass:AstryxStackScreenView.class]) return;
  [_surface removeScreen:((AstryxStackScreenView *)childComponentView).surface];
}

#pragma mark RCTMountingTransactionObserving

- (void)mountingTransactionWillMount:(const MountingTransaction &)transaction
               withSurfaceTelemetry:(const SurfaceTelemetry &)surfaceTelemetry
{
  if (os_log_type_enabled(AstryxStackLog(), OS_LOG_TYPE_DEBUG)) _mountStart = CFAbsoluteTimeGetCurrent();
}

- (void)mountingTransactionDidMount:(const MountingTransaction &)transaction
               withSurfaceTelemetry:(const SurfaceTelemetry &)surfaceTelemetry
{
  if (_mountStart != 0) [self logMountOf:transaction];
  [_surface contentDidChange];
  // A reused scroll view whose drawn offset never reached Fabric (AstryxScrollOffsetSync.h).
  AstryxReportStaleInsertedScrollOffsets(transaction, self);
}

/**
 * Debug log (only with debug logging on), tagged with the navigator key (every stack host on the surface observes the
 * same transaction, so nested and tab stacks each log it): a mount transaction of the surface with at least
 * `AstryxMountLogThreshold` mutations, by kind, and how long the main thread took to apply it — the measurement for
 * inactive screens (how many views a push or pop creates and removes, and at what cost).
 */
- (void)logMountOf:(const MountingTransaction &)transaction
{
  static const size_t AstryxMountLogThreshold = 50;
  CFAbsoluteTime start = _mountStart;
  _mountStart = 0;
  const auto &mutations = transaction.getMutations();
  if (mutations.size() < AstryxMountLogThreshold) return;
  size_t create = 0, remove = 0, del = 0, insert = 0, update = 0;
  for (const auto &mutation : mutations) {
    switch (mutation.type) {
      case ShadowViewMutation::Create: create++; break;
      case ShadowViewMutation::Delete: del++; break;
      case ShadowViewMutation::Insert: insert++; break;
      case ShadowViewMutation::Remove: remove++; break;
      case ShadowViewMutation::Update: update++; break;
      default: break;
    }
  }
  double ms = (CFAbsoluteTimeGetCurrent() - start) * 1000.0;
  os_log_debug(AstryxStackLog(), "mount (%{public}s): %zu mutations (create %zu, insert %zu, update %zu, remove %zu, delete %zu) in %.1f ms",
               (_surface.navigatorKey ?: @"").UTF8String, mutations.size(), create, insert, update, remove, del, ms);
}

#pragma mark AstryxStackHostEngine

/**
 * A back swipe that begins cancels React Native's touch (as a scroll view's drag does), so a press under the finger does
 * not fire: React's surface touch handler, an ancestor's recognizer, cannot be prevented by recognizers inside the
 * surface, so it is disabled and re-enabled (it sends touchCancel). The AstryxSwipeRow pattern.
 */
- (void)stackHost:(AstryxStackHostSurfaceView *)host cancelTouchesIn:(UIView *)navigationView
{
  Class handler = NSClassFromString(@"RCTSurfaceTouchHandler");
  if (handler == Nil) return;
  for (UIView *view = navigationView; view != nil; view = view.superview) {
    for (UIGestureRecognizer *recognizer in view.gestureRecognizers) {
      if ([recognizer isKindOfClass:handler] && recognizer.enabled) {
        recognizer.enabled = NO;
        recognizer.enabled = YES;
        return;
      }
    }
  }
}

#pragma mark Lifecycle

/** React deleted the host: the containment goes, and every screen's controller with it. */
- (void)invalidate
{
  [_surface tearDown];
}

@end

static std::string AstryxStackStdString(NSString *value)
{
  return std::string(value.UTF8String ?: "");
}

@implementation AstryxStackHostFabricEvents {
  __weak AstryxStackHostView *_host;
}

- (instancetype)initWithHost:(AstryxStackHostView *)host
{
  if ((self = [super init])) _host = host;
  return self;
}

- (void)onWillShow:(NSString *)navigatorKey routeKey:(NSString *)routeKey animated:(BOOL)animated
{
  if (auto emitter = [_host hostEmitter]) {
    emitter->onWillShow({.navigatorKey = AstryxStackStdString(navigatorKey), .routeKey = AstryxStackStdString(routeKey), .animated = (bool)animated});
  }
}

- (void)onDidShow:(NSString *)navigatorKey routeKey:(NSString *)routeKey animated:(BOOL)animated
{
  if (auto emitter = [_host hostEmitter]) {
    emitter->onDidShow({.navigatorKey = AstryxStackStdString(navigatorKey), .routeKey = AstryxStackStdString(routeKey), .animated = (bool)animated});
  }
}

- (void)onGestureCancel:(NSString *)navigatorKey routeKey:(NSString *)routeKey
{
  if (auto emitter = [_host hostEmitter]) {
    emitter->onGestureCancel({.navigatorKey = AstryxStackStdString(navigatorKey), .routeKey = AstryxStackStdString(routeKey)});
  }
}

- (void)onPopStart:(NSString *)navigatorKey routeKey:(NSString *)routeKey source:(AstryxStackHostSeamStackPopStartEventSource)source
{
  auto emitter = [_host hostEmitter];
  if (!emitter) return;
  AstryxStackHostEventEmitter::OnPopStartSource value = AstryxStackHostEventEmitter::OnPopStartSource::Button;
  if (source == AstryxStackHostSeamStackPopStartEventSourceGesture) value = AstryxStackHostEventEmitter::OnPopStartSource::Gesture;
  else if (source == AstryxStackHostSeamStackPopStartEventSourceKey) value = AstryxStackHostEventEmitter::OnPopStartSource::Key;
  emitter->onPopStart({.navigatorKey = AstryxStackStdString(navigatorKey), .routeKey = AstryxStackStdString(routeKey), .source = value});
}

- (void)onNativePop:(NSString *)navigatorKey keys:(NSArray<NSString *> *)keys
{
  auto emitter = [_host hostEmitter];
  if (!emitter) return;
  std::vector<std::string> popped;
  for (NSString *key in keys) popped.push_back(AstryxStackStdString(key));
  emitter->onNativePop({.navigatorKey = AstryxStackStdString(navigatorKey), .keys = popped});
}

- (void)onScreenDismissed:(NSString *)navigatorKey routeKey:(NSString *)routeKey
{
  if (auto emitter = [_host hostEmitter]) {
    emitter->onScreenDismissed({.navigatorKey = AstryxStackStdString(navigatorKey), .routeKey = AstryxStackStdString(routeKey)});
  }
}

- (void)onBackPrevented:(NSString *)navigatorKey routeKey:(NSString *)routeKey source:(AstryxStackHostSeamStackBackPreventedEventSource)source
{
  auto emitter = [_host hostEmitter];
  if (!emitter) return;
  AstryxStackHostEventEmitter::OnBackPreventedSource value = AstryxStackHostEventEmitter::OnBackPreventedSource::Button;
  if (source == AstryxStackHostSeamStackBackPreventedEventSourceEscape) value = AstryxStackHostEventEmitter::OnBackPreventedSource::Escape;
  else if (source == AstryxStackHostSeamStackBackPreventedEventSourceReselect) value = AstryxStackHostEventEmitter::OnBackPreventedSource::Reselect;
  emitter->onBackPrevented({.navigatorKey = AstryxStackStdString(navigatorKey), .routeKey = AstryxStackStdString(routeKey), .source = value});
}

@end
