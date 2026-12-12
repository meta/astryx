// Copyright (c) Meta Platforms, Inc. and affiliates.

// The keyboard dock's side-inset animation: see AstryxDockSideAnimator.h.
//
// Why this shape: React lays the dock's children out (Yoga owns the composer's width), so the width can only change in a
// commit; the library keeps that change in the keyboard's one padding commit (KeyboardAccessoryView: the side padding
// follows the same branch as the bottom padding). What the platform adds is the motion: the dock captures its subtree's
// geometry when it sees that commit coming (its own Update mutation with other left/right content insets) and, once the
// commit is mounted, gives every changed layer an animation from the captured geometry to the model — the way a UIKit
// layout animation (Messages' input bar) moves every frame it changed, here as explicit Core Animation so the layers
// React Native builds beside a view (background, border, box shadows) move with it. Each layer's position and size are
// interpolated with the same timing, so a nested layer's drawn frame is the interpolation of its whole chain (a body fill
// painted out to the dock's edges against its parent's padding stays where it is). Nothing runs per frame on the main or
// JavaScript thread: the render server interpolates.
#import "AstryxDockSideAnimator.h"

#include <cmath>

static NSString *const AstryxDockSideKeyPrefix = @"astryx.dockSide.";

BOOL AstryxDockSideInsetsChanged(CGFloat oldLeft, CGFloat oldRight, CGFloat newLeft, CGFloat newRight)
{
  if (!std::isfinite(oldLeft) || !std::isfinite(oldRight) || !std::isfinite(newLeft) || !std::isfinite(newRight)) return NO;
  return std::fabs(oldLeft - newLeft) > 0.01 || std::fabs(oldRight - newRight) > 0.01;
}

CASpringAnimation *AstryxDockSideSpring(void)
{
  CASpringAnimation *spring = [CASpringAnimation animation];
  spring.mass = 1;
  spring.stiffness = 543;
  spring.damping = 2 * std::sqrt(543.0);
  spring.initialVelocity = 0;
  spring.duration = spring.settlingDuration;
  return spring;
}

CGFloat AstryxDockSideProgress(CABasicAnimation *timing, CFTimeInterval elapsed)
{
  if (timing == nil || !std::isfinite(elapsed) || elapsed <= 0) return 0;
  if ([timing isKindOfClass:CASpringAnimation.class]) {
    // A damped spring from displacement 1 to 0 (initialVelocity toward the target, in displacements per second).
    CASpringAnimation *spring = (CASpringAnimation *)timing;
    double m = spring.mass > 0 ? spring.mass : 1, k = spring.stiffness > 0 ? spring.stiffness : 100, c = MAX(0.0, (double)spring.damping), v0 = spring.initialVelocity;
    double t = elapsed;
    double w0 = std::sqrt(k / m), zeta = c / (2 * std::sqrt(k * m));
    double x;
    if (zeta < 1 - 1e-6) {
      double wd = w0 * std::sqrt(1 - zeta * zeta);
      x = std::exp(-zeta * w0 * t) * (std::cos(wd * t) + ((zeta * w0 - v0) / wd) * std::sin(wd * t));
    } else if (zeta <= 1 + 1e-6) {
      x = std::exp(-w0 * t) * (1 + (w0 - v0) * t);
    } else {
      double root = std::sqrt(zeta * zeta - 1);
      double r1 = -w0 * (zeta - root), r2 = -w0 * (zeta + root);
      double a = (-v0 - r2) / (r1 - r2);
      x = a * std::exp(r1 * t) + (1 - a) * std::exp(r2 * t);
    }
    return (CGFloat)(1 - x);
  }
  CFTimeInterval duration = timing.duration > 0 ? timing.duration : 0.25;
  double t = MIN(1.0, elapsed / duration);
  CAMediaTimingFunction *function = timing.timingFunction;
  if (function == nil) return (CGFloat)t;
  float p1[2], p2[2];
  [function getControlPointAtIndex:1 values:p1];
  [function getControlPointAtIndex:2 values:p2];
  // The cubic Bézier from (0, 0) to (1, 1): the parameter whose x is t (x is monotonic on [0, 1]), then its y.
  auto bezier = [](double s, double a, double b) { return 3 * (1 - s) * (1 - s) * s * a + 3 * (1 - s) * s * s * b + s * s * s; };
  double lo = 0, hi = 1, s = t;
  for (int i = 0; i < 40; i++) {
    s = (lo + hi) / 2;
    if (bezier(s, p1[0], p2[0]) < t) lo = s; else hi = s;
  }
  return (CGFloat)bezier(s, p1[1], p2[1]);
}

