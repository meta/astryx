// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxPinchScaleView (revision 1): the native pinch source around a scroll view, the twin of
// android/…/gestures/AstryxPinchScaleView.kt. Library component: PinchScaleView (platform/src/controls/NativePinchScale.tsx).
//
// - Layout: the React Native children, as a plain view's. It draws nothing, moves nothing and holds no UIScrollView of its
//   own, so a screen's content-scroll-view lookup (the stack and tab screens' breadth-first search, UIKit's own) still
//   finds the scroll view inside it: large-title collapse, scroll-edge effects and tab-bar minimize keep following it.
// - Two fingers: a touch watcher on this view (it never begins and never prevents anything) sees every touch inside it.
//   When a second finger comes down, every UIScrollView between a touched view and this view has its pan recognizer
//   disabled until every finger lifts (a disabled pan cancels its drag and takes no touch while off), so a pinch never
//   scrolls and the leftover finger of a pinch does not scroll either; one finger scrolls as usual.
// - The pinch: a UIPinchGestureRecognizer on this view. It begins once the fingers' span has changed past UIKit's slop; the
//   reported scale is the recognizer's scale over its scale at that moment (1 at the begin, unclamped) and the focal point
//   is the fingers' midpoint in this view. At its begin React Native's touch is cancelled (its surface touch handler is
//   reset, as the zoom pager and the pan-zoom surface do), so a pressed row lets go. It ends when fewer than two fingers
//   remain (this view ends it then rather than waiting for UIKit), and is cancelled when the system cancels it, the view
//   leaves its window or `pinchEnabled` turns off: exactly one onPinchEnd per begun pinch, with the last scale and focal
//   point and the velocity (the scale's rate of change per second, over the same base).
// - Content scale (`contentScaleEnabled`): while pinching, the scale is also drawn here, on the content of the scroll view
//   the fingers are in: its content container (React Native's containerView, AstryxPinchContentViewOf) gets on its layer a `sublayerTransform` (scale `s` about the container's centre
//   plus a translation) that keeps the content point under the fingers at the begin under the fingers' midpoint. The
//   container's own transform stays identity, so React Native keeps setting its frame as the content size changes, and
//   nothing moves the scroll view, its offset or its content size. After the end the transform holds until
//   `contentResetToken` changes (updateProps, inside the mount transaction that carries the caller's new layout); a new
//   pinch starts from identity. AstryxPinchContentTransform is the formula. While scaled, each layer the container holds
//   (React Native's content view) carries a mask of the scroll view's visible area below the screen's header (below its
//   adjusted top inset: a navigation bar and its large title inset the scroll view by their height) mapped back through
//   the scale, so the grown content stays under a large
//   title and the back button. The masks sit on the content's own layers, not on the container: iOS 26's top edge effect
//   draws the scroll view's content again inside the bar (a portal of the container's sublayers), which a mask on the
//   container itself does not reach (a container mask left the grid drawn under the large title and the back button).
// - Frames: with `framesEnabled`, every move (and the begin, at scale 1) posts onPinchFrame {scale, focalX, focalY} to
//   Animated's native driver only (AstryxPinchEmitFrame: the legacy event-dispatcher post unless the C++ Animated backend
//   is on, the zoom pager's route), so no frame reaches JavaScript. When `contentResetToken` changes after a pinch ended
//   (and no pinch is under way), one more frame, {scale 1, the last focal point}, goes the same route inside that prop
//   update (emitResetFrame), so the driven values are back at scale 1 in the frame that resets the held content scale
//   (with content scale off too).
// a11y-alternative: React Native's accessibilityActions prop — this RCTViewComponentView builds the VoiceOver custom actions
// from it, so the library component's caller passes actions that do what the pinch does (a grid's larger / smaller
// columns; docs/architecture/gesture-accessibility.md).
#import "AstryxPinchScaleView.h"

#import <objc/message.h>
#import <objc/runtime.h>
#import <os/log.h>

#import <React/RCTConversions.h>
#import <React/RCTEventDispatcherProtocol.h>
#import <UIKit/UIGestureRecognizerSubclass.h>
#import <react/featureflags/ReactNativeFeatureFlags.h>
#import <react/renderer/components/AstryxPlatformSpec/ComponentDescriptors.h>
#import <react/renderer/components/AstryxPlatformSpec/EventEmitters.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>
#import <react/renderer/components/AstryxPlatformSpec/RCTComponentViewHelpers.h>

