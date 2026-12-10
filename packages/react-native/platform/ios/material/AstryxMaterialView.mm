// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxMaterialView: a background layer for the library's floating surfaces. It holds one UIVisualEffectView that
// fills its bounds and is clipped to `cornerRadius` (at most half the shorter side, continuous corners):
// - `glass` / `glassClear` on iOS 26+: UIGlassEffect (style regular / clear), `interactive` and `glassTint` applied;
// - below iOS 26, or `blur`: a system UIBlurEffect material chosen by `intensity` (ultra thin, thin, regular, thick,
//   chrome), which adapts to the trait collection;
// - `appearance` pins the effect view's user-interface style to the Astryx mode the surface sits in.
// The effect view handles Reduce Transparency itself; the library also paints opaque under it and never renders this
// view then. The library renders this view as a leaf behind the surface's content, so children are not expected; a
// child would mount above the effect view.
#import "AstryxMaterialView.h"

#import <React/RCTConversions.h>
#import <react/renderer/components/AstryxPlatformSpec/ComponentDescriptors.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>
#import <react/renderer/components/AstryxPlatformSpec/RCTComponentViewHelpers.h>

#import "AstryxMaterialSurfaceView.h"

using namespace facebook::react;

// The Fabric half: the UIKit work lives in AstryxMaterialSurfaceView (no React Native types), the bottom subview filling
// this view. Each update writes the props that changed since the last update through the generated
// AstryxMaterialViewHost, then calls didUpdateProps once; the tint goes through the surface's UIColor setter (React
// Native's colours may be dynamic).

@interface AstryxMaterialView () <RCTAstryxMaterialViewViewProtocol>
@end

// Codegen's enums and the seam's both list the spec's cases in order from 0: a case converts by value.
static_assert((int)AstryxMaterialViewVariant::Blur == AstryxMaterialViewSeamVariantBlur, "variant cases");
static_assert((int)AstryxMaterialViewIntensity::Chrome == AstryxMaterialViewSeamIntensityChrome, "intensity cases");
static_assert((int)AstryxMaterialViewAppearance::Dark == AstryxMaterialViewSeamAppearanceDark, "appearance cases");
static_assert((int)AstryxMaterialViewColorScheme::Dark == AstryxMaterialViewSeamColorSchemeDark, "colorScheme cases");

@implementation AstryxMaterialView {
  AstryxMaterialSurfaceView *_surface;
  // The props last written to the surface (null: none yet), diffed against each update.
  std::shared_ptr<const AstryxMaterialViewProps> _written;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxMaterialViewComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const AstryxMaterialViewProps>();
    _props = defaultProps;
    _surface = [[AstryxMaterialSurfaceView alloc] initWithFrame:self.bounds];
    _surface.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    [self insertSubview:_surface atIndex:0];
  }
  return self;
}

- (void)layoutSubviews
{
  [super layoutSubviews];
  _surface.frame = self.bounds;
}

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps
{
  static const AstryxMaterialViewProps defaults{};
  const auto nextShared = std::static_pointer_cast<const AstryxMaterialViewProps>(props);
  const AstryxMaterialViewProps &next = *nextShared;
  const AstryxMaterialViewProps &was = _written ? *_written : defaults;
  AstryxMaterialSurfaceView *surface = _surface;
  if (was.variant != next.variant) surface.variant = (AstryxMaterialViewSeamVariant)next.variant;
  if (was.intensity != next.intensity) surface.intensity = (AstryxMaterialViewSeamIntensity)next.intensity;
  if (was.appearance != next.appearance) surface.appearance = (AstryxMaterialViewSeamAppearance)next.appearance;
  if (was.colorScheme != next.colorScheme) surface.colorScheme = (AstryxMaterialViewSeamColorScheme)next.colorScheme;
  if (was.glassTint != next.glassTint) surface.glassTintUIColor = RCTUIColorFromSharedColor(next.glassTint);
  if (was.interactive != next.interactive) surface.interactive = next.interactive;
  if (was.cornerRadius != next.cornerRadius) surface.cornerRadius = next.cornerRadius;
  [surface didUpdateProps];
  _written = nextShared;
  [super updateProps:props oldProps:oldProps];
}

@end