/** One layer's geometry at capture time. */
@interface AstryxDockSideLayerState : NSObject
@property (nonatomic, weak) CALayer *layer;
@property (nonatomic) Class layerClass;
@property (nonatomic) CGPoint position;
@property (nonatomic) CGSize size;
@property (nonatomic) CGPoint anchor;
@property (nonatomic) CGFloat cornerRadius;
@property (nonatomic) BOOL stretchesContents;
@property (nonatomic, strong, nullable) id shadowPath;
@property (nonatomic, strong, nullable) id path;
@property (nonatomic, strong, nullable) id maskPath;
@end

@implementation AstryxDockSideLayerState
@end

/** One held change (holdUntilRelease): the hold animation's key and what its release animates. */
@interface AstryxDockSideHeld : NSObject
@property (nonatomic, weak) CALayer *layer;
@property (nonatomic, copy) NSString *keyPath;
@property (nonatomic, copy) NSString *holdKey;
@property (nonatomic) BOOL additive;
/** Additive: the old − new difference and its zero. A path: the path drawn at the commit. */
@property (nonatomic, strong) id delta;
@property (nonatomic, strong) id zero;
@end

@implementation AstryxDockSideHeld
@end

/** A hold's failsafe length: a change held this long without a release still ends (as a held animation would). */
static const CFTimeInterval AstryxDockSideHoldLimit = 600;

static BOOL AstryxDockSideIsViewLayer(CALayer *layer)
{
  return [layer.delegate isKindOfClass:UIView.class];
}

/**
 * A layer whose drawn contents (a bitmap: a text run, an image) would be stretched by an animated size: one with contents
 * drawn to fill its bounds and no nine-part stretch region (a border image's `contentsCenter` stretches correctly).
 * Its size lands with the commit; its old frame's origin slides to the new one.
 */
static BOOL AstryxDockSideStretchesContents(CALayer *layer)
{
  if (layer.contents == nil) return NO;
  if (!CGRectEqualToRect(layer.contentsCenter, CGRectMake(0, 0, 1, 1))) return NO;
  NSString *gravity = layer.contentsGravity;
  return [gravity isEqualToString:kCAGravityResize] || [gravity isEqualToString:kCAGravityResizeAspect] || [gravity isEqualToString:kCAGravityResizeAspectFill];
}

static id AstryxDockSidePathObject(CGPathRef path)
{
  if (path == NULL) return nil;
  return (__bridge_transfer id)CGPathCreateCopy(path);
}

static AstryxDockSideLayerState *AstryxDockSideCapture(CALayer *layer)
{
  AstryxDockSideLayerState *state = [AstryxDockSideLayerState new];
  state.layer = layer;
  state.layerClass = layer.class;
  state.position = layer.position;
  state.size = layer.bounds.size;
  state.anchor = layer.anchorPoint;
  state.cornerRadius = layer.cornerRadius;
  state.stretchesContents = AstryxDockSideStretchesContents(layer);
  state.shadowPath = AstryxDockSidePathObject(layer.shadowPath);
  if ([layer isKindOfClass:CAShapeLayer.class]) state.path = AstryxDockSidePathObject(((CAShapeLayer *)layer).path);
  if ([layer.mask isKindOfClass:CAShapeLayer.class]) state.maskPath = AstryxDockSidePathObject(((CAShapeLayer *)layer.mask).path);
  return state;
}