using namespace facebook::react;

#pragma mark - Frame delivery (the one place the legacy route lives)

@interface AstryxPinchFrameEvent : NSObject <RCTEvent>
- (instancetype)initWithTag:(NSNumber *)tag body:(NSDictionary *)body;
@end

@implementation AstryxPinchFrameEvent {
  NSDictionary *_body;
}
@synthesize viewTag = _viewTag;
@synthesize eventName = _eventName;

- (instancetype)initWithTag:(NSNumber *)tag body:(NSDictionary *)body
{
  if (self = [super init]) {
    _viewTag = tag;
    _eventName = @"onPinchFrame";
    _body = body;
  }
  return self;
}

- (BOOL)canCoalesce
{
  return NO;
}

+ (NSString *)moduleDotMethod
{
  return @"RCTEventEmitter.receiveEvent";
}

- (NSArray *)arguments
{
  return @[ _viewTag, RCTNormalizeInputEventName(_eventName), _body ];
}
@end

/**
 * Hands one frame to Animated's native driver: the default backend observes only the legacy RCTEventDispatcher, so the
 * frame is posted through RCTNotifyEventDispatcherObserversOfEvent_DEPRECATED (Fabric ScrollView's native-driver
 * onScroll route; nothing reaches JavaScript); with the C++ Animated backend on, a Fabric direct event instead.
 */
static void AstryxPinchEmitFrame(UIView *view, const std::shared_ptr<const AstryxPinchScaleViewEventEmitter> &emitter, double scale, CGPoint focal)
{
  if (ReactNativeFeatureFlags::cxxNativeAnimatedEnabled() && ReactNativeFeatureFlags::useSharedAnimatedBackend()) {
    if (emitter) emitter->onPinchFrame(AstryxPinchScaleViewEventEmitter::OnPinchFrame{.scale = scale, .focalX = focal.x, .focalY = focal.y});
    return;
  }
  NSDictionary *body = @{@"scale" : @(scale), @"focalX" : @(focal.x), @"focalY" : @(focal.y)};
  AstryxPinchFrameEvent *event = [[AstryxPinchFrameEvent alloc] initWithTag:@(view.tag) body:body];
  [[NSNotificationCenter defaultCenter] postNotificationName:RCTNotifyEventDispatcherObserversOfEvent_DEPRECATED
                                                      object:nil
                                                    userInfo:@{@"event" : event}];
}

#pragma mark - Content transform

/**
 * The content container's sublayer transform for scale `s` (applied about the container's centre `c`): the content point
 * `p0` (under the fingers when the pinch began, container coordinates) drawn at `f` (the fingers' midpoint now):
 * s·(p0 − c) + t = f − c.
 */
CATransform3D AstryxPinchContentTransform(CGPoint p0, CGPoint f, CGPoint c, CGFloat s)
{
  CGFloat tx = (f.x - c.x) - s * (p0.x - c.x);
  CGFloat ty = (f.y - c.y) - s * (p0.y - c.y);
  return CATransform3DMakeAffineTransform(CGAffineTransformMake(s, 0, 0, s, tx, ty));
}

/**
 * A scroll view's content view: React Native's container (the `containerView` of the RCTScrollViewComponentView that owns
 * the scroll view), else its largest subview that is not a scroll indicator or a refresh control. Never simply the first
 * subview: other views live in a scroll view too (the screen's large-title band sits at index 0 under a large title).
 */
static UIView *_Nullable AstryxPinchContentViewOf(UIScrollView *scrollView)
{
  UIView *owner = scrollView.superview;
  SEL container = NSSelectorFromString(@"containerView");
  if (owner != nil && [owner respondsToSelector:container]) {
    id view = ((id (*)(id, SEL))objc_msgSend)(owner, container);
    if ([view isKindOfClass:UIView.class] && ((UIView *)view).superview == scrollView) return view;
  }
  UIView *largest = nil;
  CGFloat area = -1;
  for (UIView *child in scrollView.subviews) {
    if (child.hidden || [child isKindOfClass:UIRefreshControl.class]) continue;
    if ([NSStringFromClass(child.class) containsString:@"Indicator"]) continue;
    CGFloat a = CGRectGetWidth(child.bounds) * CGRectGetHeight(child.bounds);
    if (a > area) {
      area = a;
      largest = child;
    }
  }
  return largest;
}

