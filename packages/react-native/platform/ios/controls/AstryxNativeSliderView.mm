// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxNativeSliderView: the native slider's UIKit half (AstryxNativeSlider.mm describes the behaviour). It knows no
// engine: it adopts the generated AstryxNativeSliderHost (typed props in, didUpdateProps once per update, which
// re-applies the slider's whole state so a value held during a drag is the latest one; events out through
// `eventSink`).
#import "AstryxNativeSliderView.h"

#import "AstryxSeamColor.h"

/** UISlider with the library's accessibility step: each increment or decrement moves by `step` and reports it. */
@interface AstryxAdjustableSlider : UISlider
@property (nonatomic) double accessibilityStepValue;
@property (nonatomic, copy, nullable) void (^onAdjust)(void);
@end

@implementation AstryxAdjustableSlider

/**
 * Always the element, adjustable, whatever the host or the accessibility runtime's state. UISlider's own answers come
 * from UIKit's accessibility bundle, which loads only when an assistive client (VoiceOver, an automation driver) is
 * active: without it a UISlider answers NO and no adjustable trait (an XCTest unit run), so the element must not hang on
 * it.
 */
- (BOOL)isAccessibilityElement
{
  return YES;
}

- (UIAccessibilityTraits)accessibilityTraits
{
  UIAccessibilityTraits traits = [super accessibilityTraits] | UIAccessibilityTraitAdjustable;
  return self.enabled ? traits : traits | UIAccessibilityTraitNotEnabled;
}

/** `accessibilityStepValue` is in the slider's own 0…1 units (the view maps the range onto them). */
- (void)adjustBy:(double)direction
{
  if (!self.enabled) return;
  double step = self.accessibilityStepValue > 0 ? self.accessibilityStepValue : 0.1;
  float next = (float)MIN(MAX((double)self.value + direction * step, 0.0), 1.0);
  if (next == self.value) return;
  self.value = next;
  if (self.onAdjust) self.onAdjust();
}

- (void)accessibilityIncrement
{
  [self adjustBy:1];
}

- (void)accessibilityDecrement
{
  [self adjustBy:-1];
}

@end

static NSString *_Nullable AstryxSliderNilIfEmpty(NSString *_Nullable text)
{
  return text.length > 0 ? text : nil;
}

@implementation AstryxNativeSliderView {
  AstryxAdjustableSlider *_slider;
  BOOL _tracking;
  BOOL _hasPendingValue;
  double _pendingValue;
  CFTimeInterval _lastSent;
  BOOL _trailingScheduled;
  double _lastSentValue;
  /** The values emitted during this drag: a held value that is one of them is only their echo (the caller lags the throttle). */
  NSMutableSet<NSNumber *> *_emittedThisDrag;
  CGSize _reportedSize;
}

@synthesize value = _value;
@synthesize minimumValue = _minimumValue;
@synthesize maximumValue = _maximumValue;
@synthesize step = _step;
@synthesize changeInterval = _changeInterval;
@synthesize enabledProp = _enabledProp;
@synthesize showsValueIndicator = _showsValueIndicator;
@synthesize layoutDirectionProp = _layoutDirectionProp;
@synthesize appearance = _appearance;
@synthesize minimumTrackTint = _minimumTrackTint;
@synthesize maximumTrackTint = _maximumTrackTint;
@synthesize thumbTint = _thumbTint;
@synthesize axLabel = _axLabel;
@synthesize axHint = _axHint;
@synthesize axValueText = _axValueText;
@synthesize axStep = _axStep;
@synthesize eventSink = _eventSink;

- (void)setMinimumTrackTint:(AstryxSeamOptionalColor)minimumTrackTint
{
  _minimumTrackTint = minimumTrackTint;
  _minimumTrackTintUIColor = AstryxSeamOptionalUIColor(minimumTrackTint);
}

- (void)setMaximumTrackTint:(AstryxSeamOptionalColor)maximumTrackTint
{
  _maximumTrackTint = maximumTrackTint;
  _maximumTrackTintUIColor = AstryxSeamOptionalUIColor(maximumTrackTint);
}