@implementation AstryxDockSideAnimator {
  // Every captured layer's state (weak keys: a layer the commit dropped goes, its state stays in the lists below).
  NSMapTable<CALayer *, AstryxDockSideLayerState *> *_byLayer;
  // Each captured layer's non-view sublayers' states, in order: a commit that replaces them (React Native rebuilds its
  // box-shadow layers on every layer invalidation) is matched by kind and order.
  NSMapTable<CALayer *, NSArray<AstryxDockSideLayerState *> *> *_nonViewBySuper;
  NSHashTable<CALayer *> *_animated;
  NSUInteger _generation;
  BOOL _hasCapture;
  // The animation being added (animateLayersUnder:): its timeline's start in media time (NaN: now) and how far that
  // timeline has carried the motion at the commit.
  CFTimeInterval _timelineStart;
  CGFloat _covered;
  // holdUntilRelease: the animation being added holds the old geometry (`_holding`), its changes kept for the release.
  BOOL _holding;
  NSMutableArray<AstryxDockSideHeld *> *_held;
}

/** The catch-up of what a timeline that began before the commit has already covered (a few frames' worth). */
static const CFTimeInterval AstryxDockSideCatchUp = 0.1;

- (instancetype)init
{
  if (self = [super init]) {
    _byLayer = [NSMapTable weakToStrongObjectsMapTable];
    _nonViewBySuper = [NSMapTable weakToStrongObjectsMapTable];
    _animated = [NSHashTable weakObjectsHashTable];
    _timelineStart = NAN;
    _held = [NSMutableArray new];
  }
  return self;
}

- (BOOL)hasCapture
{
  return _hasCapture;
}

- (void)discardCapture
{
  [_byLayer removeAllObjects];
  [_nonViewBySuper removeAllObjects];
  _hasCapture = NO;
}

- (void)captureLayersUnder:(CALayer *)root
{
  [self discardCapture];
  _hasCapture = YES;
  [self captureSublayersOf:root];
}

- (void)captureSublayersOf:(CALayer *)layer
{
  NSMutableArray<AstryxDockSideLayerState *> *nonView = [NSMutableArray new];
  for (CALayer *sublayer in layer.sublayers) {
    AstryxDockSideLayerState *state = AstryxDockSideCapture(sublayer);
    [_byLayer setObject:state forKey:sublayer];
    if (!AstryxDockSideIsViewLayer(sublayer)) [nonView addObject:state];
    [self captureSublayersOf:sublayer];
  }
  if (nonView.count > 0) [_nonViewBySuper setObject:nonView forKey:layer];
}

- (NSUInteger)animateLayersUnder:(CALayer *)root timing:(CABasicAnimation *)timing reduceMotion:(BOOL)reduceMotion
{
  return [self animateLayersUnder:root timing:timing timelineStart:NAN reduceMotion:reduceMotion];
}

- (NSUInteger)animateLayersUnder:(CALayer *)root timing:(CABasicAnimation *)timing timelineStart:(CFTimeInterval)timelineStart reduceMotion:(BOOL)reduceMotion
{
  return [self animateLayersUnder:root timing:timing timelineStart:timelineStart reduceMotion:reduceMotion holdUntilRelease:NO];
}

- (NSUInteger)holdLayersUnder:(CALayer *)root reduceMotion:(BOOL)reduceMotion
{
  return [self animateLayersUnder:root timing:AstryxDockSideSpring() timelineStart:NAN reduceMotion:reduceMotion holdUntilRelease:YES];
}

- (BOOL)isHolding
{
  for (AstryxDockSideHeld *held in _held) {
    if (held.layer != nil && [held.layer animationForKey:held.holdKey] != nil) return YES;
  }
  return NO;
}

