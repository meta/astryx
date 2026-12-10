// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxDragItem: the Fabric component of a view the person can lift and drag, behind the library's
// platform/gestures/dragDrop seam (docs/architecture/drag-and-drop.md; the Android twin is
// android/…/dragdrop/AstryxDragItem.kt). The UIKit work lives in AstryxDragItemSurfaceView (no React Native types: the
// UIDragInteraction, the payload, the lift preview, the session's events and the VoiceOver drag source), which fills
// this view and holds its children. This view is its host: the lift preview is this view's snapshot and its
// accessibility element carries the drag source. When the session begins, React Native's touch is cancelled (as a
// scroll view's drag does), so a press inside the item does not fire after its lift.
// a11y-alternative: React Native's accessibilityActions prop — this RCTViewComponentView builds the VoiceOver custom actions
// from it, so the library component passes the actions that run what the gesture runs (docs/architecture/gesture-accessibility.md).
#import "AstryxDragItem.h"

#import <React/RCTConversions.h>
#import <react/renderer/components/AstryxPlatformSpec/ComponentDescriptors.h>
#import <react/renderer/components/AstryxPlatformSpec/EventEmitters.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>
#import <react/renderer/components/AstryxPlatformSpec/RCTComponentViewHelpers.h>

using namespace facebook::react;

@interface AstryxDragItem () <AstryxDragItemEvents>
@end

@implementation AstryxDragItem {
  AstryxDragItemSurfaceView *_surface;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxDragItemComponentDescriptor>();
}

+ (BOOL)shouldBeRecycled
{
  // Not recycled: a drag session in flight and its payload belong to this instance; a recycled view could end another
  // item's session. Each mount is a fresh view (AstryxViewRecyclingTests).
  return NO;
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const AstryxDragItemProps>();
    _props = defaultProps;
    _surface = [[AstryxDragItemSurfaceView alloc] initWithFrame:self.bounds];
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
  const auto &next = *std::static_pointer_cast<const AstryxDragItemProps>(props);
  AstryxDragItemSurfaceView *surface = _surface;
  surface.dragEnabled = next.dragEnabled;
  surface.itemId = RCTNSStringFromString(next.itemId);
  surface.itemType = RCTNSStringFromString(next.itemType);
  surface.itemText = RCTNSStringFromString(next.itemText);
  surface.crossApp = next.crossApp;
  surface.previewCornerRadius = next.previewCornerRadius;
  [super updateProps:props oldProps:oldProps];
  // After React Native's own props: the drag source is named by this view's accessibility label.
  [surface didUpdateProps];
}

- (void)layoutSubviews
{
  [super layoutSubviews];
  _surface.frame = self.bounds;
  [_surface updateAccessibilityDragSource];
}

#pragma mark - Events (AstryxDragItemEvents)

- (std::shared_ptr<const AstryxDragItemEventEmitter>)itemEmitter
{
  if (!_eventEmitter) return nullptr;
  return std::static_pointer_cast<const AstryxDragItemEventEmitter>(_eventEmitter);
}

- (void)onDragItemLift
{
  auto emitter = [self itemEmitter];
  if (emitter) emitter->onDragItemLift(AstryxDragItemEventEmitter::OnDragItemLift{});
}

- (void)onDragItemStart
{
  [self cancelReactTouches];
  auto emitter = [self itemEmitter];
  if (emitter) emitter->onDragItemStart(AstryxDragItemEventEmitter::OnDragItemStart{});
}

- (void)onDragItemEnd:(NSString *)operation dropped:(BOOL)dropped
{
  auto emitter = [self itemEmitter];
  if (emitter) emitter->onDragItemEnd(AstryxDragItemEventEmitter::OnDragItemEnd{.operation = operation.UTF8String, .dropped = (bool)dropped});
}

/** Cancels React Native's touch for the drag (as a scroll view's drag does), so a press inside does not fire. */
- (void)cancelReactTouches
{
  Class handler = NSClassFromString(@"RCTSurfaceTouchHandler");
  for (UIView *view = self.superview; view != nil; view = view.superview) {
    for (UIGestureRecognizer *recognizer in view.gestureRecognizers) {
      if (handler != nil && [recognizer isKindOfClass:handler]) {
        recognizer.enabled = NO;
        recognizer.enabled = YES;
        return;
      }
    }
  }
}

@end

Class<RCTComponentViewProtocol> AstryxDragItemCls(void)
{
  return AstryxDragItem.class;
}