#pragma mark - Touch watcher

/**
 * Counts the fingers down inside the view (it never begins, never prevents and is never prevented): `onFingers` hears
 * the count after every finger that comes down or lifts, `onAllUp` once the touch sequence is over.
 */
@interface AstryxPinchTouchWatcher : UIGestureRecognizer
@property (nonatomic, copy) void (^onFingers)(NSUInteger count, UIEvent *event);
@property (nonatomic, copy) void (^onAllUp)(void);
@end

@implementation AstryxPinchTouchWatcher {
  NSMutableSet<UITouch *> *_down;
}

- (instancetype)initWithTarget:(id)target action:(SEL)action
{
  if (self = [super initWithTarget:target action:action]) {
    self.cancelsTouchesInView = NO;
    self.delaysTouchesBegan = NO;
    self.delaysTouchesEnded = NO;
    _down = [NSMutableSet set];
  }
  return self;
}

- (void)touchesBegan:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event
{
  [_down unionSet:touches];
  if (self.onFingers) self.onFingers(_down.count, event);
}

- (void)lift:(NSSet<UITouch *> *)touches event:(UIEvent *)event
{
  for (UITouch *touch in touches) [_down removeObject:touch];
  if (self.onFingers) self.onFingers(_down.count, event);
  if (_down.count == 0) self.state = UIGestureRecognizerStateFailed;
}

- (void)touchesEnded:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event
{
  [self lift:touches event:event];
}

- (void)touchesCancelled:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event
{
  [self lift:touches event:event];
}

- (void)reset
{
  [super reset];
  [_down removeAllObjects];
  // UIKit fails and resets a watcher still possible when its touch sequence ends: the one sure end of the sequence.
  if (self.onAllUp) self.onAllUp();
}

- (BOOL)canPreventGestureRecognizer:(UIGestureRecognizer *)preventedGestureRecognizer
{
  return NO;
}

- (BOOL)canBePreventedByGestureRecognizer:(UIGestureRecognizer *)preventingGestureRecognizer
{
  return NO;
}

@end

#pragma mark - The view

@interface AstryxPinchScaleView () <RCTAstryxPinchScaleViewViewProtocol, UIGestureRecognizerDelegate>
@end

@implementation AstryxPinchScaleView {
  UIPinchGestureRecognizer *_pinch;
  AstryxPinchTouchWatcher *_watcher;
  NSHashTable<UIScrollView *> *_suppressed;
  BOOL _pinching;
  BOOL _cancelledReact;
  double _base;     // the recognizer's scale when the pinch began
  double _scale;    // the last reported scale (over _base)
  double _velocity; // the last reported velocity (over _base)
  CGPoint _focal;
  __weak UIScrollView *_touchedScrollView; // the innermost scroll view under the first finger of this touch
  __weak UIView *_scaledContent;           // the content view whose sublayers carry the pinch's scale (held after the end)
  CGPoint _contentAnchor;                  // the content point under the fingers when the pinch began (content coordinates)
  __weak UIScrollView *_scaledScrollView;  // the scroll view that holds _scaledContent
  NSMapTable<CALayer *, CALayer *> *_contentMasks; // ours: each sublayer of _scaledContent's layer → its mask, while scaled
  int32_t _resetToken;
  BOOL _holdsValues; // a pinch ended and its last values stay driven until the reset token changes
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxPinchScaleViewComponentDescriptor>();
}

