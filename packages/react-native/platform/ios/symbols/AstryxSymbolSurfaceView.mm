// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxSymbolSurfaceView: one UIImageView drawing the SF Symbol `systemName` for an Astryx icon (the JS engine maps the
// Astryx name through the library's SYMBOL_NAMES table).
//
// - Size: the image view fills the view's frame inset by 1/12 of its side on each edge, matching the 2/24 padding of
//   the theme masks it replaces, with scaleAspectFit; the symbol configuration's point size is the frame side, so the
//   stroke weight follows the size as SF Symbols do next to text of that size.
// - Weight: UIImageSymbolWeight from `weight` (the library steps it up under Bold Text).
// - Tint: `symbolColor` as the image view's tintColor (monochrome rendering).
// - Mirroring: a horizontal flip of the image view for right-to-left icons (the library decides which mirror).
// - Effects (addSymbolEffect): bounce, pulse, variableColor and scale from iOS 17; wiggle, rotate and breathe from
//   iOS 18; drawOn and drawOff from iOS 26. A discrete effect plays when `effectTrigger` changes; `effectRepeat` runs
//   it periodically until cleared. An effect the OS does not have is skipped. The library drops effects under Reduce
//   Motion before they reach this view.
// - The view takes no touches and is not an accessibility element: the engine's props name a labelled icon.
// A name UIKit cannot resolve draws nothing and logs once (os_log, subsystem org.astryx.platform).
// It knows no engine: props arrive through the generated seam (AstryxSymbolViewHost), changed ones only, then
// didUpdateProps; an engine with dynamic colours sets `symbolUIColor`. React Native's component view
// (AstryxSymbolView.mm) is one engine that hosts it.
#import "AstryxSymbolSurfaceView.h"

#import "AstryxSeamColor.h"

#import <os/log.h>

static os_log_t AstryxSymbolLog(void)
{
  static os_log_t log;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    log = os_log_create("org.astryx.platform", "symbols");
  });
  return log;
}

static UIImageSymbolWeight AstryxSymbolWeight(AstryxSymbolViewSeamWeight weight)
{
  switch (weight) {
    case AstryxSymbolViewSeamWeightUltraLight: return UIImageSymbolWeightUltraLight;
    case AstryxSymbolViewSeamWeightThin: return UIImageSymbolWeightThin;
    case AstryxSymbolViewSeamWeightLight: return UIImageSymbolWeightLight;
    case AstryxSymbolViewSeamWeightRegular: return UIImageSymbolWeightRegular;
    case AstryxSymbolViewSeamWeightMedium: return UIImageSymbolWeightMedium;
    case AstryxSymbolViewSeamWeightSemibold: return UIImageSymbolWeightSemibold;
    case AstryxSymbolViewSeamWeightBold: return UIImageSymbolWeightBold;
    case AstryxSymbolViewSeamWeightHeavy: return UIImageSymbolWeightHeavy;
    case AstryxSymbolViewSeamWeightBlack: return UIImageSymbolWeightBlack;
  }
  return UIImageSymbolWeightRegular;
}

@implementation AstryxSymbolSurfaceView {
  UIImageView *_imageView;
  NSString *_systemName;
  /** The point size the image uses (17 when the prop is 0 or less); `_pointSizeProp` is the value as set. */
  CGFloat _pointSize;
  double _pointSizeProp;
  AstryxSymbolViewSeamWeight _weight;
  AstryxSeamOptionalColor _symbolColor;
  BOOL _mirrored;
  AstryxSymbolViewSeamEffect _effect;
  int32_t _effectTrigger;
  BOOL _effectRepeat;
  /** The image's inputs (name, size, weight) changed: didUpdateProps draws it once. */
  BOOL _imageChanged;
  /** The effect's kind or repeat changed, or the trigger counted, since the last didUpdateProps. */
  BOOL _effectChanged;
  BOOL _effectTriggered;
  /** The first props after mount or recycle set the trigger's baseline: a count already non-zero never plays. */
  BOOL _hasTriggerBaseline;
  UIColor *_symbolUIColor;
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    _imageView = [[UIImageView alloc] initWithFrame:self.bounds];
    _imageView.contentMode = UIViewContentModeScaleAspectFit;
    _imageView.isAccessibilityElement = NO;
    _weight = AstryxSymbolViewSeamWeightRegular;
    _effect = AstryxSymbolViewSeamEffectNone;
    [self addSubview:_imageView];
    // A glyph: touches go to the views around it (an engine's own hit testing, such as pointer events, sees no target here).
    self.userInteractionEnabled = NO;
  }
  return self;
}

