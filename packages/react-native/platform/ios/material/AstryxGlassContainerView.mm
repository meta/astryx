// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxGlassContainerView: a container for the library's glass surfaces that should read as one group (a floating
// tab bar's pill and the circle beside it). Its React children mount into the contentView of a UIVisualEffectView
// whose effect is UIGlassContainerEffect (iOS 26+, `spacing`): UIKit then draws the glass effect views inside it
// (AstryxMaterialView's) as one material that merges and morphs where shapes come within `spacing`, as SwiftUI's
// GlassEffectContainer does. Below iOS 26 the effect is nil and it is a plain container. The effect view fills the
// bounds and draws nothing of its own; a touch that hits no child passes through it (the container is often wider than
// its glass, laid across a screen's foot).
#import "AstryxGlassContainerView.h"

#import <react/renderer/components/AstryxPlatformSpec/ComponentDescriptors.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>
#import <react/renderer/components/AstryxPlatformSpec/RCTComponentViewHelpers.h>

#import "AstryxGlassContainerSurfaceView.h"

using namespace facebook::react;

// The Fabric half: the UIKit work lives in AstryxGlassContainerSurfaceView (no React Native types), which fills this
// view, through the generated AstryxGlassContainerViewHost; the children mount into its child host.

@interface AstryxGlassContainerView () <RCTAstryxGlassContainerViewViewProtocol>
@end

@implementation AstryxGlassContainerView {
  AstryxGlassContainerSurfaceView *_surface;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxGlassContainerViewComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const AstryxGlassContainerViewProps>();
    _props = defaultProps;
    _surface = [[AstryxGlassContainerSurfaceView alloc] initWithFrame:self.bounds];
    _surface.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    [self addSubview:_surface];
  }
  return self;
}

- (void)layoutSubviews
{
  [super layoutSubviews];
  _surface.frame = self.bounds;
}

- (void)mountChildComponentView:(UIView<RCTComponentViewProtocol> *)childComponentView index:(NSInteger)index
{
  [_surface.childHost insertSubview:childComponentView atIndex:index];
}

- (void)unmountChildComponentView:(UIView<RCTComponentViewProtocol> *)childComponentView index:(NSInteger)index
{
  [childComponentView removeFromSuperview];
}

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps
{
  const auto &next = *std::static_pointer_cast<const AstryxGlassContainerViewProps>(props);
  if (_surface.spacing != next.spacing) _surface.spacing = next.spacing;
  [_surface didUpdateProps];
  [super updateProps:props oldProps:oldProps];
}

@end
