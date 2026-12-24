// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxPresentationHostView: React Native's half of the presentation host. Presenting, the sheet, the status bar
// request, dismissal and focus are AstryxPresentationHostSurfaceView's (no React Native types); this view sits in the page
// with no size and takes no touches.
//
// Props: each update writes the props that changed through the seam (AstryxPresentationHostHost), in spec order
// (`appearance` on every update), then calls didUpdateProps once. Children: the React children mount into the surface's
// content view, which carries React Native's own surface touch handler (it presents outside the root view, as Modal's
// content does). Size: as in React Native's Modal, the shadow node takes the presented view's bounds as state
// (AstryxPresentationHostShadowNode.h), synchronously (unstable_Immediate), so the first presented frame is laid out at
// the real size. The surface hears when this view is in its page (its superview) and when Fabric deletes it.
#import "AstryxPresentationHostView.h"
#import "AstryxPresentationHostSurfaceView.h"

#import <React/RCTConversions.h>
#import <React/RCTSurfaceTouchHandler.h>
#import <React/RCTUtils.h>
#import <react/renderer/components/AstryxPlatformSpec/RCTComponentViewHelpers.h>

#import "AstryxPresentationHostShadowNode.h"

#include <string>

using namespace facebook::react;

namespace facebook::react {
extern const char AstryxPresentationHostComponentName[] = "AstryxPresentationHost";
}

/** React Native's side of the seam's events: forwards each to the host's Fabric event emitter. */
@interface AstryxPresentationHostFabricEvents : NSObject <AstryxPresentationHostEvents>
- (instancetype)initWithHost:(AstryxPresentationHostView *)host;
@end

@interface AstryxPresentationHostView () <AstryxPresentationHostEngine>
- (std::shared_ptr<const facebook::react::AstryxPresentationHostEventEmitter>)hostEmitter;
@end

@implementation AstryxPresentationHostView {
  AstryxPresentationHostSurfaceView *_surface;
  AstryxPresentationHostShadowNode::ConcreteState::Shared _state;
  RCTSurfaceTouchHandler *_touchHandler;
  /** React Native's event forwarder (the surface's sink is weak). */
  AstryxPresentationHostFabricEvents *_fabricEvents;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxPresentationHostComponentDescriptor>();
}

+ (BOOL)shouldBeRecycled
{
  return NO;
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if ((self = [super initWithFrame:frame])) {
    _props = AstryxPresentationHostShadowNode::defaultSharedProps();
    _surface = [AstryxPresentationHostSurfaceView new];
    _surface.engine = self;
    // Which runtime a presentation is for is asked of this view (its runtime's registry knows it by its tag).
    _surface.ownerView = self;
    _fabricEvents = [[AstryxPresentationHostFabricEvents alloc] initWithHost:self];
    _surface.eventSink = _fabricEvents;
    // The seam's values start at the props' defaults, as React Native's previous props do.
    [self writeSeamProps:static_cast<const AstryxPresentationHostProps &>(*_props) all:YES];
    [self addSubview:_surface];
  }
  return self;
}

/**
 * Fabric deletes the host (it is never recycled): a window it still has up leaves with it (the surface's
 * engineDidDelete).
 */
- (void)invalidate
{
  [_surface engineDidDelete];
  [super invalidate];
}

/** The host itself is never a touch target: the page under it stays interactive. */
- (UIView *)hitTest:(CGPoint)point withEvent:(UIEvent *)event
{
  return nil;
}

- (std::shared_ptr<const AstryxPresentationHostEventEmitter>)hostEmitter
{
  if (!_eventEmitter) return nullptr;
  return std::static_pointer_cast<const AstryxPresentationHostEventEmitter>(_eventEmitter);
}

#pragma mark Props

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps
{
  [super updateProps:props oldProps:oldProps];
  [self writeSeamProps:static_cast<const AstryxPresentationHostProps &>(*props) all:NO];
  [_surface didUpdateProps];
}

/** React Native's codegen enum as the seam's: both list the spec's cases in spec order. */
template <typename Seam, typename Codegen>
static Seam AstryxPresentationSeamCase(Codegen value)
{
  return (Seam)(NSInteger)value;
}

/**
 * React Native's props through the seam (AstryxPresentationHostHost), in spec order: those that changed (all of them
 * with `all`); `appearance` on every update. Its accent stays React Native's (nothing on iOS reads it here).
 */
