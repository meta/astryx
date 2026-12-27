// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxGlassSurfaceView: the glass view's UIKit half (AstryxGlassView.mm describes the behaviour). It knows no engine:
// it adopts the generated AstryxGlassViewHost (typed props in, didUpdateProps once per update), holds the children in
// `childHost`, and takes layout and batch notifications from the engine that hosts it.
#import "AstryxGlassSurfaceView.h"

#import "AstryxSeamColor.h"

#import "AstryxGlassContainerSurfaceView.h"

static UIBlurEffectStyle AstryxGlassBlurStyle(AstryxGlassViewSeamIntensity intensity)
{
  switch (intensity) {
    case AstryxGlassViewSeamIntensityUltraThin: return UIBlurEffectStyleSystemUltraThinMaterial;
    case AstryxGlassViewSeamIntensityThin: return UIBlurEffectStyleSystemThinMaterial;
    case AstryxGlassViewSeamIntensityRegular: return UIBlurEffectStyleSystemMaterial;
    case AstryxGlassViewSeamIntensityThick: return UIBlurEffectStyleSystemThickMaterial;
    case AstryxGlassViewSeamIntensityChrome: return UIBlurEffectStyleSystemChromeMaterial;
  }
  return UIBlurEffectStyleSystemMaterial;
}

/** One shape of the glass in the view's own points; a negative radius is half the short side (a capsule). */
struct AstryxGlassShape {
  CGRect rect;
  CGFloat radius;
};

static CGFloat AstryxGlassResolvedRadius(CGRect rect, CGFloat radius)
{
  CGFloat half = MAX(0, MIN(rect.size.width, rect.size.height) / 2);
  return radius < 0 ? half : MIN(radius, half);
}

static CGFloat AstryxGlassLerp(CGFloat from, CGFloat to, CGFloat t)
{
  return from + (to - from) * t;
}

static BOOL AstryxGlassRectsClose(CGRect a, CGRect b)
{
  return fabs(a.origin.x - b.origin.x) < 0.5 && fabs(a.origin.y - b.origin.y) < 0.5 && fabs(a.size.width - b.size.width) < 0.5 &&
      fabs(a.size.height - b.size.height) < 0.5;
}

/** The children's host: never a touch target itself; its children are hit wherever they are (overflow included). */
@interface AstryxGlassChildHost : UIView
@end

@implementation AstryxGlassChildHost
- (UIView *)hitTest:(CGPoint)point withEvent:(UIEvent *)event
{
  if (!self.userInteractionEnabled || self.hidden) {
    return nil;
  }
  for (UIView *subview in [self.subviews reverseObjectEnumerator]) {
    UIView *hit = [subview hitTest:[subview convertPoint:point fromView:self] withEvent:event];
    if (hit != nil) {
      return hit;
    }
  }
  return nil;
}
@end

@implementation AstryxGlassSurfaceView {
  UIVisualEffectView *_effectView;
  AstryxGlassChildHost *_childHost;
  // iOS 26+: the children live in the glass's contentView; below, the child host is the effect view's sibling.
  BOOL _childrenInGlass;
  // The configured material (glass or blur), shown when materialized, and what it was made of.
  UIVisualEffect *_material;
  AstryxGlassViewSeamVariant _materialVariant;
  BOOL _materialInteractive;
  AstryxGlassViewSeamIntensity _materialIntensity;
  UIColor *_materialTint;
  BOOL _isMaterialized;
  BOOL _hasMorph;
  // The morph's ends in the view's points (from morphFrom / morphTo at the last update).
  AstryxGlassShape _morphFromShape;
  AstryxGlassShape _morphToShape;
  BOOL _isDark;
  // Whether the engine has laid the view out once (the first frame never springs).
  BOOL _hasLayout;
  // Read before a batch of view-tree changes (animatesLayout): the glass's model and on-screen rects in the reference space.
  BOOL _hasPreMount;
  __weak UIView *_preMountReference;
  CGRect _preMountModelRect;
  AstryxGlassShape _preMountPresented;
}