- (void)layoutSubviews
{
  [super layoutSubviews];
  CGFloat side = MIN(self.bounds.size.width, self.bounds.size.height);
  _imageView.frame = CGRectInset(self.bounds, side / 12, side / 12);
}

#pragma mark AstryxSymbolViewHost

- (NSString *)systemName
{
  return _systemName;
}

- (void)setSystemName:(NSString *)systemName
{
  _systemName = [systemName copy];
  _imageChanged = YES;
}

- (double)pointSize
{
  return _pointSizeProp;
}

- (void)setPointSize:(double)pointSize
{
  _pointSizeProp = pointSize;
  CGFloat size = pointSize > 0 ? pointSize : 17;
  if (size == _pointSize) return;
  _pointSize = size;
  _imageChanged = YES;
}

- (AstryxSymbolViewSeamWeight)weight
{
  return _weight;
}

- (void)setWeight:(AstryxSymbolViewSeamWeight)weight
{
  if (weight == _weight) return;
  _weight = weight;
  _imageChanged = YES;
}

- (AstryxSeamOptionalColor)symbolColor
{
  return _symbolColor;
}

- (void)setSymbolColor:(AstryxSeamOptionalColor)symbolColor
{
  _symbolColor = symbolColor;
  [self applySymbolColor:AstryxSeamOptionalUIColor(symbolColor)];
}

- (BOOL)mirrored
{
  return _mirrored;
}

- (void)setMirrored:(BOOL)mirrored
{
  _mirrored = mirrored;
  _imageView.transform = mirrored ? CGAffineTransformMakeScale(-1, 1) : CGAffineTransformIdentity;
}

- (AstryxSymbolViewSeamEffect)effect
{
  return _effect;
}

- (void)setEffect:(AstryxSymbolViewSeamEffect)effect
{
  if (effect == _effect) return;
  _effect = effect;
  _effectChanged = YES;
}

- (int32_t)effectTrigger
{
  return _effectTrigger;
}

- (void)setEffectTrigger:(int32_t)effectTrigger
{
  // A change of the count plays the effect once; the first value after mount or recycle only records it (a
  // recycled view played on mount when the new instance's count was non-zero).
  if (_hasTriggerBaseline && effectTrigger != _effectTrigger) _effectTriggered = YES;
  _hasTriggerBaseline = YES;
  _effectTrigger = effectTrigger;
}

- (BOOL)effectRepeat
{
  return _effectRepeat;
}

- (void)setEffectRepeat:(BOOL)effectRepeat
{
  if (effectRepeat == _effectRepeat) return;
  _effectRepeat = effectRepeat;
  _effectChanged = YES;
}

/** The image once for a changed name, size or weight; then the effect, once for a changed kind, repeat or count. */
- (void)didUpdateProps
{
  if (_imageChanged) {
    _imageChanged = NO;
    [self updateImage];
  }
  BOOL changed = _effectChanged;
  BOOL triggered = _effectTriggered;
  _effectChanged = NO;
  _effectTriggered = NO;
  if (changed || triggered) [self applyEffectPlayingOnce:triggered];
}

#pragma mark Engine extras

- (UIColor *)symbolUIColor
{
  return _symbolUIColor;
}

