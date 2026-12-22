// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxNativeButtonView: the native Button's UIKit half (AstryxNativeButton.mm describes the behaviour). It knows no
// engine: it adopts the generated AstryxNativeButtonHost (typed props in, didUpdateProps once per update, events out
// through `eventSink`).
//
// Each group of UIKit state (colours, configuration, press slop, enabled, accessibility) is applied only when its inputs
// changed since the last apply: a list of 100 buttons re-rendering paid ~4.8 ms per mount transaction rebuilding and
// re-measuring identical configurations (iPhone 17 Pro sim). The fitting size comes from a process-wide cache keyed by
// everything it depends on. The resulting UIButton state is the same as applying everything.
#import "AstryxNativeButtonView.h"

#import "AstryxControlShape.h"
#import "AstryxPixelRounding.h"
#import "AstryxSeamColor.h"

@interface AstryxTrackingButton : UIButton
@property (nonatomic) CGFloat pressSlop;
@end

@implementation AstryxTrackingButton {
  CGPoint _start;
}

- (BOOL)beginTrackingWithTouch:(UITouch *)touch withEvent:(UIEvent *)event
{
  _start = [touch locationInView:self];
  return [super beginTrackingWithTouch:touch withEvent:event];
}

- (BOOL)continueTrackingWithTouch:(UITouch *)touch withEvent:(UIEvent *)event
{
  CGPoint point = [touch locationInView:self];
  if (self.pressSlop > 0 && hypot(point.x - _start.x, point.y - _start.y) > self.pressSlop) {
    [self cancelTrackingWithEvent:event];
    self.highlighted = NO;
    return NO;
  }
  return [super continueTrackingWithTouch:touch withEvent:event];
}

@end

static BOOL AstryxColorEqual(UIColor *_Nullable a, UIColor *_Nullable b)
{
  return a == b || [a isEqual:b];
}

static NSString *_Nullable AstryxNilIfEmpty(NSString *_Nullable text)
{
  return text.length > 0 ? text : nil;
}


/** The inputs one apply used: the next apply compares against them group by group. */
struct AstryxNativeButtonApplied {
  AstryxNativeButtonSeamVariant variant;
  AstryxNativeButtonSeamButtonStyle buttonStyle;
  AstryxNativeButtonSeamSize size;
  NSString *title;
  NSString *systemImage;
  BOOL loading;
  UIColor *tintForeground;
  double radius;
  BOOL isDark;
  UIColor *accent;
  UIColor *destructiveTint;
  double pressSlop;
  BOOL enabled;
  BOOL axAccessible;
  NSString *axLabel;
  NSString *axHint;
  BOOL axLink;
  BOOL axSelected;
  NSString *axValue;
  NSString *axLanguage;
};

@implementation AstryxNativeButtonView {
  AstryxTrackingButton *_button;
  CGSize _reportedSize;
  int _pressCount;
  BOOL _hasApplied;
  AstryxNativeButtonApplied _applied;
  // The fitting-size key of the applied configuration (fittingSize adds the text-size traits).
  NSString *_sizeKey;
  // Counters the hosted tests read (configurations built, sizes measured rather than found in the cache).
  int _configurationBuilds;
  int _sizeMeasures;
}

@synthesize title = _title;
@synthesize variant = _variant;
@synthesize size = _size;
@synthesize buttonStyle = _buttonStyle;
@synthesize systemImage = _systemImage;
@synthesize loading = _loading;
@synthesize enabledProp = _enabledProp;
@synthesize appearance = _appearance;
@synthesize tint = _tint;
@synthesize tintForeground = _tintForeground;
@synthesize destructiveTint = _destructiveTint;
@synthesize dark = _dark;
@synthesize pressSlop = _pressSlop;
@synthesize axLabel = _axLabel;
@synthesize axHint = _axHint;
@synthesize axLink = _axLink;
@synthesize axBusy = _axBusy;
@synthesize axAccessible = _axAccessible;
@synthesize axSelected = _axSelected;
@synthesize axValue = _axValue;
@synthesize axLanguage = _axLanguage;
@synthesize eventSink = _eventSink;