- (NSUInteger)releaseHoldWithTiming:(CABasicAnimation *)timing
{
  if (_held.count == 0) return 0;
  _generation += 1;
  _timelineStart = NAN;
  _covered = 0;
  NSHashTable<CALayer *> *layers = [NSHashTable weakObjectsHashTable];
  NSArray<AstryxDockSideHeld *> *held = [_held copy];
  [_held removeAllObjects];
  for (AstryxDockSideHeld *entry in held) {
    CALayer *layer = entry.layer;
    // Gone, or swept (unmounted meanwhile): nothing to release.
    if (layer == nil || [layer animationForKey:entry.holdKey] == nil) continue;
    [layer removeAnimationForKey:entry.holdKey];
    if (entry.additive) {
      [layer addAnimation:[self animationFrom:timing keyPath:entry.keyPath from:entry.delta to:entry.zero additive:YES] forKey:[self keyFor:entry.keyPath]];
    } else {
      CGPathRef now = [entry.keyPath isEqualToString:@"shadowPath"] ? layer.shadowPath : ([layer isKindOfClass:CAShapeLayer.class] ? ((CAShapeLayer *)layer).path : NULL);
      if (now == NULL || CGPathEqualToPath((__bridge CGPathRef)entry.delta, now)) continue;
      [layer addAnimation:[self animationFrom:timing keyPath:entry.keyPath from:entry.delta to:AstryxDockSidePathObject(now) additive:NO] forKey:[self keyFor:entry.keyPath]];
    }
    [layers addObject:layer];
    [_animated addObject:layer];
  }
  return layers.count;
}

- (NSUInteger)animateLayersUnder:(CALayer *)root timing:(CABasicAnimation *)timing timelineStart:(CFTimeInterval)timelineStart reduceMotion:(BOOL)reduceMotion holdUntilRelease:(BOOL)hold
{
  if (!_hasCapture) return 0;
  _holding = hold && !reduceMotion;
  NSUInteger count = 0;
  if (!reduceMotion) {
    _generation += 1;
    CFTimeInterval now = CACurrentMediaTime();
    CGFloat covered = std::isfinite(timelineStart) && timelineStart < now ? AstryxDockSideProgress(timing, now - timelineStart) : 0;
    covered = std::isfinite(covered) ? MAX((CGFloat)0, MIN((CGFloat)1, covered)) : 0;
    // A timeline that has carried almost nothing yet, or almost everything: the motion simply starts now.
    if (covered <= 0.001 || covered >= 0.999) {
      _timelineStart = NAN;
      _covered = 0;
    } else {
      _timelineStart = timelineStart;
      _covered = covered;
    }
    if (_holding) {
      _timelineStart = NAN;
      _covered = 0;
    }
    count = [self animateSublayersOf:root timing:timing];
  }
  _holding = NO;
  [self discardCapture];
  return count;
}

- (NSUInteger)animateSublayersOf:(CALayer *)layer timing:(CABasicAnimation *)timing
{
  NSUInteger count = 0;
  // The captured non-view sublayers this commit took off the layer: the states a rebuilt one inherits, by kind and order.
  NSMutableArray<AstryxDockSideLayerState *> *replaced = [NSMutableArray new];
  for (AstryxDockSideLayerState *state in [_nonViewBySuper objectForKey:layer]) {
    CALayer *captured = state.layer;
    if (captured == nil || captured.superlayer != layer) [replaced addObject:state];
  }
  for (CALayer *sublayer in [layer.sublayers copy]) {
    AstryxDockSideLayerState *state = [_byLayer objectForKey:sublayer];
    if (state == nil && !AstryxDockSideIsViewLayer(sublayer)) {
      for (NSUInteger i = 0; i < replaced.count; i++) {
        if (replaced[i].layerClass == sublayer.class) {
          state = replaced[i];
          [replaced removeObjectAtIndex:i];
          break;
        }
      }
    }
    if (state != nil && [self animateLayer:sublayer from:state timing:timing]) count += 1;
    count += [self animateSublayersOf:sublayer timing:timing];
  }
  return count;
}

