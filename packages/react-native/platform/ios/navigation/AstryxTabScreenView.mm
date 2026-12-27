// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxTabScreenView: one tab of the iOS tabs host, React Native's half (the navigation design §3.4, host contract
// §3.6). The tab's view controller (its container, or an adopted stack's navigation controller), its button data, icon
// and content scroll view are AstryxTabScreenSurfaceView's (no React Native types); this view is the surface's content.
//
// Props: each update writes the props that changed through the seam (AstryxTabScreenHost), in spec order, then calls
// didUpdateProps once; the badge colours keep React Native's UIColor (a dynamic colour still follows light and dark).
// Size: the shadow node is root-kind with its size as state (AstryxTabShadowNodes.h); the surface reports the tab
// controller's view bounds at its every layout and this view writes them as state, synchronously, whenever they differ
// from the state's. The surface takes this view's Fabric frame and this view fills it.
// Children: a stack arriving as the first child is handed to the surface before it reaches a window; after each mount
// transaction the surface asks what the children are (stack hosts, presentation hosts, other views).
#import "AstryxTabScreenView.h"
#import "AstryxTabScreenSurfaceView.h"
#import "AstryxStackHostView.h"
#import "AstryxScrollOffsetSync.h"

#import <React/RCTConversions.h>
#import <react/renderer/components/AstryxPlatformSpec/RCTComponentViewHelpers.h>

#import "AstryxTabShadowNodes.h"

#include <string>

using namespace facebook::react;

namespace facebook::react {
// AstryxTabScreenComponentName: defined in common/cpp/AstryxNavigation/AstryxTabShadowNodes.cpp (shared with Android).
}

/** React Native's side of the seam's events: forwards each to the screen's Fabric event emitter. */
@interface AstryxTabScreenFabricEvents : NSObject <AstryxTabScreenEvents>
- (instancetype)initWithScreen:(AstryxTabScreenView *)screen;
@end

@interface AstryxTabScreenView () <AstryxTabScreenLayoutHandler>
- (std::shared_ptr<const facebook::react::AstryxTabScreenEventEmitter>)screenEmitter;
@end

@implementation AstryxTabScreenView {
  AstryxTabScreenSurfaceView *_surface;
  AstryxTabScreenShadowNode::ConcreteState::Shared _state;
  /** React Native's event forwarder (the surface's sink is weak). */
  AstryxTabScreenFabricEvents *_fabricEvents;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxTabScreenComponentDescriptor>();
}

/** Each screen owns a controller UIKit may still hold when React deletes the view. */
+ (BOOL)shouldBeRecycled
{
  return NO;
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if ((self = [super initWithFrame:frame])) {
    _props = AstryxTabScreenShadowNode::defaultSharedProps();
    _surface = [[AstryxTabScreenSurfaceView alloc] initWithFrame:frame];
    // A reused scroll view in this screen while no window holds it (AstryxScrollOffsetSync.h).
    AstryxScrollOffsetSyncTrackScreen(self);
    _fabricEvents = [[AstryxTabScreenFabricEvents alloc] initWithScreen:self];
    _surface.eventSink = _fabricEvents;
    _surface.layoutHandler = self;
    self.frame = _surface.bounds;
    [_surface addSubview:self];
  }
  return self;
}

- (AstryxTabScreenSurfaceView *)surface
{
  return _surface;
}

- (const AstryxTabScreenProps &)screenProps
{
  return static_cast<const AstryxTabScreenProps &>(*_props);
}

- (std::shared_ptr<const AstryxTabScreenEventEmitter>)screenEmitter
{
  if (!_eventEmitter) return nullptr;
  return std::static_pointer_cast<const AstryxTabScreenEventEmitter>(_eventEmitter);
}

#pragma mark Props

static NSString *AstryxTabSeamString(const std::string &value)
{
  return RCTNSStringFromString(value);
}