- (void)setThumbTint:(AstryxSeamOptionalColor)thumbTint
{
  _thumbTint = thumbTint;
  _thumbTintUIColor = AstryxSeamOptionalUIColor(thumbTint);
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    // The spec's defaults: the engine sets only props that differ from them.
    _maximumValue = 1;
    _changeInterval = 100;
    _enabledProp = YES;
    _slider = [[AstryxAdjustableSlider alloc] initWithFrame:self.bounds];
    _slider.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    _slider.continuous = YES;
    [_slider addTarget:self action:@selector(handleValueChanged) forControlEvents:UIControlEventValueChanged];
    [_slider addTarget:self action:@selector(handleTouchDown) forControlEvents:UIControlEventTouchDown];
    [_slider addTarget:self action:@selector(handleTouchEnd) forControlEvents:UIControlEventTouchUpInside | UIControlEventTouchUpOutside | UIControlEventTouchCancel];
    __weak __typeof(self) weakSelf = self;
    _slider.onAdjust = ^{
      [weakSelf adjusted];
    };
    _emittedThisDrag = [NSMutableSet set];
    [self addSubview:_slider];
    self.isAccessibilityElement = NO;
    _lastSentValue = NAN;
  }
  return self;
}

/** The slider is the element, never this view. */
- (BOOL)isAccessibilityElement
{
  return NO;
}

#pragma mark Range

/**
 * The UISlider runs over 0…1 (its value is a Float); the range maps onto it, so a large range (milliseconds, a
 * timestamp) keeps Double precision in the values reported and in the step grid.
 */
- (double)valueOfFraction:(float)fraction
{
  double minimum = _minimumValue;
  double maximum = MAX(_maximumValue, minimum);
  return minimum + (double)fraction * (maximum - minimum);
}

- (float)fractionOfValue:(double)value
{
  double minimum = _minimumValue;
  double maximum = MAX(_maximumValue, minimum);
  double span = maximum - minimum;
  return span > 0 ? (float)((MIN(MAX(value, minimum), maximum) - minimum) / span) : 0;
}

/** The slider's current value in the range's units, snapped. */
- (double)currentValue
{
  return [self snapped:[self valueOfFraction:_slider.value]];
}

/** The value snapped to the step grid (from the minimum), within the range. */
- (double)snapped:(double)raw
{
  double minimum = _minimumValue;
  double maximum = MAX(_maximumValue, minimum);
  double value = MIN(MAX(raw, minimum), maximum);
  if (_step > 0) value = MIN(maximum, minimum + round((value - minimum) / _step) * _step);
  return value;
}

#pragma mark Events

- (void)emitChange:(double)value
{
  if (self.eventSink == nil || value == _lastSentValue) return;
  _lastSentValue = value;
  if (_tracking) [_emittedThisDrag addObject:@(value)];
  _lastSent = CACurrentMediaTime();
  [self.eventSink onValueChange:value];
}

- (void)handleValueChanged
{
  double value = [self currentValue];
  float fraction = [self fractionOfValue:value];
  if (fraction != _slider.value) _slider.value = fraction;
  if (!_tracking) return;  // an accessibility adjustment commits on its own
  double interval = MAX(_changeInterval, 0) / 1000.0;
  CFTimeInterval now = CACurrentMediaTime();
  if (now - _lastSent >= interval) {
    [self emitChange:value];
    return;
  }
  if (_trailingScheduled) return;
  _trailingScheduled = YES;
  __weak __typeof(self) weakSelf = self;
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)((interval - (now - _lastSent)) * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
    __typeof(self) strongSelf = weakSelf;
    if (strongSelf == nil) return;
    strongSelf->_trailingScheduled = NO;
    if (strongSelf->_tracking) [strongSelf emitChange:[strongSelf currentValue]];
  });
}

- (void)sendSliding:(BOOL)sliding
{
  [self.eventSink onSlidingChange:sliding];
}

- (void)handleTouchDown
{
  _tracking = YES;
  _lastSentValue = NAN;
  [_emittedThisDrag removeAllObjects];
  [self sendSliding:YES];
}

