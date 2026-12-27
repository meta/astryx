// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxPanZoomView (revision 3): the native 2D pan and zoom surface with a programmatic camera, the twin of
// android/…/gestures/AstryxPanZoomView.kt. Library component: PanZoomView (platform/src/controls/NativePanZoom.tsx).
//
// - Content: the React Native children are mounted into a content view inside a UIScrollView (viewForZoomingInScrollView
//   is that view), laid out at scale 1 in contentWidth × contentHeight. A content narrower than the viewport at the
//   current scale is centred with contentInset.
// - Camera: the content point at the viewport's centre (x, y; pt at scale 1) and the scale. Its viewport form is
//   contentOffset = camera * scale - viewport / 2 and zoomScale = scale (AstryxPanZoomCamera.h).
// - One finger: UIScrollView's own pan, bounce and deceleration (decelerationRate normal | fast).
// - Two fingers: our UIPinchGestureRecognizer (UIScrollView's private pinch is disabled, so the path takes a synthesized
//   scale in the hosted tests): the content point under the fingers' midpoint stays under it and follows it; past
//   min/max the scale rubber-bands and eases back on release.
// - Double-tap zooms in by doubleTapScale about the tap (the tapped point stays put); a two-finger tap zooms out by it.
// - animateTo: a display-link interpolation on the UI thread (AstryxSpringDriver: the shared frame-rate policy), the centre
//   linearly and the scale geometrically, with UIKit's easeInOut by default. Exactly one onCameraAnimationEnd per id:
//   finished, or not when a touch, a newer animateTo or setCamera interrupts it. Reduce Motion (the system setting or the
//   prop): animateTo and double-tap zoom jump (gesture deceleration stays, as the system's scroll views keep theirs).
// - Events: onCameraChange {settled: true} when the camera comes to rest (a drag without glide, the end of a glide, a
//   pinch, an animation, a set); while it moves only when cameraChangeInterval > 0, at most once per interval. Never
//   per frame by default.
// - Revision 2, frames for Animated's native driver: with cameraFramesEnabled, onCameraFrame {x, y, scale} goes out every
//   time the camera changes (applyCamera: pinch, animation steps, sets, a new viewport or content; scrollViewDidScroll:
//   UIScrollView's own pan, glide and bounce), once per change (an unchanged camera sends nothing, so none at rest), and
//   once with the current camera when frames are turned on or the event emitter arrives. It goes through
//   AstryxPanZoomEmitFrame (the swipe row's legacy event-dispatcher route; nothing reaches JavaScript).
// - React Native's touch is cancelled when a pan or pinch begins (a pressed pin does not fire after a drag).
// - Revision 3, onTap {x, y, viewX, viewY}: a one-finger single tap, from a UITapGestureRecognizer that requires the
//   double-tap recognizer to fail (so it fires once the double-tap window has passed, never for either tap of a double
//   tap) and fails itself when the finger moves into a pan or a second finger lands (a pinch, a two-finger tap), as UIKit
//   apps' map taps do. A tap that stops a glide is not a tap (UIScrollView's rule). x, y = the tapped content point (pt
//   at scale 1, the camera's space), viewX, viewY = the point in the view. It does not cancel React Native's touch (a
//   pressed child still gets its press); the library forwards it only when no child took the touch. Every discrete
//   event (onTap, onCameraChange, onCameraAnimationEnd) wakes the main run loop after it is queued, so React Native's
//   event beat sends it to JavaScript in the next pass (AstryxPanZoomRequestEventBeat), not at the next unrelated wake.
// a11y-alternative: by default the surface is a container: its children stay reachable, and UIScrollView answers VoiceOver's
// three-finger scroll. With `accessible`, the library component makes it one adjustable element whose increment and
// decrement zoom in and out through animateTo (docs/architecture/gesture-accessibility.md).
#import "AstryxPanZoomView.h"

#import <QuartzCore/QuartzCore.h>
#import <React/RCTEventDispatcherProtocol.h>
#import <UIKit/UIGestureRecognizerSubclass.h>
#import <react/featureflags/ReactNativeFeatureFlags.h>
#import <react/renderer/components/AstryxPlatformSpec/ComponentDescriptors.h>
#import <react/renderer/components/AstryxPlatformSpec/EventEmitters.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>
#import <react/renderer/components/AstryxPlatformSpec/RCTComponentViewHelpers.h>

#import "AstryxPanZoomCamera.h"
#import "AstryxSpringDriver.h"

using namespace facebook::react;
namespace pz = astryx::panzoom;

