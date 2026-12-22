// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxStackScreenView: one screen of the iOS stack host, React Native's half (the navigation design §3.2–§3.3, host
// contract §3.6). The screen's UIKit work — its view controller, navigation item, bar chrome, status bar, back swipe
// gate, scroll view hand-over and bar edge — is AstryxStackScreenSurfaceView's (no React Native types); this view is the
// content of that surface and holds the screen's React children.
//
// Props: each update writes the props that changed since the surface's values through the seam (AstryxStackScreenHost),
// in spec order (the records and lists on every update: the chrome keeps the identity of unchanged items), then calls
// didUpdateProps once; colours keep React Native's UIColor, set after their records, so a dynamic colour still follows
// light and dark. Events: the seam's go to the Fabric event emitter; the bar edge also goes to Animated's native driver.
//
// Layout: React lays the screen out at the controller view's size. The shadow node is root-kind with its size, insets and
// window origin as state (AstryxStackScreenShadowNode.h, shared with Android: platform/common/cpp/AstryxNavigation); the
// surface reports them at every layout of the controller (AstryxStackScreenLayoutHandler) and this view writes them as
// state, synchronously (unstable_Immediate), whenever they differ from the state's — compared with the state itself, so
// a state update never asks for another. The surface takes this view's Fabric frame inside the controller's view and
// this view fills the surface, so the screen sits where Fabric put it, as one box.
//
// Children: header slots stay here, hidden (React's index math is untouched); their surfaces go to the screen's bar.
#import "AstryxStackScreenView.h"
#import "AstryxStackScreenSurfaceView.h"
#import "AstryxHeaderSlotView.h"
#import "AstryxHeaderSlotSurfaceView.h"
#import "AstryxScrollOffsetSync.h"

#import <React/RCTConstants.h>
#import <React/RCTConversions.h>
#import <React/RCTEventDispatcherProtocol.h>
#import <React/RCTFont.h>
#import <react/featureflags/ReactNativeFeatureFlags.h>
#import <react/renderer/components/AstryxPlatformSpec/RCTComponentViewHelpers.h>

#import "AstryxStackScreenShadowNode.h"

#include <string>
#include <vector>

using namespace facebook::react;

#pragma mark - Bar edge delivery to Animated's native driver

/** The bar-edge event Animated's default native driver observes: [viewTag, "topBarEdge", {routeKey, barBottom}]. */
@interface AstryxBarEdgeNativeEvent : NSObject <RCTEvent>
- (instancetype)initWithTag:(NSNumber *)tag routeKey:(NSString *)routeKey barBottom:(double)barBottom;
@end

@implementation AstryxBarEdgeNativeEvent {
  NSDictionary *_body;
}
@synthesize viewTag = _viewTag;
@synthesize eventName = _eventName;

- (instancetype)initWithTag:(NSNumber *)tag routeKey:(NSString *)routeKey barBottom:(double)barBottom
{
  if (self = [super init]) {
    _viewTag = tag;
    _eventName = @"onBarEdge";
    _body = @{@"routeKey" : routeKey ?: @"", @"barBottom" : @(barBottom)};
  }
  return self;
}

- (BOOL)canCoalesce
{
  return NO;
}

+ (NSString *)moduleDotMethod
{
  return @"RCTEventEmitter.receiveEvent";
}

- (NSArray *)arguments
{
  return @[ _viewTag, RCTNormalizeInputEventName(_eventName), _body ];
}
@end

/**
 * Hands one bar-edge value to Animated's native driver. React Native's default Animated backend
 * (RCTNativeAnimatedTurboModule) observes only the legacy RCTEventDispatcher, never Fabric's C++ events, so the value
 * is also posted through RCTNotifyEventDispatcherObserversOfEvent_DEPRECATED (the route Fabric's ScrollView uses for a
 * native-driven `onScroll`; RCTEventDispatcher only notifies its observers, nothing reaches JavaScript). With the C++
 * Animated backend on, its UIManager listener takes the Fabric event itself.
 */
static void AstryxBarEdgeToNativeDriver(UIView *view, NSString *routeKey, double barBottom)
{
  if (ReactNativeFeatureFlags::cxxNativeAnimatedEnabled() && ReactNativeFeatureFlags::useSharedAnimatedBackend()) return;
  AstryxBarEdgeNativeEvent *event = [[AstryxBarEdgeNativeEvent alloc] initWithTag:@(view.tag) routeKey:routeKey barBottom:barBottom];
  [[NSNotificationCenter defaultCenter] postNotificationName:RCTNotifyEventDispatcherObserversOfEvent_DEPRECATED
                                                      object:nil
                                                    userInfo:@{@"event" : event}];
}

