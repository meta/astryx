// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxGlassContainerSurfaceView: the glass container's UIKit half (AstryxGlassContainerView.mm describes the
// behaviour). It knows no engine: it adopts the generated AstryxGlassContainerViewHost (`spacing` in, didUpdateProps
// once per update), children in `childHost`. A touch that
// hits no child passes through it.
#import "AstryxGlassContainerSurfaceView.h"

/** An effect view that is never the target of a touch itself: only what is inside its contentView is. */
@interface AstryxPassThroughEffectView : UIVisualEffectView
@end

@implementation AstryxPassThroughEffectView
- (UIView *)hitTest:(CGPoint)point withEvent:(UIEvent *)event
{
  UIView *hit = [super hitTest:point withEvent:event];
  return hit == self || hit == self.contentView ? nil : hit;
}
@end

@implementation AstryxGlassContainerSurfaceView {
  AstryxPassThroughEffectView *_effectView;
  BOOL _hasApplied;
  double _appliedSpacing;
}

@synthesize spacing = _spacing;

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    _effectView = [[AstryxPassThroughEffectView alloc] initWithEffect:nil];
    _effectView.frame = self.bounds;
    _effectView.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    [self addSubview:_effectView];
  }
  return self;
}

- (UIView *)childHost
{
  return _effectView.contentView;
}

/** Never the target itself: a touch that hits no child passes on to the hosting view. */
- (UIView *)hitTest:(CGPoint)point withEvent:(UIEvent *)event
{
  UIView *hit = [super hitTest:point withEvent:event];
  return hit == self ? nil : hit;
}

- (void)layoutSubviews
{
  [super layoutSubviews];
  _effectView.frame = self.bounds;
}

- (void)didUpdateProps
{
  // A new effect only when the spacing changes (or none is set yet): replacing it re-renders the group.
  BOOL changed = !_hasApplied || _appliedSpacing != _spacing || _effectView.effect == nil;
  if (@available(iOS 26.0, *)) {
    if (changed) {
      UIGlassContainerEffect *effect = [[UIGlassContainerEffect alloc] init];
      effect.spacing = MAX(0, _spacing);
      _effectView.effect = effect;
    }
  }
  _hasApplied = YES;
  _appliedSpacing = _spacing;
}

@end