/**
 * Hands the event just emitted to JavaScript now. React Native's Fabric event beat (RCTSurfacePresenter's AppleEventBeat on
 * a MainRunLoopObserver: kCFRunLoopBeforeWaiting only, order 0) flushes the event queue only when the main run loop is
 * about to sleep, and an emitter call only sets its "requested" flag (EventBeat::request): nothing wakes the run loop. An
 * event sent after that observer ran in the pass stays queued while the run loop sleeps, until an unrelated wake. onTap
 * is such an event: UIKit delivers the single tap's action once the double-tap recognizer fails, from its gesture update
 * inside the BeforeWaiting observer callout (__CFRunLoopDoObservers), after the event beat's order-0 observer has already
 * run; the hosted test traced it (iOS 26.2: emitted inside the callout, then no beat, the run loop asleep for 1.15 s).
 * A map tap's deselect painted 2.8 s late on the iOS 26 simulator.
 * One wake gives the run loop another pass, whose BeforeWaiting
 * runs the beat; React Native wakes the main run loop the same way for its revision merge
 * (RCTSurfacePresenter -schedulerShouldMergeReactRevision:). Discrete events only (taps, settled cameras, completions):
 * a wake on a pass that is already awake costs nothing, and per-frame events never need it (a display link keeps the run
 * loop turning).
 */
static void AstryxPanZoomRequestEventBeat(void)
{
  CFRunLoopWakeUp(CFRunLoopGetMain());
}

#pragma mark - Frame delivery (the one place the legacy route lives)

@interface AstryxPanZoomFrameEvent : NSObject <RCTEvent>
- (instancetype)initWithTag:(NSNumber *)tag x:(double)x y:(double)y scale:(double)scale;
@end

@implementation AstryxPanZoomFrameEvent {
  NSDictionary *_body;
}
@synthesize viewTag = _viewTag;
@synthesize eventName = _eventName;

