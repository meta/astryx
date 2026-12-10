// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxGlassView: a glass surface whose React children live inside the glass (app-drawn tab bars and
// headers get real, interactive Liquid Glass). AstryxMaterialView stays as the leaf material behind content.
//
// iOS 26+: the view holds a UIVisualEffectView whose effect is UIGlassEffect (style regular / clear, tintColor,
// interactive) and mounts its React children into that effect view's contentView (through a child host that keeps them
// at their React Native positions). UIKit's interactive glass responds to touches whose hit view is inside the effect
// view, so a press on a Pressable inside the glass both reaches React Native (its touch handler is a recognizer on the
// root view) and makes the glass respond. The glass's shape is its effect view's frame and corner configuration:
// - `cornerRadius` (continuous, at most half the short side) or `shape: capsule` / a negative radius (a capsule);
// - `materialized`: the effect is the glass or nothing; a change while on screen animates `effect` in a UIView
//   animation, which is UIKit's materialize / dematerialize (a tint change on shown glass cross-fades the same way);
// - `animatesLayout`: when a mounting transaction moves the glass on screen — its own frame, or any ancestor's (a
//   wrapper View) — the effect view starts where the glass was and springs to its new place and size, so glass in an
//   AstryxGlassContainerView morphs with its neighbours. The view's box is compared in the nearest glass container's
//   space (else the nearest scroll view's, else the window's), read before and after each transaction
//   (RCTMountingTransactionObserving); a commit that changes only the morph (morphFrom / morphTo / progress) does not
//   spring. The child host
//   springs by the opposite offset, so the children stay where React Native laid them out. Reduce Motion: no spring;
//   the glass takes its new shape at once;
// - `morphFrom` / `morphTo` + `progress`: the effect view takes the interpolated rect and corner radius inside the
//   view, applied on every props update (a native-driver Animated value updates props on the UI thread; a later React
//   commit does not put back the JavaScript value while Animated manages `progress`).
// Below iOS 26: a system UIBlurEffect material (`intensity`, as AstryxMaterialView) with a hairline edge, clipped to the
// shape, behind a child host that is the effect view's sibling (there is no interactive response to reach).
// `colorScheme` pins the effect view's user-interface style to the Astryx mode (`light` / `dark`) or follows the trait
// collection (`unspecified`, the default). Reduce Transparency: UIKit draws the glass and the blur opaque itself; the library
// paints its opaque surface instead (README "Glass view").
//
// Hit testing (React Native's pointerEvents): a touch on a child reaches the child wherever it is (not limited to the
// glass's current shape). Where no child is: `auto` — inside the shown glass's shape the glass is the target (a view in
// its contentView, so React Native's touch goes to this view and the interactive glass responds), outside it the touch
// passes through; `box-none` — always passes through (wide bars over content); `none` / `box-only` as React Native.
#import "AstryxGlassView.h"

#import <React/RCTConversions.h>
#import <React/RCTMountingTransactionObserving.h>
#import <react/renderer/components/AstryxPlatformSpec/ComponentDescriptors.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>
#import <react/renderer/components/AstryxPlatformSpec/RCTComponentViewHelpers.h>

#import "AstryxGlassSurfaceView.h"

using namespace facebook::react;

// The Fabric half: the UIKit work lives in AstryxGlassSurfaceView (no React Native types), which fills this view. Each
// update writes the props that changed since the last update through the generated AstryxGlassViewHost, then calls
// didUpdateProps once; the tint goes through the surface's UIColor setter (React Native's colours may be dynamic).
// Children mount into the surface's child host; layout changes and mounting transactions are passed on.

static AstryxGlassViewSeamGlassShapeRect *AstryxGlassShapeRecord(Float x, Float y, Float width, Float height, Float cornerRadius)
{
  return [[AstryxGlassViewSeamGlassShapeRect alloc] initWithX:x y:y width:width height:height cornerRadius:cornerRadius];
}

// Codegen's enums and the seam's both list the spec's cases in order from 0: a case converts by value.
static_assert((int)AstryxGlassViewVariant::Clear == AstryxGlassViewSeamVariantClear, "variant cases");
static_assert((int)AstryxGlassViewShape::Capsule == AstryxGlassViewSeamShapeCapsule, "shape cases");
static_assert((int)AstryxGlassViewIntensity::Chrome == AstryxGlassViewSeamIntensityChrome, "intensity cases");
static_assert((int)AstryxGlassViewColorScheme::Dark == AstryxGlassViewSeamColorSchemeDark, "colorScheme cases");

@interface AstryxGlassView () <RCTAstryxGlassViewViewProtocol, RCTMountingTransactionObserving>
@end

@implementation AstryxGlassView {
  AstryxGlassSurfaceView *_surface;
  // The props last written to the surface (null: none yet), diffed against each update.
  std::shared_ptr<const AstryxGlassViewProps> _written;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxGlassViewComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const AstryxGlassViewProps>();
    _props = defaultProps;
    _surface = [[AstryxGlassSurfaceView alloc] initWithFrame:self.bounds];
    _surface.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    [self addSubview:_surface];
  }
  return self;
}

#pragma mark - Children