- (void)handleTouchEnd
{
  if (!_tracking) return;
  [self emitChange:[self currentValue]];  // the move's last value, before the commit
  _tracking = NO;
  [self sendSliding:NO];
  [self commit];
  if (_hasPendingValue) {
    _hasPendingValue = NO;
    // A held value that is only the echo of this drag's own (throttled) emits would pull the thumb back: dropped. Any
    // other value is the caller's own (a clamp, a change) and applies.
    if (![_emittedThisDrag containsObject:@(_pendingValue)]) _slider.value = [self fractionOfValue:[self snapped:_pendingValue]];
  }
  [_emittedThisDrag removeAllObjects];
}

/** A VoiceOver increment or decrement: snapped to the grid, then reported as a move and a commit (a release's order). */
- (void)adjusted
{
  double value = [self currentValue];
  _slider.value = [self fractionOfValue:value];
  [self emitChange:value];
  [self commit];
}

- (void)commit
{
  [self.eventSink onValueCommit:[self currentValue]];
}

- (void)restoreValue:(double)value
{
  if (_tracking) {
    _pendingValue = value;
    _hasPendingValue = YES;
    return;
  }
  _slider.value = [self fractionOfValue:[self snapped:value]];
}

#pragma mark Apply

- (void)didUpdateProps
{
  // The test id names the slider itself (the accessibility element, adjustable with its value).
  _slider.accessibilityIdentifier = AstryxSliderNilIfEmpty(_testIdentifier);
  if (_appearance.colorScheme.length > 0) {
    self.overrideUserInterfaceStyle = [_appearance.colorScheme isEqualToString:@"dark"] ? UIUserInterfaceStyleDark : UIUserInterfaceStyleLight;
  } else {
    self.overrideUserInterfaceStyle = UIUserInterfaceStyleUnspecified;
  }
  _slider.semanticContentAttribute = _layoutDirectionProp == AstryxNativeSliderSeamLayoutDirectionRtl ? UISemanticContentAttributeForceRightToLeft
                                                                                                    : UISemanticContentAttributeForceLeftToRight;
  double minimum = _minimumValue;
  double maximum = MAX(_maximumValue, minimum);
  double span = maximum - minimum;
  _slider.minimumValue = 0;
  _slider.maximumValue = 1;
  if (_tracking) {
    // The finger owns the thumb: the latest value waits for the release.
    _pendingValue = _value;
    _hasPendingValue = YES;
  } else {
    _slider.value = [self fractionOfValue:[self snapped:_value]];
  }
  _slider.enabled = _enabledProp;
  _slider.minimumTrackTintColor = _minimumTrackTintUIColor;
  _slider.maximumTrackTintColor = _maximumTrackTintUIColor;
  _slider.thumbTintColor = _thumbTintUIColor;
  double axStep = _axStep > 0 ? _axStep : _step;
  _slider.accessibilityStepValue = (span > 0 && axStep > 0) ? axStep / span : 0;
  _slider.accessibilityLabel = AstryxSliderNilIfEmpty(_axLabel);
  _slider.accessibilityHint = AstryxSliderNilIfEmpty(_axHint);
  _slider.accessibilityValue = AstryxSliderNilIfEmpty(_axValueText);
  [self reportIntrinsicSize];
}

#pragma mark Size

- (void)reportIntrinsicSize
{
  CGSize fitting = [_slider sizeThatFits:CGSizeMake(CGFLOAT_MAX, CGFLOAT_MAX)];
  // A slider has no width of its own (it fills the width it is given): UISlider answers the offered width back, so a
  // width that is not a real fit is reported as 0.
  CGFloat width = isfinite(fitting.width) && fitting.width < 100000 ? ceil(fitting.width) : 0;
  CGSize size = CGSizeMake(width, ceil(fitting.height));
  if (CGSizeEqualToSize(size, _reportedSize) || self.eventSink == nil) return;
  _reportedSize = size;
  [self.eventSink onIntrinsicSize:size.width height:size.height];
}

- (void)resendIntrinsicSize
{
  _reportedSize = CGSizeZero;
  [self reportIntrinsicSize];
}

- (void)prepareForReuse
{
  _tracking = NO;
  _hasPendingValue = NO;
  _trailingScheduled = NO;
  _lastSentValue = NAN;
  [_emittedThisDrag removeAllObjects];
  _slider.accessibilityIdentifier = nil;
  _reportedSize = CGSizeZero;
}

@end