- (instancetype)initWithTag:(NSNumber *)tag x:(double)x y:(double)y scale:(double)scale
{
  if (self = [super init]) {
    _viewTag = tag;
    _eventName = @"onCameraFrame";
    _body = @{@"x" : @(x), @"y" : @(y), @"scale" : @(scale)};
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
 * Hands one camera frame to Animated's native driver: React Native 0.88's default Animated backend observes only the
 * legacy RCTEventDispatcher, so the frame is posted through RCTNotifyEventDispatcherObserversOfEvent_DEPRECATED (the
 * route Fabric's ScrollView uses for a native-driver onScroll; nothing reaches JavaScript). With the C++ Animated backend
 * on, a Fabric direct event instead.
 */
static void AstryxPanZoomEmitFrame(UIView *view, const std::shared_ptr<const AstryxPanZoomViewEventEmitter> &emitter, double x, double y, double scale)
{
  if (ReactNativeFeatureFlags::cxxNativeAnimatedEnabled() && ReactNativeFeatureFlags::useSharedAnimatedBackend()) {
    if (emitter) emitter->onCameraFrame(AstryxPanZoomViewEventEmitter::OnCameraFrame{.x = x, .y = y, .scale = scale});
    return;
  }
  AstryxPanZoomFrameEvent *event = [[AstryxPanZoomFrameEvent alloc] initWithTag:@(view.tag) x:x y:y scale:scale];
  [[NSNotificationCenter defaultCenter] postNotificationName:RCTNotifyEventDispatcherObserversOfEvent_DEPRECATED
                                                      object:nil
                                                    userInfo:@{@"event" : event}];
}

/** Watches touch-downs on the surface without taking part (a touch stops a camera animation, as on Apple Maps). */
@interface AstryxPanZoomTouchWatcher : UIGestureRecognizer
@property (nonatomic, copy) void (^onDown)(void);
@property (nonatomic, copy) void (^onUp)(void); // the last finger of the sequence lifted (or the touches were cancelled)
@end

@implementation AstryxPanZoomTouchWatcher {
  NSUInteger _down; // fingers of the current sequence still on the glass
}

- (instancetype)initWithTarget:(id)target action:(SEL)action
{
  if (self = [super initWithTarget:target action:action]) {
    self.cancelsTouchesInView = NO;
    self.delaysTouchesBegan = NO;
    self.delaysTouchesEnded = NO;
  }
  return self;
}

// It never recognizes and prevents nothing: it stays possible until the last finger lifts (so it hears the lift), then fails.
- (void)touchesBegan:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event
{
  BOOL first = _down == 0;
  _down += touches.count;
  if (first && self.onDown) self.onDown();
}

- (void)touchesEnded:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event
{
  [self lifted:touches.count];
}

- (void)touchesCancelled:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event
{
  [self lifted:touches.count];
}

- (void)lifted:(NSUInteger)count
{
  _down = count >= _down ? 0 : _down - count;
  if (_down > 0) return; // fingers remain
  if (self.onUp) self.onUp();
  self.state = UIGestureRecognizerStateFailed;
}

- (void)reset
{
  [super reset];
  _down = 0;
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

namespace {
struct CameraAnimation {
  bool active = false;
  NSInteger animationId = 0; // 0: internal (a double-tap or a pinch settling back): no end event
  pz::Camera from{0, 0, 1};
  pz::Camera to{0, 0, 1};
  CFTimeInterval start = -1;
  double duration = 0; // s
  pz::Easing easing = pz::Easing::EaseInOut;
  bool gesture = false; // reported as reason 'gesture' (double-tap, pinch settle) rather than 'animation'
};
} // namespace

@interface AstryxPanZoomView () <RCTAstryxPanZoomViewViewProtocol, UIScrollViewDelegate, UIGestureRecognizerDelegate>
@end

@implementation AstryxPanZoomView {
  UIScrollView *_scroll;
  UIView *_content;
  UIPinchGestureRecognizer *_pinch;
  UITapGestureRecognizer *_doubleTap;
  UITapGestureRecognizer *_twoFingerTap;
  UITapGestureRecognizer *_singleTap; // revision 3: onTap
  AstryxPanZoomTouchWatcher *_watcher;
  AstryxSpringDriver *_driver;
  // Props.
  double _contentWidth, _contentHeight, _minScale, _maxScale, _doubleTapScale, _changeInterval;
  double _initialX, _initialY, _initialScale;
  BOOL _reduceMotionProp, _enabled;
  // State.
  BOOL _placed;          // the initial camera has been applied (needs a viewport and a content size)
  CGSize _placedViewport;
  BOOL _applying;        // a programmatic camera change is being written (scroll callbacks are ours)
  NSString *_reason;     // what moves the camera now: gesture | animation | set
  CFTimeInterval _lastChangeEmit;
  CameraAnimation _anim;
  double _pinchS0;
  CGPoint _pinchAnchor;  // the content point under the fingers when the pinch began (pt at scale 1)
  BOOL _cancelledReact;
  BOOL _touchStoppedGlide; // the current touch sequence began while UIScrollView glided (the touch stops the glide)
  BOOL _draggedSinceDown;  // UIScrollView's pan began in the current touch sequence (its end reports the settle)
  BOOL _tapStoppedGlide;   // revision 3: the last touch sequence began on a glide (its tap only stopped it: no onTap)
  // Revision 2: per-frame camera.
  BOOL _framesEnabled;
  BOOL _hasLastFrame;
  pz::Camera _lastFrame;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxPanZoomViewComponentDescriptor>();
}

+ (BOOL)shouldBeRecycled
{
  return NO;
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const AstryxPanZoomViewProps>();
    _props = defaultProps;
    _minScale = 1;
    _maxScale = 4;
    _doubleTapScale = 2;
    _initialX = -1;
    _initialY = -1;
    _initialScale = 1;
    _enabled = YES;
    _reason = @"gesture";
    _lastChangeEmit = 0;
    _scroll = [[UIScrollView alloc] initWithFrame:self.bounds];
    _scroll.delegate = self;
    _scroll.contentInsetAdjustmentBehavior = UIScrollViewContentInsetAdjustmentNever;
    _scroll.showsHorizontalScrollIndicator = NO;
    _scroll.showsVerticalScrollIndicator = NO;
    _scroll.alwaysBounceHorizontal = YES;
    _scroll.alwaysBounceVertical = YES;
    _scroll.decelerationRate = UIScrollViewDecelerationRateNormal;
    // The logical limits are ours (the pinch rubber-bands past them); UIScrollView's are just wide enough to allow it.
    _scroll.minimumZoomScale = 0.01;
    _scroll.maximumZoomScale = 100;
    _scroll.panGestureRecognizer.maximumNumberOfTouches = 1; // two fingers are the pinch's (it pans by its midpoint)
    _content = [[UIView alloc] initWithFrame:CGRectZero];
    [_scroll addSubview:_content];
    [self addSubview:_scroll];
    // UIScrollView's own pinch exists once zooming is possible; ours replaces it (focal rule + testable path).
    _scroll.pinchGestureRecognizer.enabled = NO;
    _pinch = [[UIPinchGestureRecognizer alloc] initWithTarget:self action:@selector(onPinch:)];
    _pinch.delegate = self;
    [_scroll addGestureRecognizer:_pinch];
    _doubleTap = [[UITapGestureRecognizer alloc] initWithTarget:self action:@selector(onDoubleTap:)];
    _doubleTap.numberOfTapsRequired = 2;
    _doubleTap.delaysTouchesEnded = NO;
    _doubleTap.delegate = self;
    [_scroll addGestureRecognizer:_doubleTap];
    _twoFingerTap = [[UITapGestureRecognizer alloc] initWithTarget:self action:@selector(onTwoFingerTap:)];
    _twoFingerTap.numberOfTouchesRequired = 2;
    _twoFingerTap.delaysTouchesEnded = NO;
    _twoFingerTap.delegate = self;
    [_scroll addGestureRecognizer:_twoFingerTap];
    // Revision 3: the single tap waits for the double tap to fail (UIKit's own ordering), and never cancels or delays
    // React Native's touches (a pressed child keeps its press).
    _singleTap = [[UITapGestureRecognizer alloc] initWithTarget:self action:@selector(onSingleTap:)];
    _singleTap.numberOfTapsRequired = 1;
    _singleTap.numberOfTouchesRequired = 1;
    _singleTap.cancelsTouchesInView = NO;
    _singleTap.delaysTouchesEnded = NO;
    _singleTap.delegate = self;
    [_singleTap requireGestureRecognizerToFail:_doubleTap];
    [_scroll addGestureRecognizer:_singleTap];
    __weak __typeof(self) weakSelf = self;
    _watcher = [[AstryxPanZoomTouchWatcher alloc] initWithTarget:nil action:nil];
    _watcher.delegate = self;
    _watcher.onDown = ^{
      [weakSelf touchDown];
    };
    _watcher.onUp = ^{
      [weakSelf touchUp];
    };
    [_scroll addGestureRecognizer:_watcher];
  }
  return self;
}

- (UIScrollView *)scrollView
{
  return _scroll;
}

#pragma mark Props and layout

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps
{
  const auto &next = *std::static_pointer_cast<const AstryxPanZoomViewProps>(props);
  _minScale = next.minScale > 0 ? next.minScale : 1;
  _maxScale = MAX(_minScale, next.maxScale);
  _doubleTapScale = next.doubleTapScale;
  _changeInterval = MAX(0, next.cameraChangeInterval) / 1000.0;
  _initialX = next.initialX;
  _initialY = next.initialY;
  _initialScale = next.initialScale;
  _reduceMotionProp = next.reduceMotion;
  _enabled = next.panZoomEnabled;
  [self setCameraFramesEnabled:next.cameraFramesEnabled];
  _scroll.decelerationRate = next.decelerationRate == AstryxPanZoomViewDecelerationRate::Fast ? UIScrollViewDecelerationRateFast : UIScrollViewDecelerationRateNormal;
  _scroll.scrollEnabled = _enabled;
  for (UIGestureRecognizer *recognizer in @[ _pinch, _doubleTap, _twoFingerTap, _singleTap ]) recognizer.enabled = _enabled;
  [self setContentWidth:next.contentWidth height:next.contentHeight];
  [super updateProps:props oldProps:oldProps];
}

- (BOOL)cameraFramesEnabled
{
  return _framesEnabled;
}

- (void)setCameraFramesEnabled:(BOOL)enabled
{
  if (enabled == _framesEnabled) return;
  _framesEnabled = enabled;
  _hasLastFrame = NO;
  // Turned on: the current camera once, so the values start where the camera is.
  if (enabled) [self emitFrameIfChanged];
}

- (void)updateEventEmitter:(const EventEmitter::Shared &)eventEmitter
{
  [super updateEventEmitter:eventEmitter];
  _hasLastFrame = NO;
  [self emitFrameIfChanged];
}

- (void)setContentWidth:(double)width height:(double)height
{
  if (width == _contentWidth && height == _contentHeight) return;
  BOOL hadContent = _contentWidth > 0 && _contentHeight > 0;
  pz::Camera camera = [self camera];
  _contentWidth = MAX(0, width);
  _contentHeight = MAX(0, height);
  _applying = YES;
  // The content view's frame is set at scale 1 (UIScrollView scales it by its transform).
  CGFloat zoom = _scroll.zoomScale;
  _scroll.zoomScale = 1;
  _content.frame = CGRectMake(0, 0, _contentWidth, _contentHeight);
  _scroll.contentSize = CGSizeMake(_contentWidth, _contentHeight);
  _scroll.zoomScale = zoom;
  _applying = NO;
  if (hadContent && _placed) [self applyCamera:[self clamped:camera]];
  else [self placeIfReady];
}

- (void)layoutSubviews
{
  [super layoutSubviews];
  if (!CGRectEqualToRect(_scroll.frame, self.bounds)) {
    pz::Camera camera = [self camera];
    _scroll.frame = self.bounds;
    if (_placed) {
      // A new viewport keeps the centre (clamped).
      [self applyCamera:[self clamped:camera]];
      _placedViewport = self.bounds.size;
    }
  }
  [self placeIfReady];
}

- (void)placeIfReady
{
  if (_placed || _contentWidth <= 0 || _contentHeight <= 0 || self.bounds.size.width <= 0 || self.bounds.size.height <= 0) return;
  _placed = YES;
  _placedViewport = self.bounds.size;
  pz::Camera initial{_initialX >= 0 ? _initialX : _contentWidth / 2, _initialY >= 0 ? _initialY : _contentHeight / 2, _initialScale > 0 ? _initialScale : 1};
  [self applyCamera:[self clamped:initial]];
}

- (void)mountChildComponentView:(UIView<RCTComponentViewProtocol> *)childComponentView index:(NSInteger)index
{
  [_content insertSubview:childComponentView atIndex:index];
}

- (void)unmountChildComponentView:(UIView<RCTComponentViewProtocol> *)childComponentView index:(NSInteger)index
{
  [childComponentView removeFromSuperview];
}

- (BOOL)reduceMotion
{
  return _reduceMotionProp || UIAccessibilityIsReduceMotionEnabled();
}

#pragma mark Camera

- (double)viewW
{
  return _scroll.bounds.size.width;
}

- (double)viewH
{
  return _scroll.bounds.size.height;
}

- (pz::Camera)camera
{
  double s = _scroll.zoomScale > 0 ? _scroll.zoomScale : 1;
  CGPoint o = _scroll.contentOffset;
  return {(o.x + [self viewW] / 2) / s, (o.y + [self viewH] / 2) / s, s};
}

- (CGPoint)cameraCenter
{
  pz::Camera c = [self camera];
  return CGPointMake(c.x, c.y);
}

- (CGFloat)cameraScale
{
  return [self camera].scale;
}

- (pz::Camera)clamped:(pz::Camera)c
{
  return pz::clampCamera(c, _contentWidth, _contentHeight, [self viewW], [self viewH], _minScale, _maxScale);
}

- (void)updateInsetsForScale:(double)s
{
  double insetX = MAX(0, ([self viewW] - _contentWidth * s) / 2);
  double insetY = MAX(0, ([self viewH] - _contentHeight * s) / 2);
  UIEdgeInsets insets = UIEdgeInsetsMake(insetY, insetX, insetY, insetX);
  if (!UIEdgeInsetsEqualToEdgeInsets(_scroll.contentInset, insets)) _scroll.contentInset = insets;
}

/** Writes a camera into the scroll view (no clamping: callers clamp, the pinch's rubber band does not). */
- (void)applyCamera:(pz::Camera)c
{
  BOOL was = _applying;
  _applying = YES;
  double s = MAX(0.01, c.scale);
  if (std::fabs(_scroll.zoomScale - s) > 1e-9) _scroll.zoomScale = s;
  [self updateInsetsForScale:s];
  _scroll.contentOffset = CGPointMake(c.x * s - [self viewW] / 2, c.y * s - [self viewH] / 2);
  _applying = was;
  [self emitFrameIfChanged];
}

#pragma mark Commands

- (void)animateTo:(NSInteger)animationId x:(double)x y:(double)y scale:(double)scale durationMs:(double)durationMs easing:(NSString *)easing
{
  [self interruptAnimation];
  pz::Camera target = [self clamped:{x, y, scale}];
  if ([self reduceMotion] || durationMs <= 0 || !_placed) {
    if (!_placed) {
      // Before the first layout: becomes the initial camera.
      _initialX = x;
      _initialY = y;
      _initialScale = scale;
      [self placeIfReady];
    } else {
      [self applyCamera:target];
    }
    _reason = @"animation";
    [self emitCameraSettled:YES];
    [self emitEnd:animationId finished:YES];
    return;
  }
  [self startAnimationTo:target id:animationId duration:durationMs / 1000.0 easing:pz::easingNamed(easing.UTF8String ?: "") gesture:NO];
}

- (void)setCamera:(double)x y:(double)y scale:(double)scale
{
  [self interruptAnimation];
  if (!_placed) {
    _initialX = x;
    _initialY = y;
    _initialScale = scale;
    [self placeIfReady];
  } else {
    [_scroll setContentOffset:_scroll.contentOffset animated:NO]; // stops a glide where it is
    [self applyCamera:[self clamped:{x, y, scale}]];
  }
  _reason = @"set";
  [self emitCameraSettled:YES];
}

- (void)handleCommand:(const NSString *)commandName args:(const NSArray *)args
{
  RCTAstryxPanZoomViewHandleCommand(self, commandName, args);
}

#pragma mark Animation

- (void)startAnimationTo:(pz::Camera)target id:(NSInteger)animationId duration:(double)duration easing:(pz::Easing)easing gesture:(BOOL)gesture
{
  _anim.active = true;
  _anim.animationId = animationId;
  _anim.from = [self camera];
  _anim.to = target;
  _anim.start = CACurrentMediaTime();
  _anim.duration = duration;
  _anim.easing = easing;
  _anim.gesture = gesture;
  _reason = gesture ? @"gesture" : @"animation";
  if (_driver == nil) {
    _driver = [[AstryxSpringDriver alloc] initWithOwner:self frameHandler:^(id owner, CFTimeInterval dt) {
      [(AstryxPanZoomView *)owner stepCameraAnimationAtTime:CACurrentMediaTime()];
    }];
  }
  [_driver start];
}

- (void)stepCameraAnimationAtTime:(CFTimeInterval)now
{
  if (!_anim.active) {
    [_driver stop];
    return;
  }
  double t = _anim.duration > 0 ? (now - _anim.start) / _anim.duration : 1;
  double p = pz::ease(_anim.easing, t);
  [self applyCamera:pz::interpolate(_anim.from, _anim.to, p)];
  if (t >= 1) {
    _anim.active = false;
    [_driver stop];
    [self applyCamera:_anim.to];
    [self emitCameraSettled:YES];
    if (_anim.animationId != 0) [self emitEnd:_anim.animationId finished:YES];
    return;
  }
  [self maybeEmitInFlight:now];
}

/** Ends a running animation where it is (a touch, a newer animateTo, setCamera): its id ends unfinished. */
- (void)interruptAnimation
{
  if (!_anim.active) return;
  _anim.active = false;
  [_driver stop];
  if (_anim.animationId != 0) [self emitEnd:_anim.animationId finished:NO];
}

- (CFTimeInterval)cameraAnimationStartTimeForTesting
{
  return _anim.active ? _anim.start : -1;
}

- (void)pauseDisplayLinkForTesting
{
  [_driver stop];
}

- (void)configureForTestingContentSize:(CGSize)contentSize minScale:(CGFloat)minScale maxScale:(CGFloat)maxScale reduceMotion:(BOOL)reduceMotion
{
  _minScale = minScale;
  _maxScale = MAX(minScale, maxScale);
  _reduceMotionProp = reduceMotion;
  [self setContentWidth:contentSize.width height:contentSize.height];
  [self setNeedsLayout];
  [self layoutIfNeeded];
}

#pragma mark Gestures

- (void)touchDown
{
  _cancelledReact = NO;
  // A finger on a glide stops it where it is; UIScrollView then calls neither scrollViewDidEndDecelerating nor (with no
  // drag) scrollViewDidEndDragging, so the lift reports the settled camera (touchUp).
  _touchStoppedGlide = _scroll.isDecelerating;
  _tapStoppedGlide = _touchStoppedGlide;
  _draggedSinceDown = NO;
  [self interruptAnimation];
}

- (void)touchUp
{
  BOOL stopped = _touchStoppedGlide;
  _touchStoppedGlide = NO;
  if (!stopped || _draggedSinceDown || _scroll.isDecelerating || _anim.active || [self pinchIsActive]) return;
  _reason = @"gesture";
  [self emitCameraSettled:YES];
}

/** The two-finger pinch owns the camera (Began / Changed); it reports its own settle when it ends. */
- (BOOL)pinchIsActive
{
  return _pinch.state == UIGestureRecognizerStateBegan || _pinch.state == UIGestureRecognizerStateChanged;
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

- (BOOL)gestureRecognizer:(UIGestureRecognizer *)recognizer shouldRecognizeSimultaneouslyWithGestureRecognizer:(UIGestureRecognizer *)other
{
  if (recognizer == _watcher || other == _watcher) return YES;
  // The pinch starts while the one-finger pan is tracking (it then cancels the pan itself).
  if ((recognizer == _pinch && other == _scroll.panGestureRecognizer) || (other == _pinch && recognizer == _scroll.panGestureRecognizer)) return YES;
  return NO;
}

- (void)onPinch:(UIPinchGestureRecognizer *)pinch
{
  CGPoint focal = [pinch locationInView:self];
  switch (pinch.state) {
  case UIGestureRecognizerStateBegan:
    [self pinchBeganAt:focal];
    [self pinchChangedWithScale:pinch.scale focal:focal];
    break;
  case UIGestureRecognizerStateChanged:
    [self pinchChangedWithScale:pinch.scale focal:focal];
    break;
  case UIGestureRecognizerStateEnded:
  case UIGestureRecognizerStateCancelled:
  case UIGestureRecognizerStateFailed:
    [self pinchEndedAt:focal];
    break;
  default:
    break;
  }
}

- (void)pinchBeganAt:(CGPoint)focal
{
  [self interruptAnimation];
  [self cancelReactTouches];
  // The one-finger pan lets go (its offset would fight the pinch's); a glide stops where it is.
  _scroll.panGestureRecognizer.enabled = NO;
  _scroll.panGestureRecognizer.enabled = YES;
  [_scroll setContentOffset:_scroll.contentOffset animated:NO];
  _reason = @"gesture";
  pz::Camera c = [self camera];
  _pinchS0 = c.scale;
  CGPoint o = _scroll.contentOffset;
  _pinchAnchor = CGPointMake((o.x + focal.x) / c.scale, (o.y + focal.y) / c.scale);
}

- (void)pinchChangedWithScale:(CGFloat)scale focal:(CGPoint)focal
{
  double s = pz::rubberScale(_pinchS0 * scale, _minScale, _maxScale);
  // The anchor point stays under the fingers' midpoint: offset = anchor * s - focal; the centre then stays on the content.
  double ox = _pinchAnchor.x * s - focal.x, oy = _pinchAnchor.y * s - focal.y;
  pz::Camera c{(ox + [self viewW] / 2) / s, (oy + [self viewH] / 2) / s, s};
  c.x = pz::clampAxis(c.x, _contentWidth, [self viewW], s);
  c.y = pz::clampAxis(c.y, _contentHeight, [self viewH], s);
  [self applyCamera:c];
  [self maybeEmitInFlight:CACurrentMediaTime()];
}

- (void)pinchEndedAt:(CGPoint)focal
{
  pz::Camera c = [self camera];
  double s = std::clamp(c.scale, _minScale, _maxScale);
  pz::Camera target = [self clamped:pz::zoomAbout(c, [self viewW], [self viewH], focal.x, focal.y, s)];
  if (std::fabs(target.scale - c.scale) < 1e-6 && std::fabs(target.x - c.x) < 1e-3 && std::fabs(target.y - c.y) < 1e-3) {
    [self emitCameraSettled:YES];
    return;
  }
  if ([self reduceMotion]) {
    [self applyCamera:target];
    [self emitCameraSettled:YES];
    return;
  }
  [self startAnimationTo:target id:0 duration:0.25 easing:pz::Easing::EaseOut gesture:YES];
}

- (void)zoomBy:(double)factor about:(CGPoint)focal
{
  if (factor == 1 || factor <= 0) return;
  [self interruptAnimation];
  pz::Camera c = [self camera];
  double s = std::clamp(c.scale * factor, _minScale, _maxScale);
  if (std::fabs(s - c.scale) < 1e-6) return;
  pz::Camera target = [self clamped:pz::zoomAbout(c, [self viewW], [self viewH], focal.x, focal.y, s)];
  _reason = @"gesture";
  if ([self reduceMotion]) {
    [self applyCamera:target];
    [self emitCameraSettled:YES];
    return;
  }
  [self startAnimationTo:target id:0 duration:0.3 easing:pz::Easing::EaseInOut gesture:YES];
}

- (void)onDoubleTap:(UITapGestureRecognizer *)tap
{
  if (tap.state == UIGestureRecognizerStateRecognized) [self zoomBy:_doubleTapScale about:[tap locationInView:self]];
}

- (void)onTwoFingerTap:(UITapGestureRecognizer *)tap
{
  if (tap.state == UIGestureRecognizerStateRecognized && _doubleTapScale > 0) [self zoomBy:1 / _doubleTapScale about:[tap locationInView:self]];
}

/** Revision 3: a single tap that was not a double tap, a pan, a pinch or a glide stop (UIKit decided all but the last). */
- (void)onSingleTap:(UITapGestureRecognizer *)tap
{
  if (tap.state != UIGestureRecognizerStateRecognized || _tapStoppedGlide) return;
  [self emitTapAtViewPoint:[tap locationInView:self] contentPoint:[tap locationInView:_content]];
}

#pragma mark UIScrollViewDelegate

- (UIView *)viewForZoomingInScrollView:(UIScrollView *)scrollView
{
  return _content;
}

- (void)scrollViewWillBeginDragging:(UIScrollView *)scrollView
{
  [self interruptAnimation];
  [self cancelReactTouches];
  _draggedSinceDown = YES;
  _reason = @"gesture";
}

- (void)scrollViewDidScroll:(UIScrollView *)scrollView
{
  if (_applying) return;
  // UIScrollView's own pan, glide and bounce (our own writes report from applyCamera, once the write is whole).
  [self emitFrameIfChanged];
  [self maybeEmitInFlight:CACurrentMediaTime()];
}

// A pan's end with no glide or bounce settles here; a glide's or a bounce's end in scrollViewDidEndDecelerating. The pinch
// guard reads the pinch's state, not its touch count: a one-finger pan's touch is also tracked by the (possible, never
// beginning) pinch recognizer, so `numberOfTouches` is 1 at every one-finger pan end and a count guard drops the settle.
- (void)scrollViewDidEndDragging:(UIScrollView *)scrollView willDecelerate:(BOOL)decelerate
{
  if (decelerate || [self pinchIsActive] || _anim.active) return;
  _reason = @"gesture";
  [self emitCameraSettled:YES];
}

- (void)scrollViewDidEndDecelerating:(UIScrollView *)scrollView
{
  if (_anim.active || _applying) return;
  _reason = @"gesture";
  [self emitCameraSettled:YES];
}

#pragma mark Events

- (std::shared_ptr<const AstryxPanZoomViewEventEmitter>)panZoomEmitter
{
  if (!_eventEmitter) return nullptr;
  return std::static_pointer_cast<const AstryxPanZoomViewEventEmitter>(_eventEmitter);
}

/** Revision 2: the camera to Animated's native driver when it changed since the last frame (never at rest). */
- (void)emitFrameIfChanged
{
  if (!_framesEnabled || !_placed) return;
  pz::Camera c = [self camera];
  if (_hasLastFrame && c.x == _lastFrame.x && c.y == _lastFrame.y && c.scale == _lastFrame.scale) return;
  _hasLastFrame = YES;
  _lastFrame = c;
  if (self.eventObserverForTesting) self.eventObserverForTesting(@{@"type": @"frame", @"x": @(c.x), @"y": @(c.y), @"scale": @(c.scale)});
  AstryxPanZoomEmitFrame(self, [self panZoomEmitter], c.x, c.y, c.scale);
}

- (void)maybeEmitInFlight:(CFTimeInterval)now
{
  if (_changeInterval <= 0 || now - _lastChangeEmit < _changeInterval) return;
  [self emitCameraSettled:NO];
}

- (void)emitCameraSettled:(BOOL)settled
{
  _lastChangeEmit = CACurrentMediaTime();
  pz::Camera c = [self camera];
  if (self.eventObserverForTesting) self.eventObserverForTesting(@{@"type": @"camera", @"x": @(c.x), @"y": @(c.y), @"scale": @(c.scale), @"settled": @(settled), @"reason": _reason ?: @"gesture"});
  AstryxPanZoomRequestEventBeat();
  auto emitter = [self panZoomEmitter];
  if (!emitter) return;
  AstryxPanZoomViewEventEmitter::OnCameraChange event{};
  event.x = c.x;
  event.y = c.y;
  event.scale = c.scale;
  event.settled = settled;
  event.reason = std::string((_reason ?: @"gesture").UTF8String);
  emitter->onCameraChange(event);
}

/** Revision 3: onTap {x, y (content pt at scale 1), viewX, viewY (pt in the view)}. */
- (void)emitTapAtViewPoint:(CGPoint)viewPoint contentPoint:(CGPoint)contentPoint
{
  if (self.eventObserverForTesting) self.eventObserverForTesting(@{@"type": @"tap", @"x": @(contentPoint.x), @"y": @(contentPoint.y), @"viewX": @(viewPoint.x), @"viewY": @(viewPoint.y)});
  AstryxPanZoomRequestEventBeat();
  auto emitter = [self panZoomEmitter];
  if (!emitter) return;
  AstryxPanZoomViewEventEmitter::OnTap event{};
  event.x = contentPoint.x;
  event.y = contentPoint.y;
  event.viewX = viewPoint.x;
  event.viewY = viewPoint.y;
  emitter->onTap(event);
}

- (void)emitEnd:(NSInteger)animationId finished:(BOOL)finished
{
  if (self.eventObserverForTesting) self.eventObserverForTesting(@{@"type": @"end", @"id": @(animationId), @"finished": @(finished)});
  AstryxPanZoomRequestEventBeat();
  auto emitter = [self panZoomEmitter];
  if (!emitter) return;
  AstryxPanZoomViewEventEmitter::OnCameraAnimationEnd event{};
  event.id = (int)animationId;
  event.finished = finished;
  emitter->onCameraAnimationEnd(event);
}

#pragma mark Lifetime

- (void)didMoveToWindow
{
  [super didMoveToWindow];
  if (self.window == nil && _anim.active) {
    // Off-window, an animation ends at its target now (never resumed from stale state).
    _anim.active = false;
    [_driver stop];
    [self applyCamera:_anim.to];
    [self emitCameraSettled:YES];
    if (_anim.animationId != 0) [self emitEnd:_anim.animationId finished:YES];
  }
}

- (void)dealloc
{
  [_driver stop];
}

@end

Class<RCTComponentViewProtocol> AstryxPanZoomViewCls(void)
{
  return AstryxPanZoomView.class;
}