- (CABasicAnimation *)animationFrom:(CABasicAnimation *)timing keyPath:(NSString *)keyPath from:(id)from to:(id)to additive:(BOOL)additive
{
  CABasicAnimation *animation = [timing copy];
  animation.keyPath = keyPath;
  animation.fromValue = from;
  animation.toValue = to;
  animation.byValue = nil;
  animation.additive = additive;
  animation.removedOnCompletion = YES;
  animation.fillMode = kCAFillModeRemoved;
  // A copy of another layer's animation (the keyboard ride's) carries that one's clock: this one starts at the commit
  // unless the caller places it on a timeline.
  animation.beginTime = 0;
  animation.timeOffset = 0;
  animation.speed = 1;
  animation.repeatCount = 0;
  animation.autoreverses = NO;
  animation.delegate = nil;
  return animation;
}

/**
 * An additive animation of `delta` (an NSValue or NSNumber of the old − new difference) to `zero` on the layer, on the
 * current timeline: from the timeline's start when it began before the commit, plus the catch-up of what it covered.
 */
- (void)addAdditive:(NSString *)keyPath delta:(id)delta covered:(id)covered zero:(id)zero on:(CALayer *)layer timing:(CABasicAnimation *)timing
{
  if (_holding) {
    // Held: the old geometry stays drawn (a constant additive difference) until the release animates it away.
    CABasicAnimation *hold = [CABasicAnimation animationWithKeyPath:keyPath];
    hold.additive = YES;
    hold.fromValue = delta;
    hold.toValue = delta;
    hold.duration = AstryxDockSideHoldLimit;
    NSString *key = [self keyFor:[keyPath stringByAppendingString:@".hold"]];
    [layer addAnimation:hold forKey:key];
    AstryxDockSideHeld *entry = [AstryxDockSideHeld new];
    entry.layer = layer;
    entry.keyPath = keyPath;
    entry.holdKey = key;
    entry.additive = YES;
    entry.delta = delta;
    entry.zero = zero;
    [_held addObject:entry];
    return;
  }
  CABasicAnimation *main = [self animationFrom:timing keyPath:keyPath from:delta to:zero additive:YES];
  if (std::isfinite(_timelineStart)) main.beginTime = [layer convertTime:_timelineStart fromLayer:nil];
  [layer addAnimation:main forKey:[self keyFor:keyPath]];
  if (covered == nil) return;
  CABasicAnimation *catchUp = [CABasicAnimation animationWithKeyPath:keyPath];
  catchUp.additive = YES;
  catchUp.fromValue = covered;
  catchUp.toValue = zero;
  catchUp.duration = AstryxDockSideCatchUp;
  catchUp.timingFunction = [CAMediaTimingFunction functionWithName:kCAMediaTimingFunctionEaseOut];
  [layer addAnimation:catchUp forKey:[self keyFor:[keyPath stringByAppendingString:@".catchUp"]]];
}

- (NSString *)keyFor:(NSString *)keyPath
{
  return [NSString stringWithFormat:@"%@%lu.%@", AstryxDockSideKeyPrefix, (unsigned long)_generation, keyPath];
}

/** The path a path animation starts from: the drawn one while an earlier animation of it runs, else the captured one. */
static id AstryxDockSideDrawnPath(CALayer *layer, NSString *keyPath, id captured)
{
  BOOL running = NO;
  for (NSString *key in layer.animationKeys) {
    CAAnimation *animation = [layer animationForKey:key];
    if ([animation isKindOfClass:CAPropertyAnimation.class] && [((CAPropertyAnimation *)animation).keyPath isEqualToString:keyPath]) {
      running = YES;
      break;
    }
  }
  if (!running) return captured;
  CALayer *presented = layer.presentationLayer;
  if (presented == nil) return captured;
  CGPathRef path = [keyPath isEqualToString:@"shadowPath"] ? presented.shadowPath : ([presented isKindOfClass:CAShapeLayer.class] ? ((CAShapeLayer *)presented).path : NULL);
  return AstryxDockSidePathObject(path) ?: captured;
}

