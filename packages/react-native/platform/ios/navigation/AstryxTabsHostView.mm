// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxTabsHostView: Astryx's iOS tabs, React Native's half (the navigation design §3.4, host contract §3.6). The tab
// bar controller, containment, tabs, selection, minimize, accessory and chrome style are AstryxTabsHostSurfaceView's (no
// React Native types), which fills this view.
//
// Props: each update writes the props that changed through the seam (AstryxTabsHostHost), in spec order; the bar's
// tints keep React Native's own UIColor (a dynamic colour still follows light and dark); then didUpdateProps once.
// Events: the seam's go to the Fabric event emitter. Children: each AstryxTabScreen child's surface is one tab and the
// AstryxTabAccessory child's surface is the accessory, in React's child order (React's index counts both); neither is
// added as a subview here. A mount transaction brackets the surface's content changes (RCTMountingTransactionObserving).
#import "AstryxTabsHostView.h"
#import "AstryxScrollOffsetSync.h"
#import "AstryxTabsHostSurfaceView.h"
#import "AstryxTabScreenView.h"
#import "AstryxTabScreenSurfaceView.h"
#import "AstryxTabAccessoryView.h"
#import "AstryxTabAccessorySurfaceView.h"

#import <React/RCTConversions.h>
#import <React/RCTMountingTransactionObserving.h>
#import <react/renderer/components/AstryxPlatformSpec/ComponentDescriptors.h>
#import <react/renderer/components/AstryxPlatformSpec/EventEmitters.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>
#import <react/renderer/components/AstryxPlatformSpec/RCTComponentViewHelpers.h>
#import <os/log.h>

#include <string>

using namespace facebook::react;

static os_log_t AstryxTabsLog(void)
{
  static os_log_t log;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    log = os_log_create("org.astryx.platform", "tabs");
  });
  return log;
}

/** React Native's side of the seam's events: forwards each to the host's Fabric event emitter. */
@interface AstryxTabsHostFabricEvents : NSObject <AstryxTabsHostEvents>
- (instancetype)initWithHost:(AstryxTabsHostView *)host;
@end

@interface AstryxTabsHostView () <RCTMountingTransactionObserving>
- (std::shared_ptr<const AstryxTabsHostEventEmitter>)hostEmitter;
@end

@implementation AstryxTabsHostView {
  AstryxTabsHostSurfaceView *_surface;
  /** React Native's event forwarder (the surface's sink is weak). */
  AstryxTabsHostFabricEvents *_fabricEvents;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxTabsHostComponentDescriptor>();
}

+ (BOOL)shouldBeRecycled
{
  return NO;
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if ((self = [super initWithFrame:frame])) {
    _props = AstryxTabsHostShadowNode::defaultSharedProps();
    _surface = [[AstryxTabsHostSurfaceView alloc] initWithFrame:self.bounds];
    _surface.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    _fabricEvents = [[AstryxTabsHostFabricEvents alloc] initWithHost:self];
    _surface.eventSink = _fabricEvents;
    [self addSubview:_surface];
  }
  return self;
}

- (AstryxTabsHostSurfaceView *)surface
{
  return _surface;
}

- (std::shared_ptr<const AstryxTabsHostEventEmitter>)hostEmitter
{
  if (!_eventEmitter) return nullptr;
  return std::static_pointer_cast<const AstryxTabsHostEventEmitter>(_eventEmitter);
}

- (void)layoutSubviews
{
  [super layoutSubviews];
  if (!CGRectEqualToRect(_surface.frame, self.bounds)) _surface.frame = self.bounds;
}

#pragma mark Props

static AstryxTabsHostSeamTabBarMinimizeBehavior AstryxTabsHostSeamMinimizeBehavior(AstryxTabsHostTabBarMinimizeBehavior value)
{
  switch (value) {
    case AstryxTabsHostTabBarMinimizeBehavior::Never: return AstryxTabsHostSeamTabBarMinimizeBehaviorNever;
    case AstryxTabsHostTabBarMinimizeBehavior::OnScrollDown: return AstryxTabsHostSeamTabBarMinimizeBehaviorOnScrollDown;
    case AstryxTabsHostTabBarMinimizeBehavior::OnScrollUp: return AstryxTabsHostSeamTabBarMinimizeBehaviorOnScrollUp;
    default: return AstryxTabsHostSeamTabBarMinimizeBehaviorAutomatic;
  }
}

static AstryxTabsHostSeamTabBarControllerMode AstryxTabsHostSeamControllerMode(AstryxTabsHostTabBarControllerMode value)
{
  switch (value) {
    case AstryxTabsHostTabBarControllerMode::TabBar: return AstryxTabsHostSeamTabBarControllerModeTabBar;
    case AstryxTabsHostTabBarControllerMode::TabSidebar: return AstryxTabsHostSeamTabBarControllerModeTabSidebar;
    default: return AstryxTabsHostSeamTabBarControllerModeAutomatic;
  }
}