+ (BOOL)shouldBeRecycled
{
  return NO;
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const AstryxPinchScaleViewProps>();
    _props = defaultProps;
    _pinchEnabled = YES;
    _base = 1;
    _scale = 1;
    _suppressed = [NSHashTable weakObjectsHashTable];
    _pinch = [[UIPinchGestureRecognizer alloc] initWithTarget:self action:@selector(onPinch:)];
    _pinch.delegate = self;
    // React Native's touch is cancelled explicitly at the begin (cancelReactTouches); UIKit's own touch cancellation would
    // also cancel native controls inside the rows for a pinch that never began.
    _pinch.cancelsTouchesInView = NO;
    [self addGestureRecognizer:_pinch];
    __weak __typeof(self) weakSelf = self;
    _watcher = [[AstryxPinchTouchWatcher alloc] initWithTarget:nil action:nil];
    _watcher.delegate = self;
    _watcher.onFingers = ^(NSUInteger count, UIEvent *event) {
      [weakSelf fingersDown:count event:event];
    };
    _watcher.onAllUp = ^{
      [weakSelf allFingersUp];
    };
    [self addGestureRecognizer:_watcher];
  }
  return self;
}

- (UIPinchGestureRecognizer *)pinchRecognizer
{
  return _pinch;
}

- (std::shared_ptr<const AstryxPinchScaleViewEventEmitter>)pinchEmitter
{
  if (!_eventEmitter) return nullptr;
  return std::static_pointer_cast<const AstryxPinchScaleViewEventEmitter>(_eventEmitter);
}

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps
{
  const auto &next = *std::static_pointer_cast<const AstryxPinchScaleViewProps>(props);
  self.pinchEnabled = next.pinchEnabled;
  self.framesEnabled = next.framesEnabled;
  self.contentScaleEnabled = next.contentScaleEnabled;
  self.contentResetToken = next.contentResetToken;
  [super updateProps:props oldProps:oldProps];
}

- (void)setContentScaleEnabled:(BOOL)contentScaleEnabled
{
  if (_contentScaleEnabled == contentScaleEnabled) return;
  _contentScaleEnabled = contentScaleEnabled;
  if (!contentScaleEnabled) [self resetContentScale];
}

- (int32_t)contentResetToken
{
  return _resetToken;
}

- (void)setContentResetToken:(int32_t)token
{
  if (_resetToken == token) return;
  _resetToken = token;
  // A held scale goes back to identity in this mount (with the caller's new layout); a pinch under way keeps scaling.
  if (_pinching) return;
  [self resetContentScale];
  [self emitResetFrame];
}

/**
 * The driven values an ended pinch left behind go back to scale 1: one more frame, {1, the last focal point}, in the same
 * mount as the held content scale's reset, so whatever reads the scale is back to normal in the frame the new layout
 * draws. Once per ended pinch; nothing with nothing held.
 */
- (void)emitResetFrame
{
  if (!_holdsValues) return;
  _holdsValues = NO;
  if (!_framesEnabled) return;
  AstryxPinchEmitFrame(self, [self pinchEmitter], 1, _focal);
  [self observe:@{@"type" : @"frame", @"scale" : @1, @"focalX" : @(_focal.x), @"focalY" : @(_focal.y), @"reset" : @YES}];
}

- (void)resetContentScale
{
  UIView *content = _scaledContent;
  _scaledContent = nil;
  _scaledScrollView = nil;
  if (content == nil) return;
  [CATransaction begin];
  [CATransaction setDisableActions:YES];
  content.layer.sublayerTransform = CATransform3DIdentity;
  for (CALayer *layer in _contentMasks.keyEnumerator.allObjects) {
    if (layer.mask == [_contentMasks objectForKey:layer]) layer.mask = nil;
  }
  [CATransaction commit];
  _contentMasks = nil;
}

/**
 * Each masked sublayer's mask: the visible area below the header (container coordinates, as drawn) mapped back through
 * the container's sublayer transform `m` (a scale and a translation about the container's centre) into the sublayer.
 */
- (void)placeContentMasksIn:(UIView *)content scrollView:(UIScrollView *)scrollView transform:(CATransform3D)m
{
  CGRect visible = [self visibleContentRectOf:scrollView in:content];
  CGRect b = content.bounds;
  CGPoint c = CGPointMake(CGRectGetMidX(b), CGRectGetMidY(b));
  CGAffineTransform drawn = CATransform3DGetAffineTransform(m);
  CGFloat s = drawn.a != 0 ? drawn.a : 1;
  // Undrawn: p = c + (q − c − t) / s for each drawn point q.
  CGRect undrawn = CGRectMake(c.x + (CGRectGetMinX(visible) - c.x - drawn.tx) / s, c.y + (CGRectGetMinY(visible) - c.y - drawn.ty) / s, CGRectGetWidth(visible) / s,
                              CGRectGetHeight(visible) / s);
  for (CALayer *layer in _contentMasks.keyEnumerator.allObjects) {
    CALayer *mask = [_contentMasks objectForKey:layer];
    CGRect frame = layer.frame;
    mask.frame = CGRectOffset(undrawn, CGRectGetMinX(layer.bounds) - CGRectGetMinX(frame), CGRectGetMinY(layer.bounds) - CGRectGetMinY(frame));
  }
}

