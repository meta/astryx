// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxMaterialSurfaceView: the material view's UIKit half (AstryxMaterialView.mm describes the behaviour). It knows no
// engine: it adopts the generated AstryxMaterialViewHost (typed props in, didUpdateProps once per update). `appearance`
// is what an older JavaScript sends and only an older binary reads; `colorScheme` is the mode. It is never a touch target itself; an interactive glass
// effect view inside it is.
#import "AstryxMaterialSurfaceView.h"

#import "AstryxSeamColor.h"

static UIBlurEffectStyle AstryxBlurStyle(AstryxMaterialViewSeamIntensity intensity)
{
  switch (intensity) {
    case AstryxMaterialViewSeamIntensityUltraThin: return UIBlurEffectStyleSystemUltraThinMaterial;
    case AstryxMaterialViewSeamIntensityThin: return UIBlurEffectStyleSystemThinMaterial;
    case AstryxMaterialViewSeamIntensityRegular: return UIBlurEffectStyleSystemMaterial;
    case AstryxMaterialViewSeamIntensityThick: return UIBlurEffectStyleSystemThickMaterial;
    case AstryxMaterialViewSeamIntensityChrome: return UIBlurEffectStyleSystemChromeMaterial;
  }
  return UIBlurEffectStyleSystemMaterial;
}

@implementation AstryxMaterialSurfaceView {
  UIVisualEffectView *_effectView;
}

@synthesize variant = _variant;
@synthesize intensity = _intensity;
@synthesize appearance = _appearance;
@synthesize colorScheme = _colorScheme;
@synthesize glassTint = _glassTint;
@synthesize interactive = _interactive;
@synthesize cornerRadius = _cornerRadius;

- (void)setGlassTint:(AstryxSeamOptionalColor)glassTint
{
  _glassTint = glassTint;
  _glassTintUIColor = AstryxSeamOptionalUIColor(glassTint);
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    _variant = AstryxMaterialViewSeamVariantGlass;
    _intensity = AstryxMaterialViewSeamIntensityRegular;
    _colorScheme = AstryxMaterialViewSeamColorSchemeUnspecified;
    _effectView = [[UIVisualEffectView alloc] initWithEffect:nil];
    _effectView.frame = self.bounds;
    _effectView.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    _effectView.clipsToBounds = YES;
    _effectView.layer.cornerCurve = kCACornerCurveContinuous;
    _effectView.userInteractionEnabled = NO;
    [self addSubview:_effectView];
  }
  return self;
}

- (UIView *)hitTest:(CGPoint)point withEvent:(UIEvent *)event
{
  UIView *hit = [super hitTest:point withEvent:event];
  return hit == self ? nil : hit;
}

- (void)layoutSubviews
{
  [super layoutSubviews];
  _effectView.frame = self.bounds;
  CGFloat half = MIN(self.bounds.size.width, self.bounds.size.height) / 2;
  _effectView.layer.cornerRadius = MIN(MAX(0, _cornerRadius), half);
}

- (void)didUpdateProps
{
  // `colorScheme` pins a mode or, `unspecified`, lets the material follow the trait collection.
  _effectView.overrideUserInterfaceStyle = _colorScheme == AstryxMaterialViewSeamColorSchemeDark    ? UIUserInterfaceStyleDark
                                           : _colorScheme == AstryxMaterialViewSeamColorSchemeLight ? UIUserInterfaceStyleLight
                                                                                                  : UIUserInterfaceStyleUnspecified;
  UIVisualEffect *effect = nil;
  BOOL wantsGlass = _variant != AstryxMaterialViewSeamVariantBlur;
  if (wantsGlass) {
    if (@available(iOS 26.0, *)) {
      UIGlassEffectStyle style = _variant == AstryxMaterialViewSeamVariantGlassClear ? UIGlassEffectStyleClear : UIGlassEffectStyleRegular;
      UIGlassEffect *glass = [UIGlassEffect effectWithStyle:style];
      glass.interactive = _interactive;
      glass.tintColor = _glassTintUIColor;
      effect = glass;
      // An interactive glass reacts to touches on the effect view itself.
      _effectView.userInteractionEnabled = _interactive;
    }
  }
  if (effect == nil) {
    effect = [UIBlurEffect effectWithStyle:AstryxBlurStyle(_intensity)];
    _effectView.userInteractionEnabled = NO;
  }
  _effectView.effect = effect;
  [self setNeedsLayout];
}

@end