/** React Native's side of the seam's events: forwards each to the screen's Fabric event emitter. */
@interface AstryxStackScreenFabricEvents : NSObject <AstryxStackScreenEvents>
- (instancetype)initWithScreen:(AstryxStackScreenView *)screen;
@end

@interface AstryxStackScreenView () <AstryxStackScreenLayoutHandler>
- (std::shared_ptr<const facebook::react::AstryxStackScreenEventEmitter>)screenEmitter;
@end

@implementation AstryxStackScreenView {
  AstryxStackScreenSurfaceView *_surface;
  AstryxStackScreenShadowNode::ConcreteState::Shared _state;
  /** React Native's event forwarder (the surface's sink is weak). */
  AstryxStackScreenFabricEvents *_fabricEvents;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxStackScreenComponentDescriptor>();
}

/** Each screen owns a controller that may still be in a navigation transition when React deletes the view. */
+ (BOOL)shouldBeRecycled
{
  return NO;
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if ((self = [super initWithFrame:frame])) {
    _props = AstryxStackScreenShadowNode::defaultSharedProps();
    _surface = [[AstryxStackScreenSurfaceView alloc] initWithFrame:frame];
    // A reused scroll view in this screen while no window holds it (AstryxScrollOffsetSync.h).
    AstryxScrollOffsetSyncTrackScreen(self);
    _fabricEvents = [[AstryxStackScreenFabricEvents alloc] initWithScreen:self];
    _surface.eventSink = _fabricEvents;
    _surface.layoutHandler = self;
    // Title styles read their family and weight as React Native's text does.
    _surface.titleFontResolver = ^UIFont *(UIFont *base, NSString *family, CGFloat size, NSString *weight) {
      return [RCTFont updateFont:base withFamily:family size:@(size) weight:weight style:nil variant:nil scaleMultiplier:1];
    };
    // The seam's values start at the props' defaults, as React Native's previous props do.
    [self writeSeamProps:static_cast<const AstryxStackScreenProps &>(*_props) all:YES];
    self.frame = _surface.bounds;
    [_surface addSubview:self];
  }
  return self;
}

- (AstryxStackScreenSurfaceView *)surface
{
  return _surface;
}

- (std::shared_ptr<const AstryxStackScreenEventEmitter>)screenEmitter
{
  if (!_eventEmitter) return nullptr;
  return std::static_pointer_cast<const AstryxStackScreenEventEmitter>(_eventEmitter);
}

#pragma mark Props (the seam)

static NSString *AstryxScreenString(const std::string &value)
{
  return RCTNSStringFromString(value);
}

static BOOL AstryxScreenSameString(NSString *_Nullable a, NSString *_Nullable b)
{
  return [a ?: @"" isEqualToString:b ?: @""];
}

/** React Native's codegen enum as the seam's: both list the spec's cases in spec order. */
template <typename Seam, typename Codegen>
static Seam AstryxScreenSeamCase(Codegen value)
{
  return (Seam)(NSInteger)value;
}

template <typename ItemStruct>
static NSArray<AstryxStackScreenSeamStackBarItem *> *AstryxScreenSeamItems(const std::vector<ItemStruct> &items)
{
  NSMutableArray<AstryxStackScreenSeamStackBarItem *> *list = [NSMutableArray arrayWithCapacity:items.size()];
  for (const auto &item : items) {
    AstryxStackScreenSeamStackBarItemIcon *icon = [[AstryxStackScreenSeamStackBarItemIcon alloc] initWithSf:AstryxScreenString(item.icon.sf)
                                                                                                      glyph:AstryxScreenString(item.icon.glyph)
                                                                                                      image:AstryxScreenString(item.icon.image)
                                                                                                      scene:AstryxScreenString(item.icon.scene)];
    [list addObject:[[AstryxStackScreenSeamStackBarItem alloc] initWithIdField:AstryxScreenString(item.id)
                                                                          kind:AstryxScreenString(item.kind)
                                                                         title:AstryxScreenString(item.title)
                                                                      subtitle:AstryxScreenString(item.subtitle)
                                                                          icon:icon
                                                            accessibilityLabel:AstryxScreenString(item.accessibilityLabel)
                                                             accessibilityHint:AstryxScreenString(item.accessibilityHint)
                                                                     prominent:item.prominent
                                                                         badge:AstryxScreenString(item.badge)
                                                                badgeIndicator:item.badgeIndicator
                                                                    badgeLabel:AstryxScreenString(item.badgeLabel)
                                                                      selected:item.selected
                                                                      disabled:item.disabled
                                                                        hidden:item.hidden
                                                              sharesBackground:item.sharesBackground
                                                         hidesSharedBackground:item.hidesSharedBackground
                                                                          menu:AstryxScreenString(item.menu)
                                                                          axis:AstryxScreenString(item.axis)
                                                            visibilityPriority:AstryxScreenString(item.visibilityPriority)]];
  }
  return list;
}