static BOOL AstryxTabSameString(NSString *_Nullable a, NSString *_Nullable b)
{
  return [a ?: @"" isEqualToString:b ?: @""];
}

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps
{
  const auto &previous = [self screenProps];
  const auto &next = static_cast<const AstryxTabScreenProps &>(*props);
  AstryxTabScreenSurfaceView *surface = _surface;
  // The badge colours keep React Native's own UIColor (a dynamic colour still follows light and dark).
  BOOL badgeColorsChanged = previous.tabBarBadgeColor != next.tabBarBadgeColor || previous.tabBarBadgeTextColor != next.tabBarBadgeTextColor;
  // Every other prop goes through the seam (AstryxTabScreenHost), changed ones only, in spec order; didUpdateProps then
  // applies them as one update. The scroll target resets before the new props land, as it always has.
  if (!AstryxTabSameString(AstryxTabSeamString(next.scrollViewNativeID), surface.scrollViewNativeID)) surface.scrollViewNativeID = AstryxTabSeamString(next.scrollViewNativeID);
  [super updateProps:props oldProps:oldProps];
  if (!AstryxTabSameString(AstryxTabSeamString(next.routeKey), surface.routeKey)) surface.routeKey = AstryxTabSeamString(next.routeKey);
  if (!AstryxTabSameString(AstryxTabSeamString(next.title), surface.title)) surface.title = AstryxTabSeamString(next.title);
  if (!AstryxTabSameString(AstryxTabSeamString(next.tabBarLabel), surface.tabBarLabel)) surface.tabBarLabel = AstryxTabSeamString(next.tabBarLabel);
  const auto &icon = next.tabBarIcon;
  AstryxTabScreenSeamTabBarIcon *currentIcon = surface.tabBarIcon;
  if (currentIcon == nil || !AstryxTabSameString(AstryxTabSeamString(icon.sf), currentIcon.sf) || !AstryxTabSameString(AstryxTabSeamString(icon.glyph), currentIcon.glyph) ||
      !AstryxTabSameString(AstryxTabSeamString(icon.image), currentIcon.image) || !AstryxTabSameString(AstryxTabSeamString(icon.scene), currentIcon.scene)) {
    surface.tabBarIcon = [[AstryxTabScreenSeamTabBarIcon alloc] initWithSf:AstryxTabSeamString(icon.sf)
                                                                     glyph:AstryxTabSeamString(icon.glyph)
                                                                     image:AstryxTabSeamString(icon.image)
                                                                     scene:AstryxTabSeamString(icon.scene)];
  }
  if (!AstryxTabSameString(AstryxTabSeamString(next.tabBarBadge), surface.tabBarBadge)) surface.tabBarBadge = AstryxTabSeamString(next.tabBarBadge);
  if (badgeColorsChanged) {
    [surface setBadgeUIColor:next.tabBarBadgeColor ? RCTUIColorFromSharedColor(next.tabBarBadgeColor) : nil
                 textUIColor:next.tabBarBadgeTextColor ? RCTUIColorFromSharedColor(next.tabBarBadgeTextColor) : nil];
  }
  if (!AstryxTabSameString(AstryxTabSeamString(next.tabBarAccessibilityLabel), surface.tabBarAccessibilityLabel)) {
    surface.tabBarAccessibilityLabel = AstryxTabSeamString(next.tabBarAccessibilityLabel);
  }
  if (!AstryxTabSameString(AstryxTabSeamString(next.tabBarButtonTestID), surface.tabBarButtonTestID)) surface.tabBarButtonTestID = AstryxTabSeamString(next.tabBarButtonTestID);
  AstryxTabScreenSeamTabBarRole role = next.tabBarRole == AstryxTabScreenTabBarRole::Search ? AstryxTabScreenSeamTabBarRoleSearch : AstryxTabScreenSeamTabBarRoleDefault;
  if (role != surface.tabBarRole) surface.tabBarRole = role;
  if ((BOOL)next.tabBarSelectionEnabled != surface.tabBarSelectionEnabled) surface.tabBarSelectionEnabled = next.tabBarSelectionEnabled;
  AstryxTabScreenSeamTabBarRepeatedPressBehavior repeated = next.tabBarRepeatedPressBehavior == AstryxTabScreenTabBarRepeatedPressBehavior::None
      ? AstryxTabScreenSeamTabBarRepeatedPressBehaviorNone
      : AstryxTabScreenSeamTabBarRepeatedPressBehaviorPopToTopThenScrollToTop;
  if (repeated != surface.tabBarRepeatedPressBehavior) surface.tabBarRepeatedPressBehavior = repeated;
  AstryxTabScreenSeamVerticalBarBehavior vertical = next.verticalBarBehavior == AstryxTabScreenVerticalBarBehavior::Disabled
      ? AstryxTabScreenSeamVerticalBarBehaviorDisabled
      : AstryxTabScreenSeamVerticalBarBehaviorAutomatic;
  if (vertical != surface.verticalBarBehavior) surface.verticalBarBehavior = vertical;
  [surface didUpdateProps];
}