@synthesize variant = _variant;
@synthesize glassTint = _glassTint;
@synthesize interactive = _interactive;
@synthesize cornerRadius = _cornerRadius;
@synthesize shape = _shape;
@synthesize materialized = _materialized;
@synthesize animatesLayout = _animatesLayout;
@synthesize morphFrom = _morphFrom;
@synthesize morphTo = _morphTo;
@synthesize progress = _progress;
@synthesize intensity = _intensity;
@synthesize colorScheme = _colorScheme;

- (void)setGlassTint:(AstryxSeamOptionalColor)glassTint
{
  _glassTint = glassTint;
  _glassTintUIColor = AstryxSeamOptionalUIColor(glassTint);
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    _materialized = YES;
    _isMaterialized = YES;
    _variant = AstryxGlassViewSeamVariantRegular;
    _intensity = AstryxGlassViewSeamIntensityRegular;
    _colorScheme = AstryxGlassViewSeamColorSchemeUnspecified;
    _materialVariant = AstryxGlassViewSeamVariantRegular;
    _materialIntensity = AstryxGlassViewSeamIntensityRegular;
    _effectView = [[UIVisualEffectView alloc] initWithEffect:nil];
    _effectView.layer.cornerCurve = kCACornerCurveContinuous;
    _childHost = [[AstryxGlassChildHost alloc] initWithFrame:self.bounds];
    if (@available(iOS 26.0, *)) {
      _childrenInGlass = YES;
      // The glass's interactive response may grow past its bounds: the effect view does not clip.
      _effectView.clipsToBounds = NO;
      [_effectView.contentView addSubview:_childHost];
    } else {
      _childrenInGlass = NO;
      _effectView.clipsToBounds = YES;
      _effectView.userInteractionEnabled = NO;
    }
    [self addSubview:_effectView];
    if (!_childrenInGlass) {
      [self addSubview:_childHost];
    }
    [self applyGeometry];
  }
  return self;
}

- (UIView *)childHost
{
  return _childHost;
}

#pragma mark - Hit testing

/** Whether `point` (the view's points) is inside the shown glass's current shape, rounded corners included. */
- (BOOL)isPointInsideGlass:(CGPoint)point
{
  if (!_isMaterialized || _effectView.effect == nil) {
    return NO;
  }
  AstryxGlassShape shape = [self currentShape];
  if (shape.rect.size.width <= 0 || shape.rect.size.height <= 0) {
    return NO;
  }
  return [[UIBezierPath bezierPathWithRoundedRect:shape.rect cornerRadius:shape.radius] containsPoint:point];
}

- (nullable UIView *)hitTestChildrenAndGlass:(CGPoint)point passThrough:(BOOL)passThrough withEvent:(nullable UIEvent *)event
{
  // A child wherever it is.
  UIView *child = [_childHost hitTest:[_childHost convertPoint:point fromView:self] withEvent:event];
  if (child != nil) {
    return child;
  }
  if (passThrough || ![self isPointInsideGlass:point]) {
    return nil;
  }
  // On the glass itself: a view inside the effect view, so the touch goes to the hosting component (the nearest one up
  // the chain) and the interactive glass sees the touch.
  return _childrenInGlass ? _effectView.contentView : self;
}

#pragma mark - Geometry

/** `shape: capsule`, or a negative corner radius. */
- (BOOL)isCapsule
{
  return _shape == AstryxGlassViewSeamShapeCapsule || _cornerRadius < 0;
}