template <typename StyleStruct>
static AstryxStackScreenSeamStackTitleStyle *AstryxScreenSeamTitleStyle(const StyleStruct &style)
{
  // The colour stays React Native's UIColor (the glue sets it beside the record).
  return [[AstryxStackScreenSeamStackTitleStyle alloc] initWithFontFamily:AstryxScreenString(style.fontFamily)
                                                                 fontSize:style.fontSize
                                                               fontWeight:AstryxScreenString(style.fontWeight)
                                                                    color:AstryxSeamColorUnset()];
}

/**
 * React Native's props through the seam (AstryxStackScreenHost), in spec order: the scalars and strings that changed (or
 * all of them, `all`), the records and lists on every update (the chrome keeps the identity of unchanged items). Colours
 * keep React Native's UIColor, set after their records, so a dynamic colour still follows light and dark.
 */
- (void)writeSeamProps:(const AstryxStackScreenProps &)next all:(BOOL)all
{
  AstryxStackScreenSurfaceView *surface = _surface;
#define ASTRYX_SEAM_BOOL(prop) \
  if (all || (BOOL)next.prop != surface.prop) surface.prop = next.prop;
#define ASTRYX_SEAM_STRING(prop) \
  if (all || !AstryxScreenSameString(AstryxScreenString(next.prop), surface.prop)) surface.prop = AstryxScreenString(next.prop);
#define ASTRYX_SEAM_DOUBLE(prop) \
  if (all || (double)next.prop != surface.prop) surface.prop = next.prop;
#define ASTRYX_SEAM_ENUM(prop, type) \
  if (all || AstryxScreenSeamCase<type>(next.prop) != surface.prop) surface.prop = AstryxScreenSeamCase<type>(next.prop);
  ASTRYX_SEAM_STRING(routeKey)
  ASTRYX_SEAM_BOOL(active)
  ASTRYX_SEAM_STRING(title)
  ASTRYX_SEAM_BOOL(headerShown)
  ASTRYX_SEAM_BOOL(headerTransparent)
  ASTRYX_SEAM_BOOL(headerLargeTitleEnabled)
  ASTRYX_SEAM_BOOL(headerLargeTitleInRow)
  ASTRYX_SEAM_STRING(headerSubtitle)
  ASTRYX_SEAM_STRING(headerLargeSubtitle)
  ASTRYX_SEAM_STRING(headerBackTitle)
  ASTRYX_SEAM_BOOL(hasHeaderBackTitle)
  ASTRYX_SEAM_BOOL(headerBackVisible)
  ASTRYX_SEAM_ENUM(headerBackButtonDisplayMode, AstryxStackScreenSeamHeaderBackButtonDisplayMode)
  ASTRYX_SEAM_BOOL(headerBackButtonMenuEnabled)
  surface.headerTitleStyle = AstryxScreenSeamTitleStyle(next.headerTitleStyle);
  surface.headerLargeTitleStyle = AstryxScreenSeamTitleStyle(next.headerLargeTitleStyle);
  ASTRYX_SEAM_BOOL(headerShadowVisible)
  surface.headerStyle = [[AstryxStackScreenSeamHeaderStyle alloc] initWithBackgroundColor:AstryxSeamColorUnset()
                                                               scrolledBackgroundColor:AstryxSeamColorUnset()
                                                                   scrolledBorderColor:AstryxSeamColorUnset()];
  surface.headerLeftItems = AstryxScreenSeamItems(next.headerLeftItems);
  surface.headerRightItems = AstryxScreenSeamItems(next.headerRightItems);
  ASTRYX_SEAM_STRING(headerTitleMenu)
  surface.toolbarItems = AstryxScreenSeamItems(next.toolbarItems);
  ASTRYX_SEAM_BOOL(toolbarShown)
  ASTRYX_SEAM_BOOL(toolbarHidesOnScroll)
  ASTRYX_SEAM_BOOL(hidesTabBarWhenPushed)
  surface.scrollEdgeEffects = [[AstryxStackScreenSeamScrollEdgeEffects alloc] initWithTop:AstryxScreenString(next.scrollEdgeEffects.top)
                                                                                bottom:AstryxScreenString(next.scrollEdgeEffects.bottom)];
  ASTRYX_SEAM_BOOL(gestureEnabled)
  ASTRYX_SEAM_BOOL(fullScreenGestureEnabled)
  if (all || AstryxScreenSeamCase<AstryxStackScreenSeamAnimation>(next.animation) != surface.animationProp) {
    surface.animationProp = AstryxScreenSeamCase<AstryxStackScreenSeamAnimation>(next.animation);
  }
  ASTRYX_SEAM_ENUM(animationTypeForReplace, AstryxStackScreenSeamAnimationTypeForReplace)
  ASTRYX_SEAM_ENUM(backPreview, AstryxStackScreenSeamBackPreview)
  ASTRYX_SEAM_ENUM(appearance, AstryxStackScreenSeamAppearance)
  ASTRYX_SEAM_ENUM(statusBarStyle, AstryxStackScreenSeamStatusBarStyle)
  ASTRYX_SEAM_BOOL(statusBarHidden)
  ASTRYX_SEAM_ENUM(statusBarAnimation, AstryxStackScreenSeamStatusBarAnimation)
  ASTRYX_SEAM_BOOL(autoHideHomeIndicator)
  ASTRYX_SEAM_ENUM(verticalBarBehavior, AstryxStackScreenSeamVerticalBarBehavior)
  ASTRYX_SEAM_ENUM(verticalBarCompression, AstryxStackScreenSeamVerticalBarCompression)
  NSMutableArray<NSString *> *edges = [NSMutableArray arrayWithCapacity:next.safeAreaEdges.size()];
  for (const auto &edge : next.safeAreaEdges) [edges addObject:AstryxScreenString(edge)];
  if (all || ![edges isEqualToArray:surface.safeAreaEdges ?: @[]]) surface.safeAreaEdges = edges;
  ASTRYX_SEAM_DOUBLE(estimatedWidth)
  ASTRYX_SEAM_DOUBLE(estimatedHeight)
  ASTRYX_SEAM_STRING(scrollViewNativeID)
  ASTRYX_SEAM_BOOL(searchActive)
  ASTRYX_SEAM_DOUBLE(searchRowInset)
  const auto &options = next.headerSearchBarOptions;
  NSMutableArray<NSString *> *scopes = [NSMutableArray arrayWithCapacity:options.scopeTitles.size()];
  for (const auto &scope : options.scopeTitles) [scopes addObject:AstryxScreenString(scope)];
  surface.headerSearchBarOptions = [[AstryxStackScreenSeamHeaderSearchBarOptions alloc]
         initWithEnabled:options.enabled
               placement:AstryxScreenSeamCase<AstryxStackScreenSeamHeaderSearchBarOptionsPlacement>(options.placement)
      integratedAsButton:options.integratedAsButton
             placeholder:AstryxScreenString(options.placeholder)
          autoCapitalize:AstryxScreenSeamCase<AstryxStackScreenSeamHeaderSearchBarOptionsAutoCapitalize>(options.autoCapitalize)
      hidesWhenScrolling:options.hidesWhenScrolling
      obscuresBackground:options.obscuresBackground
                    text:AstryxScreenString(options.text)
        cancelButtonText:AstryxScreenString(options.cancelButtonText)
               autoFocus:options.autoFocus
             scopeTitles:scopes
      selectedScopeIndex:options.selectedScopeIndex
            textRevision:options.textRevision
               textColor:AstryxSeamColorUnset()
        placeholderColor:AstryxSeamColorUnset()
               tintColor:AstryxSeamColorUnset()
              fieldColor:AstryxSeamColorUnset()];
  // The field's colours as UIKit colours (React Native's dynamic colours keep following light and dark).
  surface.searchTextUIColor = RCTUIColorFromSharedColor(options.textColor);
  surface.searchPlaceholderUIColor = RCTUIColorFromSharedColor(options.placeholderColor);
  surface.searchTintUIColor = RCTUIColorFromSharedColor(options.tintColor);
  surface.searchFieldUIColor = RCTUIColorFromSharedColor(options.fieldColor);
#undef ASTRYX_SEAM_BOOL
#undef ASTRYX_SEAM_STRING
#undef ASTRYX_SEAM_DOUBLE
#undef ASTRYX_SEAM_ENUM
  surface.headerTintUIColor = RCTUIColorFromSharedColor(next.headerTintColor);
  surface.headerBackgroundUIColor = RCTUIColorFromSharedColor(next.headerStyle.backgroundColor);
  surface.titleUIColor = RCTUIColorFromSharedColor(next.headerTitleStyle.color);
  surface.largeTitleUIColor = RCTUIColorFromSharedColor(next.headerLargeTitleStyle.color);
}

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps
{
  const auto &next = static_cast<const AstryxStackScreenProps &>(*props);
  [super updateProps:props oldProps:oldProps];
  [self writeSeamProps:next all:NO];
  [_surface didUpdateProps];
}

