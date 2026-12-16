// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxIconView: React Native's component view for the library's Icon (a theme icon mask). The drawing, the cache, the
// tint, mirroring and the Preview boundary live in AstryxIconSurfaceView (no React Native types), a subview filling
// this view; AstryxIconSurfaceView.mm describes the behaviour.
//
// - Each update writes the props that changed through the generated AstryxIconViewHost, in spec order, then calls
//   didUpdateProps once; the colour goes through the surface's UIColor setter, so a dynamic colour still follows light
//   and dark.
// - The surface asks about this view (its `ownerView`) for the runtime the icon belongs to: the Preview package's
//   resolver knows React Native's component views, not their subviews.
// - Recycling (Fabric reuses views): prepareForRecycle clears the surface's image and URI.
#import "AstryxIconView.h"

#import "AstryxIconSurfaceView.h"

#import <React/RCTConversions.h>
#import <react/renderer/components/AstryxPlatformSpec/ComponentDescriptors.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>
#import <react/renderer/components/AstryxPlatformSpec/RCTComponentViewHelpers.h>

using namespace facebook::react;

@interface AstryxIconView () <RCTAstryxIconViewViewProtocol>
@end

@implementation AstryxIconView {
  AstryxIconSurfaceView *_surface;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxIconViewComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const AstryxIconViewProps>();
    _props = defaultProps;
    // The surface fills this view's bounds (not React Native's content frame, which padding and borders inset).
    _surface = [[AstryxIconSurfaceView alloc] initWithFrame:self.bounds];
    _surface.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    _surface.ownerView = self;
    [self addSubview:_surface];
  }
  return self;
}

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps
{
  const auto &next = *std::static_pointer_cast<const AstryxIconViewProps>(props);
  AstryxIconSurfaceView *surface = _surface;
  // Every prop but the colour goes through the seam, changed ones only, in spec order; the colour keeps React Native's
  // own UIColor.
  NSString *uri = RCTNSStringFromStringNilIfEmpty(next.uri);
  if (!(uri == surface.uri || [uri isEqualToString:surface.uri])) surface.uri = uri;
  if ((double)next.scale != surface.scale) surface.scale = next.scale;
  surface.tintUIColor = RCTUIColorFromSharedColor(next.tintColor);
  if ((BOOL)next.mirrored != surface.mirrored) surface.mirrored = next.mirrored;
  [surface didUpdateProps];
  [super updateProps:props oldProps:oldProps];
}

- (void)prepareForRecycle
{
  [super prepareForRecycle];
  [_surface prepareForReuse];
}

@end