/** The scroll view's visible area below its adjusted top inset (the screen's header), in the content view's coordinates. */
- (CGRect)visibleContentRectOf:(UIScrollView *)scrollView in:(UIView *)content
{
  CGRect visible = scrollView.bounds;
  CGFloat top = MIN(CGRectGetMinY(visible) + MAX(0, scrollView.adjustedContentInset.top), CGRectGetMaxY(visible));
  visible.size.height = CGRectGetMaxY(visible) - top;
  visible.origin.y = top;
  return [scrollView convertRect:visible toView:content];
}

- (void)applyContentScale
{
  UIView *content = _scaledContent;
  if (content == nil) return;
  CGPoint f = [self convertPoint:_focal toView:content];
  CGRect b = content.bounds;
  CGPoint c = CGPointMake(CGRectGetMidX(b), CGRectGetMidY(b));
  UIScrollView *scrollView = _scaledScrollView;
  [CATransaction begin];
  [CATransaction setDisableActions:YES];
  content.layer.sublayerTransform = AstryxPinchContentTransform(_contentAnchor, f, c, _scale);
  if (_contentMasks.count > 0 && scrollView != nil) [self placeContentMasksIn:content scrollView:scrollView transform:content.layer.sublayerTransform];
  [CATransaction commit];
}

/** The scroll view the pinch scales the content of: the one under the first finger, else the first inside this view. */
- (UIScrollView *)pinchScrollView
{
  UIScrollView *touched = _touchedScrollView;
  if (touched != nil && [touched isDescendantOfView:self]) return touched;
  NSMutableArray<UIView *> *queue = [NSMutableArray arrayWithArray:self.subviews];
  while (queue.count > 0) {
    UIView *view = queue.firstObject;
    [queue removeObjectAtIndex:0];
    if ([view isKindOfClass:UIScrollView.class]) return (UIScrollView *)view;
    [queue addObjectsFromArray:view.subviews];
  }
  return nil;
}

- (void)setPinchEnabled:(BOOL)pinchEnabled
{
  if (_pinchEnabled == pinchEnabled) return;
  _pinchEnabled = pinchEnabled;
  _pinch.enabled = pinchEnabled;
  if (!pinchEnabled) {
    [self endPinchCancelled:YES];
    [self releaseScrollViews];
  }
}

#pragma mark Touch

- (void)fingersDown:(NSUInteger)count event:(UIEvent *)event
{
  if (!_pinchEnabled) return;
  if (count >= 2) {
    [self suppressScrollViewsFor:event];
  } else if (_pinching) {
    // A finger lifted below two: the pinch ends now, with the velocity it had.
    [self endPinchCancelled:NO];
  }
}

- (void)allFingersUp
{
  if (_pinching) [self endPinchCancelled:NO];
  [self releaseScrollViews];
  _cancelledReact = NO;
  _touchedScrollView = nil;
}

/** Holds off the pan of every scroll view between a touched view and this view, until every finger lifts. */
- (void)suppressScrollViewsFor:(UIEvent *)event
{
  for (UITouch *touch in event.allTouches) {
    if (touch.phase == UITouchPhaseEnded || touch.phase == UITouchPhaseCancelled) continue;
    UIView *view = touch.view;
    if (view == nil || ![view isDescendantOfView:self]) continue;
    for (; view != nil && view != self; view = view.superview) {
      if (![view isKindOfClass:UIScrollView.class]) continue;
      UIScrollView *scrollView = (UIScrollView *)view;
      if (_touchedScrollView == nil) _touchedScrollView = scrollView;
      if ([_suppressed containsObject:scrollView] || !scrollView.panGestureRecognizer.enabled) continue;
      [_suppressed addObject:scrollView];
      // Disabling cancels the drag in place (no fling); the pan takes no touch until it is enabled again.
      scrollView.panGestureRecognizer.enabled = NO;
    }
  }
}