#pragma mark Layout, state

/** The surface takes Fabric's frame for the screen (in the controller's view); this view fills it. */
- (void)updateLayoutMetrics:(const LayoutMetrics &)layoutMetrics oldLayoutMetrics:(const LayoutMetrics &)oldLayoutMetrics
{
  [super updateLayoutMetrics:layoutMetrics oldLayoutMetrics:oldLayoutMetrics];
  if (layoutMetrics.frame == oldLayoutMetrics.frame) return;
  _surface.frame = RCTCGRectFromRect(layoutMetrics.frame);
  self.frame = _surface.bounds;
}

- (void)updateState:(const State::Shared &)state oldState:(const State::Shared &)oldState
{
  _state = std::static_pointer_cast<const AstryxStackScreenShadowNode::ConcreteState>(state);
  [_surface refreshWindowOrigin];
}

- (BOOL)stackScreen:(AstryxStackScreenSurfaceView *)screen
       layoutAtSize:(CGSize)size
             insets:(UIEdgeInsets)insets
       windowOrigin:(CGPoint)windowOrigin
        originKnown:(BOOL)originKnown
{
  if (_state == nullptr) return NO;
  const auto &data = _state->getData();
  EdgeInsets nextInsets{insets.left, insets.top, insets.right, insets.bottom};
  facebook::react::Point origin = originKnown ? facebook::react::Point{.x = windowOrigin.x, .y = windowOrigin.y} : data.contentOffset;
  BOOL originChanged = fabs(origin.x - data.contentOffset.x) >= 0.5 || fabs(origin.y - data.contentOffset.y) >= 0.5;
  if (!(data.size == RCTSizeFromCGSize(size)) || !(data.insets == nextInsets) || originChanged) {
    _state->updateState(AstryxStackScreenState{RCTSizeFromCGSize(size), nextInsets, originChanged ? origin : data.contentOffset},
                        EventQueue::UpdateMode::unstable_Immediate);
  }
  return YES;
}