- (void)mountChildComponentView:(UIView<RCTComponentViewProtocol> *)childComponentView index:(NSInteger)index
{
  [_surface.childHost insertSubview:childComponentView atIndex:index];
}

- (void)unmountChildComponentView:(UIView<RCTComponentViewProtocol> *)childComponentView index:(NSInteger)index
{
  [childComponentView removeFromSuperview];
}

#pragma mark - Hit testing

- (UIView *)hitTest:(CGPoint)point withEvent:(UIEvent *)event
{
  if (!self.userInteractionEnabled || self.hidden || self.alpha < 0.01) {
    return nil;
  }
  PointerEventsMode mode = _props->pointerEvents;
  if (mode == PointerEventsMode::None || mode == PointerEventsMode::BoxOnly) {
    // `none`: nothing inside is touchable; `box-only`: the view itself is the target (React Native's own rule).
    return [super hitTest:point withEvent:event];
  }
  // A child wherever it is; then, for `auto`, the glass inside its shape (`box-none` always passes through).
  UIView *hit = [_surface hitTestChildrenAndGlass:[_surface convertPoint:point fromView:self]
                                      passThrough:mode == PointerEventsMode::BoxNone
                                        withEvent:event];
  // Below iOS 26 the glass itself answers with the surface: the touch's target is this component view, as before.
  return hit == _surface ? self : hit;
}

#pragma mark - Layout and mounting transactions

- (void)updateLayoutMetrics:(const LayoutMetrics &)layoutMetrics oldLayoutMetrics:(const LayoutMetrics &)oldLayoutMetrics
{
  [super updateLayoutMetrics:layoutMetrics oldLayoutMetrics:oldLayoutMetrics];
  [UIView performWithoutAnimation:^{
    self->_surface.frame = self.bounds;
  }];
  [_surface boundsDidChange];
}

- (void)mountingTransactionWillMount:(const MountingTransaction &)transaction withSurfaceTelemetry:(const SurfaceTelemetry &)surfaceTelemetry
{
  [_surface captureLayoutBeforeChanges];
}

- (void)mountingTransactionDidMount:(const MountingTransaction &)transaction withSurfaceTelemetry:(const SurfaceTelemetry &)surfaceTelemetry
{
  [_surface springIfMovedAfterChanges];
}

#pragma mark - Props

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps
{
  static const AstryxGlassViewProps defaults{};
  const auto nextShared = std::static_pointer_cast<const AstryxGlassViewProps>(props);
  const AstryxGlassViewProps &next = *nextShared;
  const AstryxGlassViewProps &was = _written ? *_written : defaults;
  AstryxGlassSurfaceView *surface = _surface;
  if (was.variant != next.variant) surface.variant = (AstryxGlassViewSeamVariant)next.variant;
  if (was.glassTint != next.glassTint) surface.glassTintUIColor = RCTUIColorFromSharedColor(next.glassTint);
  if (was.interactive != next.interactive) surface.interactive = next.interactive;
  if (was.cornerRadius != next.cornerRadius) surface.cornerRadius = next.cornerRadius;
  if (was.shape != next.shape) surface.shape = (AstryxGlassViewSeamShape)next.shape;
  if (was.materialized != next.materialized) surface.materialized = next.materialized;
  if (was.animatesLayout != next.animatesLayout) surface.animatesLayout = next.animatesLayout;
  const auto &from = next.morphFrom;
  const auto &wasFrom = was.morphFrom;
  if (!_written || wasFrom.x != from.x || wasFrom.y != from.y || wasFrom.width != from.width || wasFrom.height != from.height ||
      wasFrom.cornerRadius != from.cornerRadius) {
    surface.morphFrom = AstryxGlassShapeRecord(from.x, from.y, from.width, from.height, from.cornerRadius);
  }
  const auto &to = next.morphTo;
  const auto &wasTo = was.morphTo;
  if (!_written || wasTo.x != to.x || wasTo.y != to.y || wasTo.width != to.width || wasTo.height != to.height ||
      wasTo.cornerRadius != to.cornerRadius) {
    surface.morphTo = AstryxGlassShapeRecord(to.x, to.y, to.width, to.height, to.cornerRadius);
  }
  // A native-driver Animated value owns `progress` once it has updated it (React Native marks the key during its own
  // UI-thread updates, and clears the mark while applying one): a later React commit keeps the native value. Compared
  // with the surface's own value, which an Animated update may have moved past the last React commit.
  if (![self.propKeysManagedByAnimated_DO_NOT_USE_THIS_IS_BROKEN containsObject:@"progress"] && surface.progress != next.progress) {
    surface.progress = next.progress;
  }
  if (was.intensity != next.intensity) surface.intensity = (AstryxGlassViewSeamIntensity)next.intensity;
  if (was.colorScheme != next.colorScheme) surface.colorScheme = (AstryxGlassViewSeamColorScheme)next.colorScheme;
  [surface didUpdateProps];
  _written = nextShared;

  [super updateProps:props oldProps:oldProps];
}

- (void)prepareForRecycle
{
  [super prepareForRecycle];
  [_surface prepareForReuse];
}

@end