- (void)releaseScrollViews
{
  for (UIScrollView *scrollView in _suppressed.allObjects) scrollView.panGestureRecognizer.enabled = YES;
  [_suppressed removeAllObjects];
}

- (void)cancelReactTouches
{
  if (_cancelledReact) return;
  _cancelledReact = YES;
  Class handler = NSClassFromString(@"RCTSurfaceTouchHandler");
  for (UIView *view = self.superview; view != nil; view = view.superview) {
    for (UIGestureRecognizer *recognizer in view.gestureRecognizers) {
      if (handler != nil && [recognizer isKindOfClass:handler]) {
        recognizer.enabled = NO;
        recognizer.enabled = YES;
        return;
      }
    }
  }
}

#pragma mark Pinch

- (void)onPinch:(UIPinchGestureRecognizer *)pinch
{
  CGPoint focal = [pinch locationInView:self];
  switch (pinch.state) {
    case UIGestureRecognizerStateBegan:
      [self pinchBeganWithScale:pinch.scale focal:focal];
      break;
    case UIGestureRecognizerStateChanged:
      // While one finger of two has lifted UIKit may still report: this view has already ended the pinch then.
      if (pinch.numberOfTouches >= 2) [self pinchChangedWithScale:pinch.scale focal:focal velocity:pinch.velocity];
      break;
    case UIGestureRecognizerStateEnded:
      [self pinchEndedCancelled:NO velocity:pinch.velocity];
      break;
    case UIGestureRecognizerStateCancelled:
    case UIGestureRecognizerStateFailed:
      [self pinchEndedCancelled:YES velocity:pinch.velocity];
      break;
    default:
      break;
  }
}

- (void)pinchBeganWithScale:(CGFloat)scale focal:(CGPoint)focal
{
  if (!_pinchEnabled || _pinching) return;
  _pinching = YES;
  _holdsValues = NO;
  _base = scale > 0 ? scale : 1;
  _scale = 1;
  _velocity = 0;
  _focal = focal;
  [self cancelReactTouches];
  if (_contentScaleEnabled) {
    // A held scale from the last pinch goes back first: the anchor is read in the content's own coordinates.
    [self resetContentScale];
    UIScrollView *scrollView = [self pinchScrollView];
    UIView *content = scrollView != nil ? AstryxPinchContentViewOf(scrollView) : nil;
    if (content != nil) {
      _scaledContent = content;
      _scaledScrollView = scrollView;
      _contentAnchor = [self convertPoint:focal toView:content];
      // A mask on each layer the container holds that has none of its own.
      _contentMasks = [NSMapTable weakToStrongObjectsMapTable];
      NSUInteger skipped = 0;
      for (CALayer *layer in content.layer.sublayers) {
        if (layer.mask != nil) {
          skipped += 1;
          continue;
        }
        CALayer *mask = [CALayer layer];
        mask.backgroundColor = UIColor.blackColor.CGColor;
        [_contentMasks setObject:mask forKey:layer];
      }
      [CATransaction begin];
      [CATransaction setDisableActions:YES];
      [self placeContentMasksIn:content scrollView:scrollView transform:CATransform3DIdentity];
      for (CALayer *layer in _contentMasks.keyEnumerator.allObjects) layer.mask = [_contentMasks objectForKey:layer];
      [CATransaction commit];
      static os_log_t log;
      static dispatch_once_t once;
      dispatch_once(&once, ^{
        log = os_log_create("org.astryx.platform", "pinch-scale");
      });
      CGRect visibleInWindow = [content convertRect:[self visibleContentRectOf:scrollView in:content] toView:nil];
      os_log_debug(log, "content scale: scroll %{public}s, content %{public}s, inset top %.1f, %lu content layer(s) masked, %lu with a mask of their own (visible from window y %.1f, h %.1f)",
                   class_getName(scrollView.class), class_getName(content.class), scrollView.adjustedContentInset.top,
                   (unsigned long)_contentMasks.count, (unsigned long)skipped, CGRectGetMinY(visibleInWindow), CGRectGetHeight(visibleInWindow));
    } else if (scrollView != nil) {
      os_log_debug(os_log_create("org.astryx.platform", "pinch-scale"), "content scale: no content view in %{public}s", class_getName(scrollView.class));
    }
  }
  auto emitter = [self pinchEmitter];
  if (emitter) emitter->onPinchBegin(AstryxPinchScaleViewEventEmitter::OnPinchBegin{.focalX = focal.x, .focalY = focal.y});
  [self observe:@{@"type" : @"begin", @"focalX" : @(focal.x), @"focalY" : @(focal.y)}];
  [self emitFrame];
}