- (BOOL)animatePath:(id)captured on:(CALayer *)layer keyPath:(NSString *)keyPath now:(CGPathRef)now timing:(CABasicAnimation *)timing
{
  if (captured == nil || now == NULL || CGPathEqualToPath((__bridge CGPathRef)captured, now)) return NO;
  id from = AstryxDockSideDrawnPath(layer, keyPath, captured);
  if (_holding) {
    CABasicAnimation *hold = [CABasicAnimation animationWithKeyPath:keyPath];
    hold.fromValue = from;
    hold.toValue = from;
    hold.duration = AstryxDockSideHoldLimit;
    NSString *key = [self keyFor:[keyPath stringByAppendingString:@".hold"]];
    [layer addAnimation:hold forKey:key];
    AstryxDockSideHeld *entry = [AstryxDockSideHeld new];
    entry.layer = layer;
    entry.keyPath = keyPath;
    entry.holdKey = key;
    entry.additive = NO;
    entry.delta = from;
    [_held addObject:entry];
    return YES;
  }
  CABasicAnimation *animation = [self animationFrom:timing keyPath:keyPath from:from to:AstryxDockSidePathObject(now) additive:NO];
  if (std::isfinite(_timelineStart) && ![animation isKindOfClass:CASpringAnimation.class]) {
    // A curve that began before the commit: the path runs over what remains of it (at least the catch-up).
    animation.duration = MAX(AstryxDockSideCatchUp, _timelineStart + timing.duration - CACurrentMediaTime());
  }
  [layer addAnimation:animation forKey:[self keyFor:keyPath]];
  return YES;
}

- (BOOL)animateLayer:(CALayer *)layer from:(AstryxDockSideLayerState *)state timing:(CABasicAnimation *)timing
{
  CGPoint position = layer.position;
  CGSize size = layer.bounds.size;
  CGPoint fromPosition = state.position;
  CGSize fromSize = state.size;
  if (state.stretchesContents || AstryxDockSideStretchesContents(layer)) {
    // Drawn contents keep the new size (never stretched); the old frame's origin slides to the new one.
    fromPosition = CGPointMake(state.position.x - state.anchor.x * state.size.width + layer.anchorPoint.x * size.width, state.position.y - state.anchor.y * state.size.height + layer.anchorPoint.y * size.height);
    fromSize = size;
  }
  BOOL animated = NO;
  CGFloat dx = fromPosition.x - position.x, dy = fromPosition.y - position.y;
  if (std::isfinite(dx) && std::isfinite(dy) && (std::fabs(dx) > 0.01 || std::fabs(dy) > 0.01)) {
    id covered = _covered > 0 ? [NSValue valueWithCGPoint:CGPointMake(dx * _covered, dy * _covered)] : nil;
    [self addAdditive:@"position" delta:[NSValue valueWithCGPoint:CGPointMake(dx, dy)] covered:covered zero:[NSValue valueWithCGPoint:CGPointZero] on:layer timing:timing];
    animated = YES;
  }
  CGFloat dw = fromSize.width - size.width, dh = fromSize.height - size.height;
  if (std::isfinite(dw) && std::isfinite(dh) && (std::fabs(dw) > 0.01 || std::fabs(dh) > 0.01)) {
    // Additive on the bounds with a zero origin delta: a scroll view's offset (its bounds' origin) is never touched.
    id covered = _covered > 0 ? [NSValue valueWithCGRect:CGRectMake(0, 0, dw * _covered, dh * _covered)] : nil;
    [self addAdditive:@"bounds" delta:[NSValue valueWithCGRect:CGRectMake(0, 0, dw, dh)] covered:covered zero:[NSValue valueWithCGRect:CGRectZero] on:layer timing:timing];
    animated = YES;
  }
  CGFloat dr = state.cornerRadius - layer.cornerRadius;
  if (std::isfinite(dr) && std::fabs(dr) > 0.01) {
    [self addAdditive:@"cornerRadius" delta:@(dr) covered:(_covered > 0 ? @(dr * _covered) : nil) zero:@0 on:layer timing:timing];
    animated = YES;
  }
  if ([self animatePath:state.shadowPath on:layer keyPath:@"shadowPath" now:layer.shadowPath timing:timing]) animated = YES;
  if ([layer isKindOfClass:CAShapeLayer.class] && [self animatePath:state.path on:layer keyPath:@"path" now:((CAShapeLayer *)layer).path timing:timing]) animated = YES;
  if ([layer.mask isKindOfClass:CAShapeLayer.class] && [self animatePath:state.maskPath on:layer.mask keyPath:@"path" now:((CAShapeLayer *)layer.mask).path timing:timing]) {
    [_animated addObject:layer.mask];
    animated = YES;
  }
  if (animated) [_animated addObject:layer];
  return animated;
}