/** The glass's rect and resolved corner radius in the view's own points, for the current bounds and progress. */
- (AstryxGlassShape)currentShape
{
  CGRect bounds = CGRectMake(0, 0, self.bounds.size.width, self.bounds.size.height);
  if (!_hasMorph) {
    return {bounds, AstryxGlassResolvedRadius(bounds, [self isCapsule] ? -1 : _cornerRadius)};
  }
  CGFloat t = _progress;
  CGRect from = _morphFromShape.rect;
  CGRect to = _morphToShape.rect;
  CGRect rect = CGRectMake(
      AstryxGlassLerp(from.origin.x, to.origin.x, t),
      AstryxGlassLerp(from.origin.y, to.origin.y, t),
      MAX(0, AstryxGlassLerp(from.size.width, to.size.width, t)),
      MAX(0, AstryxGlassLerp(from.size.height, to.size.height, t)));
  CGFloat radius = AstryxGlassLerp(AstryxGlassResolvedRadius(from, _morphFromShape.radius), AstryxGlassResolvedRadius(to, _morphToShape.radius), t);
  return {rect, AstryxGlassResolvedRadius(rect, MAX(0, radius))};
}

/** Places the effect view at `shape` and the child host so the children stay at their positions. */
- (void)applyShape:(AstryxGlassShape)shape capsule:(BOOL)capsule
{
  CGRect rect = shape.rect;
  // bounds + center, never frame: an interactive glass may carry a transform while pressed.
  _effectView.bounds = CGRectMake(0, 0, rect.size.width, rect.size.height);
  _effectView.center = CGPointMake(CGRectGetMidX(rect), CGRectGetMidY(rect));
  if (@available(iOS 26.0, *)) {
    _effectView.cornerConfiguration = capsule ? [UICornerConfiguration capsuleConfiguration]
                                              : [UICornerConfiguration configurationWithUniformRadius:[UICornerRadius fixedRadius:shape.radius]];
  } else {
    _effectView.layer.cornerRadius = shape.radius;
  }
  CGSize size = self.bounds.size;
  _childHost.bounds = CGRectMake(0, 0, size.width, size.height);
  if (_childrenInGlass) {
    // The contentView's origin is the glass's: offset the host back by the glass's position in the view.
    _childHost.center = CGPointMake(size.width / 2 - rect.origin.x, size.height / 2 - rect.origin.y);
  } else {
    _childHost.center = CGPointMake(size.width / 2, size.height / 2);
  }
}

- (void)applyGeometry
{
  [self applyShape:[self currentShape] capsule:!_hasMorph && [self isCapsule]];
}

- (void)layoutSubviews
{
  [super layoutSubviews];
  // Outside an animation block this sets the model values only; a spring in flight keeps running to the same end.
  [self applyGeometry];
}

- (void)boundsDidChange
{
  _hasLayout = YES;
  // The new shape at once; a spring (animatesLayout) starts after the batch, from where the glass was.
  [UIView performWithoutAnimation:^{
    [self applyGeometry];
  }];
}

#pragma mark - animatesLayout (batches of view-tree changes)

/**
 * The space positions are compared in: the nearest glass container (it groups by position), else the nearest scroll
 * view (a content-offset change, such as maintainVisibleContentPosition's, is not a move), else the window.
 */
- (UIView *)layoutReference
{
  UIView *scrollView = nil;
  for (UIView *view = self.superview; view != nil; view = view.superview) {
    if ([view isKindOfClass:[AstryxGlassContainerSurfaceView class]]) {
      return view;
    }
    if (scrollView == nil && [view isKindOfClass:[UIScrollView class]]) {
      scrollView = view;
    }
  }
  return scrollView ?: self.window;
}

- (void)captureLayoutBeforeChanges
{
  _hasPreMount = NO;
  if (!_animatesLayout || !_hasLayout || self.window == nil) {
    return;
  }
  UIView *reference = [self layoutReference];
  if (reference == nil) {
    return;
  }
  // Where the glass is on screen now (mid-spring included), and where its model is.
  CALayer *presented = _effectView.layer.presentationLayer ?: _effectView.layer;
  CGSize size = presented.bounds.size;
  CGRect onScreen = CGRectMake(presented.position.x - size.width / 2, presented.position.y - size.height / 2, size.width, size.height);
  CGFloat radius = presented.cornerRadius;
  if (@available(iOS 26.0, *)) {
    radius = [_effectView effectiveRadiusForCorner:UIRectCornerTopLeft];
  }
  _preMountReference = reference;
  // The view's own box: a batch that changes only the morph (morphFrom / morphTo / progress) applies at once.
  _preMountModelRect = [self convertRect:self.bounds toView:reference];
  _preMountPresented = {[self convertRect:onScreen toView:reference], radius};
  _hasPreMount = YES;
}