- (void)writeSeamProps:(const AstryxPresentationHostProps &)next all:(BOOL)all
{
  AstryxPresentationHostSurfaceView *surface = _surface;
#define ASTRYX_SEAM_VALUE(prop) \
  if (all || next.prop != surface.prop) surface.prop = next.prop;
#define ASTRYX_SEAM_ENUM(prop, type) \
  if (all || AstryxPresentationSeamCase<type>(next.prop) != surface.prop) surface.prop = AstryxPresentationSeamCase<type>(next.prop);
  ASTRYX_SEAM_ENUM(kind, AstryxPresentationHostSeamKind)
  ASTRYX_SEAM_ENUM(presentationStyle, AstryxPresentationHostSeamPresentationStyle)
  if (all || AstryxPresentationSeamCase<AstryxPresentationHostSeamAnimation>(next.animation) != surface.animationProp) {
    surface.animationProp = AstryxPresentationSeamCase<AstryxPresentationHostSeamAnimation>(next.animation);
  }
  ASTRYX_SEAM_VALUE(statusBarHidden)
  ASTRYX_SEAM_ENUM(statusBarStyle, AstryxPresentationHostSeamStatusBarStyle)
  ASTRYX_SEAM_VALUE(isPresented)
  ASTRYX_SEAM_VALUE(isModal)
  ASTRYX_SEAM_VALUE(canDismiss)
  surface.appearance = [[AstryxPresentationHostSeamAppearance alloc] initWithColorScheme:RCTNSStringFromString(next.appearance.colorScheme)
                                                                            themeName:RCTNSStringFromString(next.appearance.themeName)
                                                                               accent:AstryxSeamColorUnset()
                                                                               radius:next.appearance.radius];
  ASTRYX_SEAM_ENUM(colorScheme, AstryxPresentationHostSeamColorScheme)
  ASTRYX_SEAM_VALUE(estimatedWidth)
  ASTRYX_SEAM_VALUE(estimatedHeight)
  ASTRYX_SEAM_ENUM(sheetTallest, AstryxPresentationHostSeamSheetTallest)
  NSMutableArray<NSNumber *> *heights = [NSMutableArray arrayWithCapacity:next.sheetHeights.size()];
  for (Float height : next.sheetHeights) [heights addObject:@((double)height)];
  if (all || ![heights isEqualToArray:surface.sheetHeights ?: @[]]) surface.sheetHeights = heights;
  ASTRYX_SEAM_VALUE(sheetFitHeight)
  ASTRYX_SEAM_VALUE(sheetSelectedIndex)
  ASTRYX_SEAM_VALUE(sheetGrabber)
  ASTRYX_SEAM_VALUE(sheetScrollExpands)
  ASTRYX_SEAM_VALUE(sheetCornerRadius)
  ASTRYX_SEAM_VALUE(sheetCovered)
  ASTRYX_SEAM_VALUE(sheetRetained)
#undef ASTRYX_SEAM_VALUE
#undef ASTRYX_SEAM_ENUM
}

#pragma mark State, children, placement

- (void)updateState:(const State::Shared &)state oldState:(const State::Shared &)oldState
{
  _state = std::static_pointer_cast<const AstryxPresentationHostShadowNode::ConcreteState>(state);
}

- (void)mountChildComponentView:(UIView<RCTComponentViewProtocol> *)childComponentView index:(NSInteger)index
{
  [_surface.contentView insertSubview:childComponentView atIndex:index];
}

- (void)unmountChildComponentView:(UIView<RCTComponentViewProtocol> *)childComponentView index:(NSInteger)index
{
  [childComponentView removeFromSuperview];
}

- (void)didMoveToSuperview
{
  [super didMoveToSuperview];
  _surface.placed = self.superview != nil;
}

#pragma mark AstryxPresentationHostEngine

- (void)presentationHost:(AstryxPresentationHostSurfaceView *)host didCreateContentView:(UIView *)contentView
{
  _touchHandler = [RCTSurfaceTouchHandler new];
  [_touchHandler attachToView:contentView];
}

/** The key window, as React Native resolves it (the safe area's fallback only). */
- (UIWindow *)presentationHostFallbackWindow:(AstryxPresentationHostSurfaceView *)host
{
  return RCTKeyWindow();
}

/** The React subtree lays out at the presented view's size, before the next frame (unstable_Immediate). */
- (void)presentationHost:(AstryxPresentationHostSurfaceView *)host presentedSize:(CGSize)size
{
  if (_state != nullptr) {
    _state->updateState(AstryxPresentationHostState{RCTSizeFromCGSize(size)}, EventQueue::UpdateMode::unstable_Immediate);
  }
}

@end

@implementation AstryxPresentationHostFabricEvents {
  __weak AstryxPresentationHostView *_host;
}

- (instancetype)initWithHost:(AstryxPresentationHostView *)host
{
  if ((self = [super init])) _host = host;
  return self;
}

- (void)onPresent
{
  if (auto emitter = [_host hostEmitter]) emitter->onPresent({});
}

- (void)onDismissAttempt:(NSString *)reason
{
  if (auto emitter = [_host hostEmitter]) emitter->onDismissAttempt({.reason = std::string(reason.UTF8String ?: "")});
}

- (void)onUserDismiss:(NSString *)reason
{
  if (auto emitter = [_host hostEmitter]) emitter->onUserDismiss({.reason = std::string(reason.UTF8String ?: "")});
}

- (void)onDismissed
{
  if (auto emitter = [_host hostEmitter]) emitter->onDismissed({});
}

- (void)onDetentChange:(int32_t)index
{
  if (auto emitter = [_host hostEmitter]) emitter->onDetentChange({.index = (int)index});
}

@end