- (void)setSymbolUIColor:(UIColor *)symbolUIColor
{
  _symbolUIColor = [symbolUIColor copy];
  [self applySymbolColor:symbolUIColor];
}

#pragma mark Drawing

/** The symbol's tint: the colour, else the label colour. */
- (void)applySymbolColor:(nullable UIColor *)color
{
  _imageView.tintColor = color ?: UIColor.labelColor;
}

- (void)updateImage
{
  if (_systemName == nil) {
    _imageView.image = nil;
    return;
  }
  UIImageSymbolConfiguration *configuration = [UIImageSymbolConfiguration configurationWithPointSize:_pointSize weight:AstryxSymbolWeight(_weight)];
  UIImage *image = [UIImage systemImageNamed:_systemName withConfiguration:configuration];
  if (image == nil) os_log_error(AstryxSymbolLog(), "no SF Symbol named %{public}@ on this OS", _systemName);
  _imageView.image = [image imageWithRenderingMode:UIImageRenderingModeAlwaysTemplate];
}

/** The NSSymbolEffect for the current kind, or nil when this OS does not have it. */
- (nullable NSSymbolEffect *)currentEffect API_AVAILABLE(ios(17.0))
{
  switch (_effect) {
    case AstryxSymbolViewSeamEffectNone: return nil;
    case AstryxSymbolViewSeamEffectBounce: return [NSSymbolBounceEffect effect];
    case AstryxSymbolViewSeamEffectPulse: return [NSSymbolPulseEffect effect];
    case AstryxSymbolViewSeamEffectVariableColor: return [NSSymbolVariableColorEffect effect];
    case AstryxSymbolViewSeamEffectScale: return [NSSymbolScaleEffect effect];
    case AstryxSymbolViewSeamEffectWiggle:
      if (@available(iOS 18.0, *)) return [NSSymbolWiggleEffect effect];
      return nil;
    case AstryxSymbolViewSeamEffectRotate:
      if (@available(iOS 18.0, *)) return [NSSymbolRotateEffect effect];
      return nil;
    case AstryxSymbolViewSeamEffectBreathe:
      if (@available(iOS 18.0, *)) return [NSSymbolBreatheEffect effect];
      return nil;
    case AstryxSymbolViewSeamEffectDrawOn:
      if (@available(iOS 26.0, *)) return [NSSymbolDrawOnEffect effect];
      return nil;
    case AstryxSymbolViewSeamEffectDrawOff:
      if (@available(iOS 26.0, *)) return [NSSymbolDrawOffEffect effect];
      return nil;
  }
  return nil;
}

- (void)applyEffectPlayingOnce:(BOOL)triggered
{
  if (@available(iOS 17.0, *)) {
    NSSymbolEffect *effect = [self currentEffect];
    if (_effectRepeat) {
      [_imageView removeAllSymbolEffects];
      if (effect == nil) return;
      NSSymbolEffectOptions *options;
      if (@available(iOS 18.0, *)) {
        options = [NSSymbolEffectOptions optionsWithRepeatBehavior:[NSSymbolEffectOptionsRepeatBehavior behaviorPeriodic]];
      } else {
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
        options = [NSSymbolEffectOptions optionsWithRepeating];
#pragma clang diagnostic pop
      }
      [_imageView addSymbolEffect:effect options:options animated:YES];
      return;
    }
    if (!triggered) {
      [_imageView removeAllSymbolEffects];
      return;
    }
    if (effect != nil) [_imageView addSymbolEffect:effect options:[NSSymbolEffectOptions optionsWithNonRepeating] animated:YES];
  }
}

- (void)prepareForReuse
{
  if (@available(iOS 17.0, *)) [_imageView removeAllSymbolEffects];
  _imageView.image = nil;
  _systemName = nil;
  _effect = AstryxSymbolViewSeamEffectNone;
  _effectTrigger = 0;
  _hasTriggerBaseline = NO;
  _effectRepeat = NO;
  _imageChanged = NO;
  _effectChanged = NO;
  _effectTriggered = NO;
}

@end