- (void)springIfMovedAfterChanges
{
  if (!_hasPreMount) {
    return;
  }
  _hasPreMount = NO;
  UIView *reference = [self layoutReference];
  if (reference == nil || reference != _preMountReference || self.window == nil || !_animatesLayout) {
    return;
  }
  // Only a batch that moved or resized the view's box (its frame, or an ancestor's) springs the glass.
  CGRect model = [self convertRect:self.bounds toView:reference];
  if (AstryxGlassRectsClose(model, _preMountModelRect)) {
    return;
  }
  if (UIAccessibilityIsReduceMotionEnabled()) {
    return; // Reduce Motion: the new shape is already applied, at once.
  }
  AstryxGlassShape start = {[self convertRect:_preMountPresented.rect fromView:reference], _preMountPresented.radius};
  [self springFromShape:start];
}

/** The glass springs from `start` (the view's points) to its current shape; the children stay put. */
- (void)springFromShape:(AstryxGlassShape)start
{
  for (CALayer *layer in @[ _effectView.layer, _childHost.layer, _effectView.contentView.layer ]) {
    for (NSString *key in @[ @"position", @"bounds", @"bounds.size", @"bounds.origin", @"cornerRadius" ]) {
      [layer removeAnimationForKey:key];
    }
  }
  [UIView performWithoutAnimation:^{
    // The start shape with a fixed radius (a capsule configuration would re-derive it from the start size anyway).
    [self applyShape:start capsule:NO];
    [self->_effectView layoutIfNeeded];
  }];
  void (^animations)(void) = ^{
    [self applyGeometry];
    [self->_effectView layoutIfNeeded];
  };
  UIViewAnimationOptions options = UIViewAnimationOptionAllowUserInteraction;
  if (@available(iOS 17.0, *)) {
    [UIView animateWithSpringDuration:0.45 bounce:0.15 initialSpringVelocity:0 delay:0 options:options animations:animations completion:nil];
  } else {
    [UIView animateWithDuration:0.45 delay:0 usingSpringWithDamping:0.85 initialSpringVelocity:0 options:options animations:animations completion:nil];
  }
}

#pragma mark - Material

- (UIVisualEffect *)makeMaterial
{
  if (@available(iOS 26.0, *)) {
    UIGlassEffect *glass = [UIGlassEffect effectWithStyle:_variant == AstryxGlassViewSeamVariantClear ? UIGlassEffectStyleClear : UIGlassEffectStyleRegular];
    glass.interactive = _interactive;
    glass.tintColor = _glassTintUIColor;
    return glass;
  }
  return [UIBlurEffect effectWithStyle:AstryxGlassBlurStyle(_intensity)];
}

/** Dark from the pinned colour scheme, or from the trait collection under `unspecified`. */
- (void)resolveDark
{
  switch (_colorScheme) {
    case AstryxGlassViewSeamColorSchemeLight: _isDark = NO; break;
    case AstryxGlassViewSeamColorSchemeDark: _isDark = YES; break;
    case AstryxGlassViewSeamColorSchemeUnspecified: _isDark = self.traitCollection.userInterfaceStyle == UIUserInterfaceStyleDark; break;
  }
}