#pragma mark Layout, state

/** The surface takes Fabric's frame for the tab; this view fills it. */
- (void)updateLayoutMetrics:(const LayoutMetrics &)layoutMetrics oldLayoutMetrics:(const LayoutMetrics &)oldLayoutMetrics
{
  [super updateLayoutMetrics:layoutMetrics oldLayoutMetrics:oldLayoutMetrics];
  if (layoutMetrics.frame == oldLayoutMetrics.frame) return;
  _surface.frame = RCTCGRectFromRect(layoutMetrics.frame);
  self.frame = _surface.bounds;
}

- (void)updateState:(const State::Shared &)state oldState:(const State::Shared &)oldState
{
  _state = std::static_pointer_cast<const AstryxTabScreenShadowNode::ConcreteState>(state);
  [_surface tabControllerDidLayout];
}

/** The tab controller's view bounds become state, synchronously, whenever they differ from the state's. */
- (void)tabScreen:(AstryxTabScreenSurfaceView *)screen layoutAtSize:(CGSize)size
{
  if (_state == nullptr) return;
  if (_state->getData().size == RCTSizeFromCGSize(size)) return;
  _state->updateState(AstryxTabSizeState{RCTSizeFromCGSize(size)}, EventQueue::UpdateMode::unstable_Immediate);
}

- (void)tabScreen:(AstryxTabScreenSurfaceView *)screen seedSize:(CGSize)size
{
  [self tabScreen:screen layoutAtSize:size];
}

- (void)tabScreen:(AstryxTabScreenSurfaceView *)screen
    contentStacks:(NSUInteger *)stacks
            stack:(AstryxStackHostSurfaceView *__autoreleasing *)stack
    presentations:(NSUInteger *)presentations
           others:(NSUInteger *)others
{
  Class presentationHost = NSClassFromString(@"AstryxPresentationHostView");
  for (UIView *child in self.subviews) {
    if ([child isKindOfClass:AstryxStackHostView.class]) {
      (*stacks)++;
      *stack = ((AstryxStackHostView *)child).surface;
    } else if (presentationHost != Nil && [child isKindOfClass:presentationHost]) {
      (*presentations)++;
    } else {
      (*others)++;
    }
  }
}

#pragma mark Children

- (void)mountChildComponentView:(UIView<RCTComponentViewProtocol> *)childComponentView index:(NSInteger)index
{
  // A stack arriving as the first child is adopted before it reaches a window (it would attach to the container
  // first); the full decision runs at the end of the mount transaction (the surface's contentDidChange).
  if (self.subviews.count == 0 && [childComponentView isKindOfClass:AstryxStackHostView.class]) {
    [_surface contentWillMountFirstStack:((AstryxStackHostView *)childComponentView).surface];
  }
  [super mountChildComponentView:childComponentView index:index];
}

- (void)unmountChildComponentView:(UIView<RCTComponentViewProtocol> *)childComponentView index:(NSInteger)index
{
  if ([childComponentView isKindOfClass:AstryxStackHostView.class]) {
    [_surface contentWillUnmountStack:((AstryxStackHostView *)childComponentView).surface];
  }
  [super unmountChildComponentView:childComponentView index:index];
}

#pragma mark Lifecycle

- (void)invalidate
{
  // React deleted the screen; the tabs host already dropped its tab (it rebuilds at the end of the transaction).
  [_surface releaseController];
}

@end

@implementation AstryxTabScreenFabricEvents {
  __weak AstryxTabScreenView *_screen;
}

- (instancetype)initWithScreen:(AstryxTabScreenView *)screen
{
  if ((self = [super init])) _screen = screen;
  return self;
}

- (void)onScreenInsetsChange:(NSString *)routeKey width:(double)width height:(double)height insets:(AstryxTabScreenSeamInsetsEventInsets *)insets verticalBarEdge:(NSString *)verticalBarEdge
{
  if (auto emitter = [_screen screenEmitter]) {
    emitter->onScreenInsetsChange({
        .routeKey = std::string(routeKey.UTF8String ?: ""),
        .width = width,
        .height = height,
        .insets = {.top = insets.top, .right = insets.right, .bottom = insets.bottom, .left = insets.left},
        .verticalBarEdge = std::string(verticalBarEdge.UTF8String ?: ""),
    });
  }
}

@end