- (void)pinchChangedWithScale:(CGFloat)scale focal:(CGPoint)focal velocity:(CGFloat)velocity
{
  if (!_pinching) return;
  _scale = scale / _base;
  _velocity = velocity / _base;
  _focal = focal;
  [self applyContentScale];
  [self emitFrame];
}

- (void)pinchEndedCancelled:(BOOL)cancelled velocity:(CGFloat)velocity
{
  if (!_pinching) return;
  if (!cancelled && isfinite(velocity)) _velocity = velocity / _base;
  [self endPinchCancelled:cancelled];
}

/** The one end of a begun pinch: onPinchEnd once, the recognizer reset so it reports nothing more for this touch. */
- (void)endPinchCancelled:(BOOL)cancelled
{
  if (!_pinching) return;
  _pinching = NO;
  _holdsValues = YES;
  if (!isfinite(_velocity)) _velocity = 0;
  auto emitter = [self pinchEmitter];
  if (emitter) {
    emitter->onPinchEnd(AstryxPinchScaleViewEventEmitter::OnPinchEnd{
        .scale = _scale, .focalX = _focal.x, .focalY = _focal.y, .velocity = _velocity, .cancelled = (bool)cancelled});
  }
  [self observe:@{@"type" : @"end", @"scale" : @(_scale), @"focalX" : @(_focal.x), @"focalY" : @(_focal.y), @"velocity" : @(_velocity), @"cancelled" : @(cancelled)}];
  if (_pinch.state == UIGestureRecognizerStateBegan || _pinch.state == UIGestureRecognizerStateChanged) {
    _pinch.enabled = NO;
    _pinch.enabled = _pinchEnabled;
  }
}

- (void)emitFrame
{
  if (!_framesEnabled) return;
  AstryxPinchEmitFrame(self, [self pinchEmitter], _scale, _focal);
  [self observe:@{@"type" : @"frame", @"scale" : @(_scale), @"focalX" : @(_focal.x), @"focalY" : @(_focal.y)}];
}

- (void)observe:(NSDictionary<NSString *, id> *)event
{
  if (_eventObserverForTesting) _eventObserverForTesting(event);
}

#pragma mark UIGestureRecognizerDelegate

- (BOOL)gestureRecognizer:(UIGestureRecognizer *)recognizer shouldRecognizeSimultaneouslyWithGestureRecognizer:(UIGestureRecognizer *)other
{
  if (recognizer == _watcher || other == _watcher) return YES;
  // The pinch runs beside the pans of the scroll views inside this view (they are held off while two fingers are down).
  UIView *view = other.view;
  return view != nil && [view isDescendantOfView:self] && [view isKindOfClass:UIScrollView.class] && other == ((UIScrollView *)view).panGestureRecognizer;
}

#pragma mark Lifecycle

- (void)didMoveToWindow
{
  [super didMoveToWindow];
  if (self.window == nil) {
    [self endPinchCancelled:YES];
    [self releaseScrollViews];
    [self resetContentScale];
    _cancelledReact = NO;
    _touchedScrollView = nil;
  }
}

- (void)dealloc
{
  for (UIScrollView *scrollView in _suppressed.allObjects) scrollView.panGestureRecognizer.enabled = YES;
}

#pragma mark Testing

- (BOOL)isPinchingForTesting
{
  return _pinching;
}

- (NSArray<UIScrollView *> *)suppressedScrollViewsForTesting
{
  return _suppressed.allObjects;
}

- (UIView *)scaledContentForTesting
{
  return _scaledContent;
}

@end

Class<RCTComponentViewProtocol> AstryxPinchScaleViewCls(void)
{
  return AstryxPinchScaleView.class;
}
