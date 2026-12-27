// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxSymbolView: React Native's component view for an Astryx icon drawn as an SF Symbol. The image, weight, tint,
// mirroring and effects live in AstryxSymbolSurfaceView (no React Native types), a subview filling this view;
// AstryxSymbolSurfaceView.mm describes the behaviour.
//
// - Each update writes the props that changed through the generated AstryxSymbolViewHost, in spec order, then calls
//   didUpdateProps once; the colour goes through the surface's UIColor setter, so a dynamic colour still follows light
//   and dark.
// - The effect count's first value after mount or recycle is always written: it sets the surface's baseline (a count
//   already non-zero never plays).
// - Recycling (Fabric reuses views): prepareForRecycle returns the surface to a fresh view.
#import "AstryxSymbolView.h"

#import "AstryxSymbolSurfaceView.h"

#import <React/RCTConversions.h>
#import <react/renderer/components/AstryxPlatformSpec/ComponentDescriptors.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>
#import <react/renderer/components/AstryxPlatformSpec/RCTComponentViewHelpers.h>

using namespace facebook::react;

/** React Native's codegen enums as the seam's (both list the spec's cases in spec order). */
static AstryxSymbolViewSeamWeight AstryxSymbolSeamWeight(AstryxSymbolViewWeight weight)
{
  switch (weight) {
    case AstryxSymbolViewWeight::UltraLight: return AstryxSymbolViewSeamWeightUltraLight;
    case AstryxSymbolViewWeight::Thin: return AstryxSymbolViewSeamWeightThin;
    case AstryxSymbolViewWeight::Light: return AstryxSymbolViewSeamWeightLight;
    case AstryxSymbolViewWeight::Regular: return AstryxSymbolViewSeamWeightRegular;
    case AstryxSymbolViewWeight::Medium: return AstryxSymbolViewSeamWeightMedium;
    case AstryxSymbolViewWeight::Semibold: return AstryxSymbolViewSeamWeightSemibold;
    case AstryxSymbolViewWeight::Bold: return AstryxSymbolViewSeamWeightBold;
    case AstryxSymbolViewWeight::Heavy: return AstryxSymbolViewSeamWeightHeavy;
    case AstryxSymbolViewWeight::Black: return AstryxSymbolViewSeamWeightBlack;
  }
  return AstryxSymbolViewSeamWeightRegular;
}

static AstryxSymbolViewSeamEffect AstryxSymbolSeamEffect(AstryxSymbolViewEffect effect)
{
  switch (effect) {
    case AstryxSymbolViewEffect::None: return AstryxSymbolViewSeamEffectNone;
    case AstryxSymbolViewEffect::Bounce: return AstryxSymbolViewSeamEffectBounce;
    case AstryxSymbolViewEffect::Pulse: return AstryxSymbolViewSeamEffectPulse;
    case AstryxSymbolViewEffect::VariableColor: return AstryxSymbolViewSeamEffectVariableColor;
    case AstryxSymbolViewEffect::Scale: return AstryxSymbolViewSeamEffectScale;
    case AstryxSymbolViewEffect::Wiggle: return AstryxSymbolViewSeamEffectWiggle;
    case AstryxSymbolViewEffect::Rotate: return AstryxSymbolViewSeamEffectRotate;
    case AstryxSymbolViewEffect::Breathe: return AstryxSymbolViewSeamEffectBreathe;
    case AstryxSymbolViewEffect::DrawOn: return AstryxSymbolViewSeamEffectDrawOn;
    case AstryxSymbolViewEffect::DrawOff: return AstryxSymbolViewSeamEffectDrawOff;
  }
  return AstryxSymbolViewSeamEffectNone;
}

@interface AstryxSymbolView () <RCTAstryxSymbolViewViewProtocol>
@end

@implementation AstryxSymbolView {
  AstryxSymbolSurfaceView *_surface;
  /** The effect count was written since mount or recycle (the first write sets the surface's baseline). */
  BOOL _wroteEffectTrigger;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxSymbolViewComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const AstryxSymbolViewProps>();
    _props = defaultProps;
    // The surface fills this view's bounds (not React Native's content frame, which padding and borders inset).
    _surface = [[AstryxSymbolSurfaceView alloc] initWithFrame:self.bounds];
    _surface.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    [self addSubview:_surface];
  }
  return self;
}

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps
{
  const auto &next = *std::static_pointer_cast<const AstryxSymbolViewProps>(props);
  AstryxSymbolSurfaceView *surface = _surface;
  // Every prop but the colour goes through the seam, changed ones only, in spec order; the colour keeps React Native's
  // own UIColor.
  NSString *name = RCTNSStringFromStringNilIfEmpty(next.systemName);
  if (!(name == surface.systemName || [name isEqualToString:surface.systemName])) surface.systemName = name;
  if ((double)next.pointSize != surface.pointSize) surface.pointSize = next.pointSize;
  AstryxSymbolViewSeamWeight weight = AstryxSymbolSeamWeight(next.weight);
  if (weight != surface.weight) surface.weight = weight;
  surface.symbolUIColor = RCTUIColorFromSharedColor(next.symbolColor);
  if ((BOOL)next.mirrored != surface.mirrored) surface.mirrored = next.mirrored;
  AstryxSymbolViewSeamEffect effect = AstryxSymbolSeamEffect(next.effect);
  if (effect != surface.effect) surface.effect = effect;
  if ((int32_t)next.effectTrigger != surface.effectTrigger || !_wroteEffectTrigger) {
    surface.effectTrigger = next.effectTrigger;
    _wroteEffectTrigger = YES;
  }
  if ((BOOL)next.effectRepeat != surface.effectRepeat) surface.effectRepeat = next.effectRepeat;
  [surface didUpdateProps];
  [super updateProps:props oldProps:oldProps];
}

- (void)prepareForRecycle
{
  [super prepareForRecycle];
  [_surface prepareForReuse];
  _wroteEffectTrigger = NO;
}

@end