- (void)stackScreen:(AstryxStackScreenSurfaceView *)screen seedSize:(CGSize)size
{
  if (_state == nullptr) return;
  const auto &data = _state->getData();
  if (data.size == RCTSizeFromCGSize(size)) return;
  _state->updateState(AstryxStackScreenState{RCTSizeFromCGSize(size), data.insets, data.contentOffset}, EventQueue::UpdateMode::unstable_Immediate);
}

- (void)stackScreen:(AstryxStackScreenSurfaceView *)screen predictedWindowOrigin:(CGPoint)windowOrigin
{
  if (_state == nullptr) return;
  const auto &data = _state->getData();
  facebook::react::Point origin{.x = windowOrigin.x, .y = windowOrigin.y};
  if (fabs(origin.x - data.contentOffset.x) < 0.5 && fabs(origin.y - data.contentOffset.y) < 0.5) return;
  _state->updateState(AstryxStackScreenState{data.size, data.insets, origin}, EventQueue::UpdateMode::unstable_Immediate);
}

- (void)stackScreen:(AstryxStackScreenSurfaceView *)screen barEdgeRestsAt:(double)barBottom
{
  AstryxBarEdgeToNativeDriver(self, _surface.routeKey, barBottom);
}

#pragma mark Children

/** Header slots are the bar's: the slot stays here, hidden (React's index math is untouched), its surface goes to the bar. */
- (void)mountChildComponentView:(UIView<RCTComponentViewProtocol> *)childComponentView index:(NSInteger)index
{
  [super mountChildComponentView:childComponentView index:index];
  if ([childComponentView isKindOfClass:AstryxHeaderSlotView.class]) {
    childComponentView.hidden = YES;
    [_surface addHeaderSlot:((AstryxHeaderSlotView *)childComponentView).surface];
  }
}

