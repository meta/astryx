// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxDropZone: the Fabric component of a view that receives dragged items, behind the library's
// platform/gestures/dragDrop seam (docs/architecture/drag-and-drop.md; the Android twin is
// android/…/dragdrop/AstryxDropZone.kt). The UIKit work lives in AstryxDropZoneSurfaceView (no React Native types: the
// UIDropInteraction, the accepted sessions, the proposals, the auto-scroll and the VoiceOver drop point), which fills
// this view and holds its children; this view is its host (its accessibility element carries the drop point) and turns
// its events into the component's events.
#import "AstryxDropZone.h"
#import "AstryxDropZoneSurfaceView.h"

#import <React/RCTConversions.h>
#import <react/renderer/components/AstryxPlatformSpec/ComponentDescriptors.h>
#import <react/renderer/components/AstryxPlatformSpec/EventEmitters.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>
#import <react/renderer/components/AstryxPlatformSpec/RCTComponentViewHelpers.h>

using namespace facebook::react;

@interface AstryxDropZone () <AstryxDropZoneEvents>
@end

@implementation AstryxDropZone {
  AstryxDropZoneSurfaceView *_surface;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxDropZoneComponentDescriptor>();
}

+ (BOOL)shouldBeRecycled
{
  return NO;
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const AstryxDropZoneProps>();
    _props = defaultProps;
    _surface = [[AstryxDropZoneSurfaceView alloc] initWithFrame:self.bounds];
    _surface.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    _surface.hostView = self;
    _surface.eventSink = self;
    [self addSubview:_surface];
  }
  return self;
}

- (void)mountChildComponentView:(UIView<RCTComponentViewProtocol> *)childComponentView index:(NSInteger)index
{
  [_surface insertSubview:childComponentView atIndex:index];
}

- (void)unmountChildComponentView:(UIView<RCTComponentViewProtocol> *)childComponentView index:(NSInteger)index
{
  [childComponentView removeFromSuperview];
}

- (UIView *)hitTest:(CGPoint)point withEvent:(UIEvent *)event
{
  // The surface is this view's own box: a touch on it is this view's (React Native finds the touched component from it).
  UIView *hit = [super hitTest:point withEvent:event];
  return hit == _surface ? self : hit;
}

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps
{
  const auto &next = *std::static_pointer_cast<const AstryxDropZoneProps>(props);
  AstryxDropZoneSurfaceView *surface = _surface;
  surface.dropEnabled = next.dropEnabled;
  NSMutableArray<NSString *> *types = [NSMutableArray arrayWithCapacity:next.acceptTypes.size()];
  for (const auto &type : next.acceptTypes) [types addObject:RCTNSStringFromString(type)];
  surface.acceptTypes = types;
  surface.acceptsText = next.acceptsText;
  surface.dropOperation = next.dropOperation == AstryxDropZoneDropOperation::Copy ? AstryxDropZoneSeamDropOperationCopy : AstryxDropZoneSeamDropOperationMove;
  surface.autoScrollEdge = next.autoScrollEdge;
  [super updateProps:props oldProps:oldProps];
  // After React Native's own props: the drop point is named by this view's accessibility label.
  [surface didUpdateProps];
}

- (void)layoutSubviews
{
  [super layoutSubviews];
  _surface.frame = self.bounds;
  [_surface updateAccessibilityDropPoint];
}

#pragma mark - Events (AstryxDropZoneEvents)

- (std::shared_ptr<const AstryxDropZoneEventEmitter>)zoneEmitter
{
  if (!_eventEmitter) return nullptr;
  return std::static_pointer_cast<const AstryxDropZoneEventEmitter>(_eventEmitter);
}

- (void)onDropZoneEnter:(double)x y:(double)y itemId:(NSString *)itemId itemType:(NSString *)itemType
{
  auto emitter = [self zoneEmitter];
  if (emitter) emitter->onDropZoneEnter(AstryxDropZoneEventEmitter::OnDropZoneEnter{.x = x, .y = y, .itemId = itemId.UTF8String ?: "", .itemType = itemType.UTF8String ?: ""});
}

- (void)onDropZoneMove:(double)x y:(double)y itemId:(NSString *)itemId itemType:(NSString *)itemType
{
  auto emitter = [self zoneEmitter];
  if (emitter) emitter->onDropZoneMove(AstryxDropZoneEventEmitter::OnDropZoneMove{.x = x, .y = y, .itemId = itemId.UTF8String ?: "", .itemType = itemType.UTF8String ?: ""});
}

- (void)onDropZoneLeave:(NSString *)itemId
{
  auto emitter = [self zoneEmitter];
  if (emitter) emitter->onDropZoneLeave(AstryxDropZoneEventEmitter::OnDropZoneLeave{.itemId = itemId.UTF8String ?: ""});
}

- (void)onDropZonePerform:(double)x y:(double)y itemId:(NSString *)itemId itemType:(NSString *)itemType text:(NSString *)text
{
  auto emitter = [self zoneEmitter];
  if (emitter) emitter->onDropZonePerform(AstryxDropZoneEventEmitter::OnDropZonePerform{.x = x, .y = y, .itemId = itemId.UTF8String ?: "", .itemType = itemType.UTF8String ?: "", .text = text.UTF8String ?: ""});
}

@end

Class<RCTComponentViewProtocol> AstryxDropZoneCls(void)
{
  return AstryxDropZone.class;
}