/** The hairline edge below iOS 26 (Swift's fallback: a thin material with a hairline), off while dematerialized. */
- (void)applyEdge
{
  if (_childrenInGlass) {
    return;
  }
  // The hairline is one pixel of this view's own display (the trait; a window can sit on another display). It is
  // re-applied from traitCollectionDidChange below when the display scale changes.
  CGFloat scale = self.traitCollection.displayScale;
  _effectView.layer.borderWidth = _isMaterialized ? 1.0 / MAX(1, scale) : 0;
  _effectView.layer.borderColor = [UIColor colorWithWhite:_isDark ? 1 : 0 alpha:_isDark ? 0.22 : 0.12].CGColor;
}

// `unspecified` colour scheme: the hairline's colour follows the trait collection.
- (void)traitCollectionDidChange:(UITraitCollection *)previousTraitCollection
{
  [super traitCollectionDidChange:previousTraitCollection];
  [self resolveDark];
  [self applyEdge];
}

#pragma mark - Apply

- (void)didUpdateProps
{
  switch (_colorScheme) {
    case AstryxGlassViewSeamColorSchemeLight: _effectView.overrideUserInterfaceStyle = UIUserInterfaceStyleLight; break;
    case AstryxGlassViewSeamColorSchemeDark: _effectView.overrideUserInterfaceStyle = UIUserInterfaceStyleDark; break;
    case AstryxGlassViewSeamColorSchemeUnspecified: _effectView.overrideUserInterfaceStyle = UIUserInterfaceStyleUnspecified; break;
  }
  [self resolveDark];

  // A new material only when what it is made of changes (replacing the effect re-renders the glass and its group).
  BOOL tintChanged = !(_materialTint == _glassTintUIColor || [_materialTint isEqual:_glassTintUIColor]);
  BOOL structureChanged = _materialVariant != _variant || _materialInteractive != _interactive || _materialIntensity != _intensity;
  BOOL materialChanged = _material == nil || structureChanged || tintChanged;
  if (materialChanged) {
    _material = [self makeMaterial];
  }
  _materialVariant = _variant;
  _materialInteractive = _interactive;
  _materialIntensity = _intensity;
  _materialTint = _glassTintUIColor;
  BOOL materializedChanged = _isMaterialized != _materialized;
  _isMaterialized = _materialized;
  UIVisualEffect *effect = _isMaterialized ? _material : nil;
  BOOL onScreen = self.window != nil;
  if (onScreen && (materializedChanged || (_isMaterialized && tintChanged && !structureChanged && _effectView.effect != nil))) {
    // UIKit's materialize / dematerialize: the effect animated to or from nothing (and a tint change cross-fades).
    [UIView animateWithDuration:materializedChanged ? 0.35 : 0.25
                          delay:0
                        options:UIViewAnimationOptionAllowUserInteraction | UIViewAnimationOptionBeginFromCurrentState
                     animations:^{
                       self->_effectView.effect = effect;
                       [self applyEdge];
                     }
                     completion:nil];
  } else if (_effectView.effect != effect) {
    _effectView.effect = effect;
  }
  [self applyEdge];

  _morphFromShape = {CGRectMake(_morphFrom.x, _morphFrom.y, _morphFrom.width, _morphFrom.height), _morphFrom.cornerRadius};
  _morphToShape = {CGRectMake(_morphTo.x, _morphTo.y, _morphTo.width, _morphTo.height), _morphTo.cornerRadius};
  BOOL fromHasSize = _morphFrom.width > 0 && _morphFrom.height > 0;
  BOOL toHasSize = _morphTo.width > 0 && _morphTo.height > 0;
  _hasMorph = fromHasSize || toHasSize;
  [UIView performWithoutAnimation:^{
    [self applyGeometry];
  }];
}

- (void)prepareForReuse
{
  _hasLayout = NO;
  _hasPreMount = NO;
  _material = nil;
  _isMaterialized = YES;
  _hasMorph = NO;
  _progress = 0;
  for (CALayer *layer in @[ _effectView.layer, _childHost.layer, _effectView.contentView.layer ]) {
    [layer removeAllAnimations];
  }
  _effectView.effect = nil;
}

@end