- (void)unmountChildComponentView:(UIView<RCTComponentViewProtocol> *)childComponentView index:(NSInteger)index
{
  if ([childComponentView isKindOfClass:AstryxHeaderSlotView.class]) [_surface removeHeaderSlot:((AstryxHeaderSlotView *)childComponentView).surface];
  [super unmountChildComponentView:childComponentView index:index];
}

#pragma mark Accessibility

/** VoiceOver's escape is the screen's (the surface pops, or reports onBackPrevented). */
- (BOOL)accessibilityPerformEscape
{
  return [_surface accessibilityPerformEscape];
}

#pragma mark Lifecycle

- (void)invalidate
{
  [_surface engineDidDeleteScreen];
}

@end

static std::string AstryxScreenStdString(NSString *value)
{
  return std::string(value.UTF8String ?: "");
}

@implementation AstryxStackScreenFabricEvents {
  __weak AstryxStackScreenView *_screen;
}

- (instancetype)initWithScreen:(AstryxStackScreenView *)screen
{
  if ((self = [super init])) _screen = screen;
  return self;
}

- (void)onBarItemPress:(NSString *)routeKey idValue:(NSString *)idValue
{
  if (auto emitter = [_screen screenEmitter]) emitter->onBarItemPress({.routeKey = AstryxScreenStdString(routeKey), .id = AstryxScreenStdString(idValue)});
}

- (void)onMenuSelect:(NSString *)routeKey barItemId:(NSString *)barItemId menuItemId:(NSString *)menuItemId
{
  if (auto emitter = [_screen screenEmitter]) {
    emitter->onMenuSelect({.routeKey = AstryxScreenStdString(routeKey), .barItemId = AstryxScreenStdString(barItemId), .menuItemId = AstryxScreenStdString(menuItemId)});
  }
}

- (void)onScreenInsetsChange:(NSString *)routeKey
                       width:(double)width
                      height:(double)height
                      insets:(AstryxStackScreenSeamInsetsEventInsets *)insets
                topBarBottom:(double)topBarBottom
             verticalBarEdge:(NSString *)verticalBarEdge
{
  if (auto emitter = [_screen screenEmitter]) {
    emitter->onScreenInsetsChange({
        .routeKey = AstryxScreenStdString(routeKey),
        .width = width,
        .height = height,
        .insets = {.top = insets.top, .right = insets.right, .bottom = insets.bottom, .left = insets.left},
        .topBarBottom = topBarBottom,
        .verticalBarEdge = AstryxScreenStdString(verticalBarEdge),
    });
  }
}

/** JavaScript hears the Fabric event (the router's first-event switch); Animated's native driver hears the legacy route. */
- (void)onBarEdge:(NSString *)routeKey barBottom:(double)barBottom
{
  AstryxStackScreenView *screen = _screen;
  if (auto emitter = [screen screenEmitter]) emitter->onBarEdge({.routeKey = AstryxScreenStdString(routeKey), .barBottom = barBottom});
  if (screen != nil) AstryxBarEdgeToNativeDriver(screen, routeKey, barBottom);
}

- (void)onSearchChange:(NSString *)routeKey text:(NSString *)text
{
  if (auto emitter = [_screen screenEmitter]) emitter->onSearchChange({.routeKey = AstryxScreenStdString(routeKey), .text = AstryxScreenStdString(text)});
}

- (void)onSearchFocus:(NSString *)routeKey
{
  if (auto emitter = [_screen screenEmitter]) emitter->onSearchFocus({.routeKey = AstryxScreenStdString(routeKey)});
}

- (void)onSearchBlur:(NSString *)routeKey
{
  if (auto emitter = [_screen screenEmitter]) emitter->onSearchBlur({.routeKey = AstryxScreenStdString(routeKey)});
}

- (void)onSearchCancel:(NSString *)routeKey
{
  if (auto emitter = [_screen screenEmitter]) emitter->onSearchCancel({.routeKey = AstryxScreenStdString(routeKey)});
}

- (void)onSearchButtonPress:(NSString *)routeKey text:(NSString *)text
{
  if (auto emitter = [_screen screenEmitter]) emitter->onSearchButtonPress({.routeKey = AstryxScreenStdString(routeKey), .text = AstryxScreenStdString(text)});
}

- (void)onScopeChange:(NSString *)routeKey index:(int32_t)index
{
  if (auto emitter = [_screen screenEmitter]) emitter->onScopeChange({.routeKey = AstryxScreenStdString(routeKey), .index = (int)index});
}

@end
