// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxVectorView: React Native's component view for the library's Vector (spec
// src/specs/AstryxVectorViewNativeComponent.ts). The reading, the CoreGraphics drawing and the Large Content image live
// in AstryxVectorSurfaceView (no React Native types), this view's content view; AstryxVectorSurfaceView.mm describes
// the behaviour.
//
// - Each update writes the props that changed through the generated AstryxVectorViewHost (the scene as the props'
//   UTF-8 bytes), then calls didUpdateProps once, after React Native's own props (the layer transform a mirrored view
//   gets) are applied.
// - onVectorError: the surface reports to this view (its event sink) once the event emitter is attached; Fabric applies
//   the first props before it, so a report waits in the surface until then, recycling included.
// - Large Content image: the control is the nearest React Native view above this one that shows the viewer
//   (`showsLargeContentViewer`, React Native's accessibilityShowsLargeContentViewer). Only a React Native view is
//   written to (a native host's own views between the glyph and its press, such as a glass effect's content view, are
//   walked through), and the walk stops at the surface's root view, so a view never writes to a UIKit host's view or
//   past its own surface (a Preview project's runtime cannot reach the app's chrome). This view's moves and layout
//   (where React Native sets the mirroring transform) reach the surface.
#import "AstryxVectorView.h"

#import "AstryxVectorSurfaceView.h"

#import <React/RCTRootComponentView.h>
#import <react/renderer/components/AstryxPlatformSpec/ComponentDescriptors.h>
#import <react/renderer/components/AstryxPlatformSpec/EventEmitters.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>
#import <react/renderer/components/AstryxPlatformSpec/RCTComponentViewHelpers.h>

#include <string>

using namespace facebook::react;

/** The nearest React Native ancestor of `view` showing the Large Content Viewer, inside its surface; nil when none. */
static UIView *_Nullable AstryxLargeContentTargetOf(UIView *view)
{
  for (UIView *ancestor = view.superview; ancestor != nil; ancestor = ancestor.superview) {
    if ([ancestor isKindOfClass:RCTRootComponentView.class]) return nil;
    // Only React Native's own views are written to; a native host's internal views (a glass effect's content view)
    // between the glyph and its press are walked through.
    if ([ancestor isKindOfClass:RCTViewComponentView.class] && ancestor.showsLargeContentViewer) return ancestor;
  }
  return nil;
}

@interface AstryxVectorView () <RCTAstryxVectorViewViewProtocol, AstryxVectorViewEvents>
@end

@implementation AstryxVectorView {
  AstryxVectorSurfaceView *_surface;
  /** The scene last written to the surface, compared byte for byte. */
  std::string _scene;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxVectorViewComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const AstryxVectorViewProps>();
    _props = defaultProps;
    _surface = [[AstryxVectorSurfaceView alloc] initWithFrame:self.bounds];
    _surface.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    _surface.ownerView = self;
    __weak AstryxVectorView *weakSelf = self;
    // The walk starts above this view (the component view), not above the surface inside it.
    _surface.largeContentTargetFinder = ^UIView *_Nullable(UIView *view) {
      AstryxVectorView *strongSelf = weakSelf;
      return strongSelf != nil ? AstryxLargeContentTargetOf(strongSelf) : nil;
    };
    self.contentView = _surface;
    self.userInteractionEnabled = NO;
  }
  return self;
}

- (void)prepareForRecycle
{
  [_surface prepareForReuse];
  [super prepareForRecycle];
  _scene.clear();
  // The recycled view's next emitter arrives after its first props: a report waits for it.
  _surface.eventSink = nil;
}

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps
{
  const auto &next = *std::static_pointer_cast<const AstryxVectorViewProps>(props);
  [super updateProps:props oldProps:oldProps];
  AstryxVectorSurfaceView *surface = _surface;
  if (next.scene != _scene) {
    _scene = next.scene;
    [surface setSceneData:[NSData dataWithBytes:_scene.data() length:_scene.size()]];
  }
  surface.isLargeContentImage = next.isLargeContentImage;
  [surface didUpdateProps];
}

- (void)updateEventEmitter:(const EventEmitter::Shared &)eventEmitter
{
  [super updateEventEmitter:eventEmitter];
  _surface.eventSink = self;
}

- (void)layoutSubviews
{
  [super layoutSubviews];
  [_surface ownerTransformDidChange];
}

- (void)didMoveToSuperview
{
  [super didMoveToSuperview];
  [_surface ancestorsDidChange];
}

#pragma mark AstryxVectorViewEvents

- (void)onVectorError:(NSString *)reason message:(NSString *)message
{
  if (!_eventEmitter) return;
  std::static_pointer_cast<const AstryxVectorViewEventEmitter>(_eventEmitter)
      ->onVectorError({.reason = std::string(reason.UTF8String), .message = std::string(message.UTF8String)});
}

@end
