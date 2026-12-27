// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxTabAccessoryView: the tabs host's bottom accessory, React Native's half (the navigation design §3.4, host
// contract §3.6). The view UIKit holds, the placement and the chrome request are AstryxTabAccessorySurfaceView's (no
// React Native types); this component view sits inside it at (0, 0). The shadow node is root-kind with its size as state
// (AstryxTabShadowNodes.h): the surface reports its size at every layout and this view writes it as state, synchronously,
// whenever it differs from the state's, so the subtree lays out at the accessory's size in either placement. The
// placement event goes out once Fabric's emitter exists (the surface hears of a sink only then).
#import "AstryxTabAccessoryView.h"
#import "AstryxTabAccessorySurfaceView.h"

#import <React/RCTConversions.h>
#import <react/renderer/components/AstryxPlatformSpec/RCTComponentViewHelpers.h>

#import "AstryxTabShadowNodes.h"

using namespace facebook::react;

namespace facebook::react {
// AstryxTabAccessoryComponentName: defined in common/cpp/AstryxNavigation/AstryxTabShadowNodes.cpp (shared with Android).
}

/** React Native's side of the seam's events: forwards each to the accessory's Fabric event emitter. */
@interface AstryxTabAccessoryFabricEvents : NSObject <AstryxTabAccessoryEvents>
- (instancetype)initWithAccessory:(AstryxTabAccessoryView *)accessory;
@end

@interface AstryxTabAccessoryView () <AstryxTabAccessoryLayoutHandler>
- (std::shared_ptr<const facebook::react::AstryxTabAccessoryEventEmitter>)accessoryEmitter;
@end

@implementation AstryxTabAccessoryView {
  AstryxTabAccessorySurfaceView *_surface;
  AstryxTabAccessoryShadowNode::ConcreteState::Shared _state;
  /** React Native's event forwarder (the surface's sink is weak); the surface's sink once the emitter exists. */
  AstryxTabAccessoryFabricEvents *_fabricEvents;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxTabAccessoryComponentDescriptor>();
}

+ (BOOL)shouldBeRecycled
{
  return NO;
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if ((self = [super initWithFrame:frame])) {
    _props = AstryxTabAccessoryShadowNode::defaultSharedProps();
    _fabricEvents = [[AstryxTabAccessoryFabricEvents alloc] initWithAccessory:self];
    _surface = [AstryxTabAccessorySurfaceView new];
    _surface.layoutHandler = self;
    [_surface addSubview:self];
  }
  return self;
}

- (AstryxTabAccessorySurfaceView *)surface
{
  return _surface;
}

- (UIView *)accessoryContentView
{
  return _surface;
}

/** How often the surface left its window (the hosted tests read it). */
- (NSUInteger)contentWindowDetachCount
{
  return _surface.windowDetachCount;
}

- (std::shared_ptr<const AstryxTabAccessoryEventEmitter>)accessoryEmitter
{
  if (!_eventEmitter) return nullptr;
  return std::static_pointer_cast<const AstryxTabAccessoryEventEmitter>(_eventEmitter);
}

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps
{
  const auto &next = *std::static_pointer_cast<const AstryxTabAccessoryProps>(props);
  BOOL hidden = next.isChromeHidden;
  [super updateProps:props oldProps:oldProps];
  // The prop goes through the seam (AstryxTabAccessoryHost), only when it changed.
  if (hidden != _surface.isChromeHidden) _surface.isChromeHidden = hidden;
  [_surface didUpdateProps];
}

- (void)updateState:(const State::Shared &)state oldState:(const State::Shared &)oldState
{
  _state = std::static_pointer_cast<const AstryxTabAccessoryShadowNode::ConcreteState>(state);
  [_surface layoutMayHaveChanged];
  [_surface placementMayHaveChanged];
}

- (void)updateEventEmitter:(const EventEmitter::Shared &)eventEmitter
{
  [super updateEventEmitter:eventEmitter];
  if ([self accessoryEmitter]) _surface.eventSink = _fabricEvents;
  [_surface placementMayHaveChanged];
}

/** The surface's size becomes state, synchronously, whenever it differs from the state's. */
- (BOOL)tabAccessory:(AstryxTabAccessorySurfaceView *)accessory layoutAtSize:(CGSize)size
{
  if (_state == nullptr) return NO;
  if (_state->getData().size == RCTSizeFromCGSize(size)) return NO;
  _state->updateState(AstryxTabSizeState{RCTSizeFromCGSize(size)}, EventQueue::UpdateMode::unstable_Immediate);
  return YES;
}

- (void)invalidate
{
  [_surface releaseContent];
}

@end


@implementation AstryxTabAccessoryFabricEvents {
  __weak AstryxTabAccessoryView *_accessory;
}

- (instancetype)initWithAccessory:(AstryxTabAccessoryView *)accessory
{
  if ((self = [super init])) _accessory = accessory;
  return self;
}

- (void)onTabAccessoryPlacementChange:(AstryxTabAccessorySeamPlacementEventPlacement)placement
{
  auto emitter = [_accessory accessoryEmitter];
  if (!emitter) return;
  emitter->onTabAccessoryPlacementChange({
      .placement = placement == AstryxTabAccessorySeamPlacementEventPlacementInline
          ? AstryxTabAccessoryEventEmitter::OnTabAccessoryPlacementChangePlacement::Inline
          : AstryxTabAccessoryEventEmitter::OnTabAccessoryPlacementChangePlacement::Expanded,
  });
}

@end