- (void)setTint:(AstryxSeamOptionalColor)tint
{
  _tint = tint;
  _tintUIColor = AstryxSeamOptionalUIColor(tint);
}

- (void)setTintForeground:(AstryxSeamOptionalColor)tintForeground
{
  _tintForeground = tintForeground;
  _tintForegroundUIColor = AstryxSeamOptionalUIColor(tintForeground);
}

- (void)setDestructiveTint:(AstryxSeamOptionalColor)destructiveTint
{
  _destructiveTint = destructiveTint;
  _destructiveTintUIColor = AstryxSeamOptionalUIColor(destructiveTint);
}

- (void)setAppearance:(nullable AstryxNativeButtonSeamAppearance *)appearance
{
  _appearance = appearance;
  _appearanceAccentUIColor = appearance != nil ? AstryxSeamOptionalUIColor(appearance.accent) : nil;
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    // The spec's defaults: the engine sets only props that differ from them.
    _variant = AstryxNativeButtonSeamVariantPrimary;
    _size = AstryxNativeButtonSeamSizeMd;
    _buttonStyle = AstryxNativeButtonSeamButtonStyleStandard;
    _enabledProp = YES;
    _axAccessible = YES;
    _button = [AstryxTrackingButton buttonWithType:UIButtonTypeSystem];
    _button.frame = self.bounds;
    _button.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    [_button addTarget:self action:@selector(handlePress) forControlEvents:UIControlEventPrimaryActionTriggered];
    [self addSubview:_button];
    self.isAccessibilityElement = NO;
  }
  return self;
}

- (void)handlePress
{
  if (self.eventSink == nil) return;
  _pressCount += 1;
  [self.eventSink onNativePress:_pressCount];
}

#pragma mark Derived inputs

/** Whether the button draws as glass here: `buttonStyle: glass` on iOS 26 and later. */
- (BOOL)isGlass
{
  if (@available(iOS 26.0, *)) return _buttonStyle == AstryxNativeButtonSeamButtonStyleGlass;
  return NO;
}

/** Whether `appearance` carries a mode (then it wins over the legacy `dark`/`tint`). */
- (BOOL)hasAppearance
{
  return _appearance.colorScheme.length > 0;
}

- (BOOL)isDark
{
  return [self hasAppearance] ? [_appearance.colorScheme isEqualToString:@"dark"] : _dark;
}

- (nullable UIColor *)accent
{
  return [self hasAppearance] ? _appearanceAccentUIColor : _tintUIColor;
}

- (double)radius
{
  return astryx::controls::buttonCornerRadius([self hasAppearance] ? _appearance.radius : 0, [self isGlass]);
}

#pragma mark Apply

- (UIButtonConfiguration *)baseConfiguration API_AVAILABLE(ios(15.0))
{
  if ([self isGlass]) {
    if (@available(iOS 26.0, *)) {
      BOOL prominent = _variant == AstryxNativeButtonSeamVariantPrimary || _variant == AstryxNativeButtonSeamVariantDestructive;
      return prominent ? [UIButtonConfiguration prominentGlassButtonConfiguration] : [UIButtonConfiguration glassButtonConfiguration];
    }
  }
  switch (_variant) {
    case AstryxNativeButtonSeamVariantPrimary:
    case AstryxNativeButtonSeamVariantDestructive:
      return [UIButtonConfiguration filledButtonConfiguration];
    case AstryxNativeButtonSeamVariantSecondary:
      return [UIButtonConfiguration tintedButtonConfiguration];
    case AstryxNativeButtonSeamVariantGhost:
      return [UIButtonConfiguration plainButtonConfiguration];
  }
  return [UIButtonConfiguration tintedButtonConfiguration];
}