static void AstryxDockSideRemoveAnimations(CALayer *layer)
{
  for (NSString *key in [layer.animationKeys copy]) {
    if ([key hasPrefix:AstryxDockSideKeyPrefix]) [layer removeAnimationForKey:key];
  }
}

static BOOL AstryxDockSideHasAnimations(CALayer *layer)
{
  for (NSString *key in layer.animationKeys) {
    if ([key hasPrefix:AstryxDockSideKeyPrefix]) return YES;
  }
  return NO;
}

static BOOL AstryxDockSideIsUnder(CALayer *layer, CALayer *root)
{
  // A mask is under its owner, which has no sublayer link to it: follow the owner (the mask's superlayer is nil).
  for (CALayer *current = layer; current != nil; current = current.superlayer) {
    if (current == root) return YES;
  }
  return NO;
}

- (void)sweepLayersNotUnder:(CALayer *)root
{
  if (_animated.count == 0) return;
  for (CALayer *layer in [_animated allObjects]) {
    if (!AstryxDockSideHasAnimations(layer)) {
      [_animated removeObject:layer];
      continue;
    }
    if (layer.superlayer == nil && ![self isLiveMask:layer under:root] && !AstryxDockSideIsUnder(layer, root)) {
      AstryxDockSideRemoveAnimations(layer);
      [_animated removeObject:layer];
    } else if (layer.superlayer != nil && !AstryxDockSideIsUnder(layer, root)) {
      AstryxDockSideRemoveAnimations(layer);
      [_animated removeObject:layer];
    }
  }
}

/** Whether `layer` is the mask of an animated layer still under `root`. */
- (BOOL)isLiveMask:(CALayer *)layer under:(CALayer *)root
{
  for (CALayer *owner in _animated) {
    if (owner.mask == layer) return AstryxDockSideIsUnder(owner, root);
  }
  return NO;
}

- (void)removeAllAnimations
{
  for (CALayer *layer in [_animated allObjects]) AstryxDockSideRemoveAnimations(layer);
  [_animated removeAllObjects];
  [_held removeAllObjects];
}

/**
 * Whether one of this animator's animations on the layer is still running at the current media time (Core Animation
 * removes a finished one only at a later commit, so a finished one may still be listed).
 */
static BOOL AstryxDockSideHasRunningAnimations(CALayer *layer)
{
  CFTimeInterval now = [layer convertTime:CACurrentMediaTime() fromLayer:nil];
  for (NSString *key in layer.animationKeys) {
    if (![key hasPrefix:AstryxDockSideKeyPrefix]) continue;
    CAAnimation *animation = [layer animationForKey:key];
    // Not committed yet (no begin time assigned): it starts at the next commit.
    if (animation.beginTime <= 0) return YES;
    if (now < animation.beginTime + animation.duration) return YES;
  }
  return NO;
}

- (NSUInteger)animatedLayerCount
{
  NSUInteger count = 0;
  for (CALayer *layer in _animated) {
    if (AstryxDockSideHasRunningAnimations(layer)) count += 1;
  }
  return count;
}

@end