static AstryxTabsHostSeamColorScheme AstryxTabsHostSeamScheme(AstryxTabsHostColorScheme value)
{
  switch (value) {
    case AstryxTabsHostColorScheme::Light: return AstryxTabsHostSeamColorSchemeLight;
    case AstryxTabsHostColorScheme::Dark: return AstryxTabsHostSeamColorSchemeDark;
    default: return AstryxTabsHostSeamColorSchemeUnspecified;
  }
}

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps
{
  const auto &next = static_cast<const AstryxTabsHostProps &>(*props);
  [super updateProps:props oldProps:oldProps];
  // Every prop but the colours goes through the seam (AstryxTabsHostHost), changed ones only, in spec order; the
  // colours keep React Native's own UIColor, so a dynamic colour still follows light and dark. didUpdateProps then
  // applies them as one update.
  AstryxTabsHostSurfaceView *surface = _surface;
  NSString *navigatorKey = RCTNSStringFromString(next.navigatorKey);
  if (![navigatorKey isEqualToString:surface.navigatorKey ?: @""]) surface.navigatorKey = navigatorKey;
  NSString *selectedRouteKey = RCTNSStringFromString(next.selectedRouteKey);
  if (![selectedRouteKey isEqualToString:surface.selectedRouteKey ?: @""]) surface.selectedRouteKey = selectedRouteKey;
  if (next.selectionNonce != surface.selectionNonce) surface.selectionNonce = next.selectionNonce;
  auto minimize = AstryxTabsHostSeamMinimizeBehavior(next.tabBarMinimizeBehavior);
  if (minimize != surface.tabBarMinimizeBehavior) surface.tabBarMinimizeBehavior = minimize;
  auto mode = AstryxTabsHostSeamControllerMode(next.tabBarControllerMode);
  if (mode != surface.tabBarControllerMode) surface.tabBarControllerMode = mode;
  if ((BOOL)next.tabBarHidden != surface.tabBarHidden) surface.tabBarHidden = next.tabBarHidden;
  [surface setActiveTintUIColor:RCTUIColorFromSharedColor(next.tabBarActiveTintColor)
            inactiveTintUIColor:RCTUIColorFromSharedColor(next.tabBarInactiveTintColor)];
  auto scheme = AstryxTabsHostSeamScheme(next.colorScheme);
  if (scheme != surface.colorScheme) surface.colorScheme = scheme;
  [surface didUpdateProps];
}

#pragma mark Children

- (void)mountChildComponentView:(UIView<RCTComponentViewProtocol> *)childComponentView index:(NSInteger)index
{
  if ([childComponentView isKindOfClass:AstryxTabScreenView.class]) {
    [_surface insertScreen:((AstryxTabScreenView *)childComponentView).surface atChildIndex:index];
  } else if ([childComponentView isKindOfClass:AstryxTabAccessoryView.class]) {
    [_surface insertAccessory:((AstryxTabAccessoryView *)childComponentView).surface atChildIndex:index];
  } else {
    os_log_error(AstryxTabsLog(), "only AstryxTabScreen and AstryxTabAccessory children are supported; got %{public}@",
                 NSStringFromClass(childComponentView.class));
  }
}

- (void)unmountChildComponentView:(UIView<RCTComponentViewProtocol> *)childComponentView index:(NSInteger)index
{
  if ([childComponentView isKindOfClass:AstryxTabScreenView.class]) {
    [_surface removeScreen:((AstryxTabScreenView *)childComponentView).surface];
  } else if ([childComponentView isKindOfClass:AstryxTabAccessoryView.class]) {
    [_surface removeAccessory:((AstryxTabAccessoryView *)childComponentView).surface];
  }
}

#pragma mark RCTMountingTransactionObserving

- (void)mountingTransactionWillMount:(const MountingTransaction &)transaction
                withSurfaceTelemetry:(const SurfaceTelemetry &)surfaceTelemetry
{
  [_surface beginContentChanges];
}

- (void)mountingTransactionDidMount:(const MountingTransaction &)transaction
               withSurfaceTelemetry:(const SurfaceTelemetry &)surfaceTelemetry
{
  [_surface endContentChanges];
  // A reused scroll view whose drawn offset never reached Fabric (AstryxScrollOffsetSync.h).
  AstryxReportStaleInsertedScrollOffsets(transaction, self);
}

#pragma mark Lifecycle

- (void)invalidate
{
  [_surface tearDown];
}

@end

@implementation AstryxTabsHostFabricEvents {
  __weak AstryxTabsHostView *_host;
}

- (instancetype)initWithHost:(AstryxTabsHostView *)host
{
  if ((self = [super init])) _host = host;
  return self;
}

- (void)onTabSelect:(NSString *)navigatorKey routeKey:(NSString *)routeKey reselected:(BOOL)reselected
{
  if (auto emitter = [_host hostEmitter]) {
    emitter->onTabSelect({
        .navigatorKey = std::string(navigatorKey.UTF8String ?: ""),
        .routeKey = std::string(routeKey.UTF8String ?: ""),
        .reselected = (bool)reselected,
    });
  }
}

- (void)onTabLongPress:(NSString *)navigatorKey routeKey:(NSString *)routeKey
{
  if (auto emitter = [_host hostEmitter]) {
    emitter->onTabLongPress({.navigatorKey = std::string(navigatorKey.UTF8String ?: ""), .routeKey = std::string(routeKey.UTF8String ?: "")});
  }
}

@end