/** A new configuration from the current inputs (only when they changed). */
- (UIButtonConfiguration *)buildConfiguration
{
  _configurationBuilds += 1;
  UIButtonConfiguration *configuration = [self baseConfiguration];
  configuration.title = _title ?: @"";
  configuration.titleLineBreakMode = NSLineBreakByTruncatingTail;
  switch (_size) {
    case AstryxNativeButtonSeamSizeSm: configuration.buttonSize = UIButtonConfigurationSizeSmall; break;
    case AstryxNativeButtonSeamSizeMd: configuration.buttonSize = UIButtonConfigurationSizeMedium; break;
    case AstryxNativeButtonSeamSizeLg: configuration.buttonSize = UIButtonConfigurationSizeLarge; break;
  }
  NSString *symbol = AstryxNilIfEmpty(_systemImage);
  configuration.image = symbol != nil ? [UIImage systemImageNamed:symbol] : nil;
  configuration.imagePadding = 6;
  configuration.showsActivityIndicator = _loading;
  UIColor *onAccent = _tintForegroundUIColor;
  if (_variant == AstryxNativeButtonSeamVariantPrimary && onAccent != nil) configuration.baseForegroundColor = onAccent;
  // The theme's element radius on a standard button; the glass capsule and UIKit's dynamic corners (no radius) are left
  // alone. The height is not known before the configuration measures, so the rule caps nothing here; Core Animation
  // renders a radius past half the shorter side as a capsule.
  double radius = [self radius];
  if (radius > 0) {
    configuration.cornerStyle = UIButtonConfigurationCornerStyleFixed;
    UIBackgroundConfiguration *background = configuration.background;
    background.cornerRadius = radius;
    configuration.background = background;
  }
  // What the fitting size depends on besides the text-size traits (fittingSize adds those).
  _sizeKey = [NSString stringWithFormat:@"%d|%d|%d|%d|%d|%g|%@|%@", (int)_variant, (int)[self isGlass], (int)_size, (int)_loading,
                                        symbol != nil, radius, symbol ?: @"", configuration.title ?: @""];
  return configuration;
}

- (void)didUpdateProps
{
  const BOOL first = !_hasApplied;
  const AstryxNativeButtonApplied &was = _applied;
  BOOL destructive = _variant == AstryxNativeButtonSeamVariantDestructive;
  BOOL dark = [self isDark];
  UIColor *accent = [self accent];
  NSString *title = _title ?: @"";
  NSString *systemImage = _systemImage ?: @"";
  NSString *axLabel = _axLabel ?: @"";
  NSString *axHint = _axHint ?: @"";
  NSString *axValue = _axValue ?: @"";
  NSString *axLanguage = _axLanguage ?: @"";
  double radius = [self radius];

  if (first || was.variant != _variant || was.isDark != dark || !AstryxColorEqual(was.accent, accent) ||
      !AstryxColorEqual(was.destructiveTint, _destructiveTintUIColor)) {
    self.overrideUserInterfaceStyle = dark ? UIUserInterfaceStyleDark : UIUserInterfaceStyleLight;
    _button.tintColor = destructive ? (_destructiveTintUIColor ?: UIColor.systemRedColor) : (accent ?: UIColor.tintColor);
    _button.role = destructive ? UIButtonRoleDestructive : UIButtonRoleNormal;
  }
  if (first || was.pressSlop != _pressSlop) _button.pressSlop = _pressSlop;

  BOOL contentChanged = first || was.variant != _variant || was.buttonStyle != _buttonStyle || ![was.title isEqualToString:title] ||
      was.size != _size || ![was.systemImage isEqualToString:systemImage] || was.loading != _loading ||
      !AstryxColorEqual(was.tintForeground, _tintForegroundUIColor) || was.radius != radius;
  if (contentChanged) _button.configuration = [self buildConfiguration];
  if (first || was.enabled != _enabledProp) _button.enabled = _enabledProp;

  // The UIButton is the accessibility element: the library's accessibility props arrive as ax*.
  if (first || was.axAccessible != _axAccessible || ![was.axLabel isEqualToString:axLabel] || ![was.title isEqualToString:title] ||
      ![was.axHint isEqualToString:axHint] || was.axLink != _axLink || was.axSelected != _axSelected ||
      ![was.axValue isEqualToString:axValue] || ![was.axLanguage isEqualToString:axLanguage] || was.enabled != _enabledProp) {
    _button.isAccessibilityElement = _axAccessible;
    _button.accessibilityLabel = AstryxNilIfEmpty(axLabel) ?: title;
    _button.accessibilityHint = AstryxNilIfEmpty(axHint);
    UIAccessibilityTraits traits = _axLink ? UIAccessibilityTraitLink : UIAccessibilityTraitButton;
    if (_axSelected) traits |= UIAccessibilityTraitSelected;
    // Setting the traits replaces the ones UIControl derives from `enabled`: a disabled button says so itself (VoiceOver
    // reads it dimmed, XCUITest reports it not enabled), as a plain disabled UIButton does.
    if (!_enabledProp) traits |= UIAccessibilityTraitNotEnabled;
    _button.accessibilityTraits = traits;
    // The value is the library's words (e.g. its localized "Loading" while busy): no string of the package's own.
    _button.accessibilityValue = AstryxNilIfEmpty(axValue);
    _button.accessibilityLanguage = AstryxNilIfEmpty(axLanguage);
  }
  // Offered on the button, the element VoiceOver focuses (their target stays the host).
  _button.accessibilityCustomActions = _forwardedAccessibilityActions;

  _applied = {_variant, _buttonStyle, _size, title, systemImage, _loading, _tintForegroundUIColor, radius, dark, accent, _destructiveTintUIColor,
      _pressSlop, _enabledProp, _axAccessible, axLabel, axHint, _axLink, _axSelected, axValue, axLanguage};
  _hasApplied = YES;
  if (contentChanged) [self reportIntrinsicSize];
}

#pragma mark Size

/** The fitting size, from the shared cache when another button (or this one) already measured the same content. */
- (CGSize)fittingSize
{
  UITraitCollection *traits = _button.traitCollection;
  // Rounded up to the device pixel (AstryxPixelRounding.h), so the key carries the scale.
  // (No scale yet, before the view reaches a screen: whole points.)
  CGFloat scale = traits.displayScale > 0 ? traits.displayScale : self.window.windowScene.screen.scale;
  NSString *key = [NSString stringWithFormat:@"%@|%@|%ld|%g", _sizeKey ?: @"", traits.preferredContentSizeCategory,
                                             (long)traits.legibilityWeight, (double)scale];
  static NSCache<NSString *, NSValue *> *cache;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    cache = [NSCache new];
  });
  NSValue *known = [cache objectForKey:key];
  if (known != nil) return known.CGSizeValue;
  _sizeMeasures += 1;
  CGSize size = [_button sizeThatFits:CGSizeMake(CGFLOAT_MAX, CGFLOAT_MAX)];
  size = CGSizeMake(AstryxCeilToPixel(size.width, scale), AstryxCeilToPixel(size.height, scale));
  [cache setObject:[NSValue valueWithCGSize:size] forKey:key];
  return size;
}

- (void)reportIntrinsicSize
{
  // The first props arrive before the engine can deliver events; resendIntrinsicSize reports then, so nothing is
  // measured before it.
  if (self.eventSink == nil) return;
  CGSize size = [self fittingSize];
  if (CGSizeEqualToSize(size, _reportedSize)) return;
  _reportedSize = size;
  [self.eventSink onIntrinsicSize:size.width height:size.height];
}

- (void)resendIntrinsicSize
{
  _reportedSize = CGSizeZero;
  [self reportIntrinsicSize];
}

- (void)traitCollectionDidChange:(UITraitCollection *)previousTraitCollection
{
  [super traitCollectionDidChange:previousTraitCollection];
  // The text size and the display scale (the pixel the fitting size rounds to, e.g. on reaching a screen) change it.
  if (previousTraitCollection.preferredContentSizeCategory == self.traitCollection.preferredContentSizeCategory &&
      previousTraitCollection.displayScale == self.traitCollection.displayScale)
    return;
  // This view hears of the new text size before its UIButton has re-sized its font, so measuring now reports the old
  // size. Measure on the next main-queue turn, after the button has adjusted.
  __weak __typeof(self) weakSelf = self;
  dispatch_async(dispatch_get_main_queue(), ^{
    [weakSelf reportIntrinsicSize];
  });
}

- (void)prepareForReuse
{
  _reportedSize = CGSizeZero;
  _pressCount = 0;
}

@end
