// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxKeyboardDockSurfaceView: the keyboard dock's UIKit half, free of any engine (the Fabric component
// AstryxKeyboardDockView.mm fills it). A container whose engine children ride the software keyboard natively.
//
// React keeps the layout. The JavaScript side (the library's KeyboardAccessoryView, or ChatLayout before it) pads the
// dock's bottom by the keyboard's overlap at the start and the end of a keyboard change and rides that change on the
// keyboard's curve with a layout animation, as it always has. This view adds the one part JavaScript cannot do: during
// an interactive dismissal (a scroll view's `keyboardDismissMode="interactive"`, the finger dragging the keyboard
// down) the children follow the keyboard's top frame by frame, with no JavaScript in the loop.
//
// How: the children mount into a carrier (a plain subview at the dock's bounds). A zero-height tracker is pinned to
// the view's `keyboardLayoutGuide` top anchor (iOS 15+), so UIKit lays this view out whenever the keyboard's top
// moves — once, inside its own animation block, for a show, hide or height change; every frame for an interactive
// drag. `layoutSubviews` reads the tracker's top in window points and moves the carrier down by how far the keyboard
// now sits below the top it settled at (AstryxKeyboardDockOffset): the composer's bottom stays on the keyboard's top.
// Settled tops come from UIKit's keyboard notifications (`UIKeyboardWillChangeFrameNotification` end frame, docked
// only: AstryxKeyboardDockIsDocked). A show, hide or height change rides the keyboard ON THE RENDER SERVER, as UIKit's
// own inputAccessoryView does: the will-change-frame notification is posted inside the keyboard's animation
// transaction, so the carrier is animated to the children's keyboard place (AstryxKeyboardDockRideTarget: `gap` above
// the settled keyboard's top while it covers the band they rest in, at their rest otherwise) with the notification's
// duration and curve (`curve << 16`, BeginFromCurrentState), in that same transaction — one animation, committed with
// the keyboard's, interpolated by the render server at the display's rate with no main-thread work per frame. (Before:
// a main-thread display link copied the keyboard layout guide's PRESENTED top into the carrier every frame — always a
// frame behind the keyboard the render server draws, capped at the link's rate and stalled by the main thread, so the
// keyboard covered a form sheet's composer during every show, iOS 27 simulator.) A sheet UIKit lifts with
// the keyboard moves the dock in the same block: UIKit's layout pass inside it lays the dock out again, and the ride's
// compensation (below) runs inside that block, on the keyboard's curve, so the children ride only the part the lift
// leaves. The carrier's position animation is additive (made so if UIKit's is not), so while the ride runs any layout pass keeps
// the children's model place on their target (offset = target − laid-out bottom) with no new animation: the JavaScript
// padding lands in one un-animated commit whenever it arrives, the carrier's model moves by the opposite of the padding
// delta in that same transaction, and nothing on screen moves. The ride ends once the layout has reached the target
// (React Native's padding) after did-change-frame, bounded a moment later (`endRideAfter:`: a short ease to the layout's
// place, learning the gap it leaves). Reduce Motion keeps the ride: it adds no motion, it tracks the system's. Only an
// interactive drag still follows frame by frame (UIKit lays the dock out every frame of it). A drag
// released mid-way ends in a notification too, and the release goes from where the finger left the children to their
// keyboard place (the keyboard coming back) or their rest (going) on the keyboard layout guide's own timing — UIKit's
// animation of the guide when it animated the change, at once when it did not (iOS 26.2: a guide-laid-out composer lands
// in the release's first frame) — never on the notification's duration, which a release does not follow (it says 0.38 s;
// the keyboard settles back in ~0.14 s or leaves within ~0.06 s) (`followReleaseWithCurve:`); the padding's one commit is
// compensated as above. A dismissing release whose guide lands at once keeps the children on the keyboard's drawn top
// until the keyboard itself leaves — UIKit resigns the text input first (~30 ms of main-thread work on iOS 26.2) and takes
// the keyboard away only in the hide's own notifications after it — and lands them at their rest, with the transcript, in
// that transaction (`landDeparture:`); landing at the release put the composer under a keyboard still on screen for 2–3
// frames (the composer vanished). (The old release hold — children held where the finger left them while React Native's padding
// animation caught up — is kept only for a dismissal with no rest known yet.) The drag rule reads the guide's MODEL top
// (followTop: what this layout pass and its commit draw; the presentation is the previous frame's). A form sheet dragged
// down with the keyboard up moves the dock (`dockDrift`) while UIKit keeps the guide solved in window space: the
// children stay on the keyboard's top (AstryxKeyboardDockFollowOffset), and when that drag-close hides the keyboard they
// stay where they are drawn while the keyboard leaves below them (`_sheetHide`), never riding down into it.
//
// `followsKeyboard` false parks the carrier (offset 0) whatever the keyboard does: the library passes the router's
// focus, since a covered stack screen stays rendered and only the focused screen's dock may move.
//
// Events: `onKeyboardDockChange {height, overlap, settled}` at a change's start (the end frame's numbers, settled
// false) and at its end (settled true). Nothing per frame.
//
// Trace (a simulator test's evidence, never on by default): with the environment variable
// ASTRYX_KEYBOARD_DOCK_TRACE set to a writable file path (one file per dock: `<path minus .json>-<address>.json`), the
// view appends one record per keyboard notification and
// per layout that moves the carrier — the keyboard's top, the settled top, the offset, the dock's and the children's
// bottom edges in window points and the count of mount transactions it observed so far
// (the engine's -engineDidMountChanges: calls) — and, while a ride or a release animation runs, one `frame` record per display
// frame from the carrier's presentation layer beside the keyboard guide's presented top (`currentTop`) — and writes the
// list as JSON to that path. The drag's samples show the children's
// bottom a constant distance from the keyboard's top; the release's frames show the children's bottom moving
// monotonically to its rest. Mount transactions during a drag are the transcript's own scrolling, never the dock's: its
// records show no commit changed the children.
#import "AstryxKeyboardDockSurfaceView.h"

#import "AstryxDockSideAnimator.h"

#import <UIKit/UIGestureRecognizerSubclass.h>

#import <AstryxPlatform/AstryxDisplayLinkPolicy.h>

#import "AstryxViewControllerBoundary.h"

#import <cmath>


CGFloat AstryxKeyboardDockOffset(BOOL followsKeyboard, BOOL isAnimating, BOOL hasSettledTop, CGFloat settledTop, CGFloat currentTop)
{
  if (!followsKeyboard || isAnimating || !hasSettledTop) return 0;
  if (!std::isfinite(settledTop) || !std::isfinite(currentTop)) return 0;
  return MAX(0, currentTop - settledTop);
}

CGFloat AstryxKeyboardDockFollowOffset(BOOL followsKeyboard, BOOL isAnimating, BOOL hasSettledTop, CGFloat settledTop, CGFloat currentTop, CGFloat drift)
{
  if (!followsKeyboard || isAnimating || !hasSettledTop) return 0;
  if (!std::isfinite(settledTop) || !std::isfinite(currentTop)) return 0;
  CGFloat down = std::isfinite(drift) ? MAX(0, drift) : 0;
  return MAX(0, currentTop - settledTop) - down;
}

CGFloat AstryxKeyboardDockFollowTop(CGFloat modelTop, CGFloat presentedTop, CGFloat restTop, BOOL guideAnimatesOnItsOwn)
{
  if (!std::isfinite(modelTop)) return presentedTop;
  if (!std::isfinite(presentedTop)) return modelTop;
  // The guide's change is animated by an animation already on the tracker that this layout pass does not run inside
  // (no inherited animation block): the model is that change's end, the drawn keyboard is where the presentation is.
  if (guideAnimatesOnItsOwn) return presentedTop;
  // The guide went back to its rest (no keyboard) while the drawn keyboard is still up: a hide UIKit solves before it
  // posts will-change-frame. The notification places the children (a ride or a release), never a drag step.
  if (std::isfinite(restTop) && modelTop >= restTop - 0.5 && presentedTop < restTop - 0.5) return presentedTop;
  return modelTop;
}

CGFloat AstryxKeyboardDockRideTarget(BOOL docked, CGFloat settledTop, CGFloat gap, CGFloat restBottom, CGFloat laidOutBottom)
{
  if (!std::isfinite(laidOutBottom)) return NAN;
  // No rest known yet (the dock has never laid out with the keyboard hidden: mounted with it up, so this is its first
  // hide): the laid-out bottom stands in for the rest — the children ride to where the layout puts them now, never below.
  CGFloat rest = std::isfinite(restBottom) ? restBottom : laidOutBottom;
  if (!docked || !std::isfinite(settledTop)) return rest;
  return MIN(settledTop - (std::isfinite(gap) ? MAX(0, gap) : 0), rest);
}

CGFloat AstryxKeyboardDockTranscriptInset(CGFloat listBottom, CGFloat drawnTop)
{
  if (!std::isfinite(listBottom) || !std::isfinite(drawnTop)) return 0;
  return MAX(0, listBottom - drawnTop);
}

CGFloat AstryxKeyboardDockTranscriptOffset(CGFloat offsetY, CGFloat contentHeight, CGFloat viewportHeight, CGFloat topInset, CGFloat automaticBottom, CGFloat oldInset, CGFloat newInset, CGFloat threshold)
{
  // The end as React Native's `scrollToEnd` rests a list: the content's bottom at the viewport's bottom plus the
  // content inset — without UIKit's automatic (safe-area) part, which only adds room to scroll further.
  CGFloat oldEnd = contentHeight + oldInset - viewportHeight;
  CGFloat floor = -topInset;
  CGFloat ceiling = MAX(floor, contentHeight + newInset + MAX(0, automaticBottom) - viewportHeight);
  if (offsetY >= oldEnd - threshold) {
    // At (or past) the end: the same place relative to the end, the inset's change over.
    return MAX(floor, MIN(offsetY + (newInset - oldInset), ceiling));
  }
  return MAX(floor, MIN(offsetY, ceiling));
}

BOOL AstryxKeyboardDockIsDocked(CGRect endFrame, CGFloat windowHeight)
{
  if (windowHeight <= 0 || CGRectIsNull(endFrame) || CGRectIsEmpty(endFrame)) return NO;
  if (CGRectGetMinY(endFrame) >= windowHeight) return NO;
  return CGRectGetMaxY(endFrame) >= windowHeight - 1;
}

static NSString *const AstryxKeyboardDockTraceVariable = @"ASTRYX_KEYBOARD_DOCK_TRACE";

/** The trace's records and file (see the file comment); made only when the environment asks for it. */
@interface AstryxKeyboardDockTrace : NSObject
@property (nonatomic, readonly) NSUInteger mounts;
- (instancetype)initWithPath:(NSString *)path;
- (void)countMount;
- (void)record:(NSString *)kind values:(NSDictionary<NSString *, id> *)values;
- (void)flush;
@end

/**
 * Trace only: samples a view's presentation layer once per frame for `duration` seconds (a release animation runs on
 * the presentation layer, so layoutSubviews sees none of it), recording the children's bottom beside the keyboard
 * guide's top in window points.
 */
@interface AstryxKeyboardDockFrameSampler : NSObject
- (instancetype)initWithTrace:(AstryxKeyboardDockTrace *)trace dock:(UIView *)dock carrier:(UIView *)carrier tracker:(UIView *)tracker duration:(NSTimeInterval)duration;
/** The transcript the dock rides (nil: none): each frame also records its drawn offset, inset and the reader's touch state. */
@property (nonatomic, weak, nullable) UIScrollView *transcript;
- (void)stop;
@end

@implementation AstryxKeyboardDockTrace {
  NSString *_path;
  // Records not yet written. The file is written incrementally on a serial background queue — each batch appended
  // before the closing bracket, so the file is a valid JSON array after every write — never by re-serializing the whole
  // list on the main thread: that cost grew with the trace and stalled the very frames a traced run measures (one to
  // three frames around a keyboard release, per-frame captures).
  NSMutableArray<NSDictionary *> *_records;
  NSUInteger _written;
  dispatch_queue_t _queue;
  CFAbsoluteTime _flushedAt;
}

- (instancetype)initWithPath:(NSString *)path
{
  if (self = [super init]) {
    _path = [path copy];
    _records = [NSMutableArray array];
    _queue = dispatch_queue_create("astryx.keyboard-dock.trace", DISPATCH_QUEUE_SERIAL);
  }
  return self;
}

- (void)countMount
{
  _mounts += 1;
}

- (void)record:(NSString *)kind values:(NSDictionary<NSString *, id> *)values
{
  NSMutableDictionary *record = [values mutableCopy];
  record[@"kind"] = kind;
  record[@"t"] = @(CFAbsoluteTimeGetCurrent());
  record[@"mounts"] = @(_mounts);
  [_records addObject:record];
  // Notifications flush at once; a drag's layouts a few times a second (the last layout of a drag ends in a notification).
  if (![kind isEqualToString:@"layout"] || CFAbsoluteTimeGetCurrent() - _flushedAt > 0.25) [self flush];
}

- (void)flush
{
  _flushedAt = CFAbsoluteTimeGetCurrent();
  if (_records.count == 0) return;
  NSArray<NSDictionary *> *batch = [_records copy];
  [_records removeAllObjects];
  BOOL first = _written == 0;
  _written += batch.count;
  NSString *path = _path;
  dispatch_async(_queue, ^{
    NSMutableData *data = [NSMutableData data];
    for (NSUInteger i = 0; i < batch.count; i++) {
      NSData *one = [NSJSONSerialization dataWithJSONObject:batch[i] options:0 error:nil];
      if (one == nil) continue;
      [data appendData:[((first && i == 0) ? @"[\n" : @",\n") dataUsingEncoding:NSUTF8StringEncoding]];
      [data appendData:one];
    }
    [data appendData:[@"\n]\n" dataUsingEncoding:NSUTF8StringEncoding]];
    if (first) {
      [data writeToFile:path atomically:NO];
      return;
    }
    NSFileHandle *handle = [NSFileHandle fileHandleForWritingAtPath:path];
    if (handle == nil) return;
    unsigned long long end = [handle seekToEndOfFile];
    // Over the previous batch's closing "\n]\n".
    [handle seekToFileOffset:end >= 3 ? end - 3 : 0];
    [handle writeData:data];
    [handle closeFile];
  });
}

@end

@implementation AstryxKeyboardDockFrameSampler {
  __weak AstryxKeyboardDockTrace *_trace;
  __weak UIView *_dock;
  __weak UIView *_carrier;
  __weak UIView *_tracker;
  CADisplayLink *_link;
  CFAbsoluteTime _until;
}

- (instancetype)initWithTrace:(AstryxKeyboardDockTrace *)trace dock:(UIView *)dock carrier:(UIView *)carrier tracker:(UIView *)tracker duration:(NSTimeInterval)duration
{
  if (self = [super init]) {
    _trace = trace;
    _dock = dock;
    _carrier = carrier;
    _tracker = tracker;
    _until = CFAbsoluteTimeGetCurrent() + duration + 0.1;
    _link = [CADisplayLink displayLinkWithTarget:self selector:@selector(tick:)];
    // The release animation it samples runs on its own (a timed curve): the platform's frame-rate policy, animating
    // phase, so the samples come at the display's full rate on ProMotion.
    AstryxDisplayLinkApplyPolicy(_link, AstryxDisplayLinkPhaseAnimating);
    [_link addToRunLoop:NSRunLoop.mainRunLoop forMode:NSRunLoopCommonModes];
  }
  return self;
}

- (void)tick:(CADisplayLink *)link
{
  UIView *dock = _dock;
  UIView *carrier = _carrier;
  if (dock == nil || carrier == nil || dock.window == nil || CFAbsoluteTimeGetCurrent() > _until) {
    [self stop];
    return;
  }
  // What the screen shows this frame: the children's presented bottom edge — each child's presentation layer inside the
  // carrier's presentation layer (a child's model frame steps per mount while React's layout animation runs; its
  // presentation layer is what is drawn) — beside the keyboard guide's presented top, all through presentation layers.
  CALayer *dockPresented = dock.layer.presentationLayer ?: dock.layer;
  CALayer *windowPresented = dock.window.layer.presentationLayer ?: dock.window.layer;
  CALayer *presented = carrier.layer.presentationLayer ?: carrier.layer;
  CGRect carrierInWindow = [dockPresented convertRect:presented.frame toLayer:windowPresented];
  CGFloat childBottom = 0;
  for (UIView *child in carrier.subviews) {
    CALayer *childPresented = child.layer.presentationLayer ?: child.layer;
    childBottom = MAX(childBottom, CGRectGetMaxY(childPresented.frame));
  }
  UIView *tracker = _tracker;
  CALayer *trackerPresented = tracker != nil ? (tracker.layer.presentationLayer ?: tracker.layer) : nil;
  CGFloat trackerTop = trackerPresented != nil ? CGRectGetMinY([dockPresented convertRect:trackerPresented.frame toLayer:windowPresented]) : -1;
  CGFloat childTop = CGFLOAT_MAX;
  for (UIView *child in carrier.subviews) {
    CALayer *childPresented = child.layer.presentationLayer ?: child.layer;
    childTop = MIN(childTop, CGRectGetMinY(childPresented.frame));
  }
  if (childTop == CGFLOAT_MAX) childTop = 0;
  NSMutableDictionary *values = [@{
    @"contentBottom" : @(CGRectGetMinY(carrierInWindow) + childBottom),
    @"childrenTop" : @(CGRectGetMinY(carrierInWindow) + childTop),
    @"carrierTop" : @(CGRectGetMinY(carrierInWindow)),
    @"currentTop" : @(trackerTop),
    @"linkTime" : @(link.timestamp),
    @"targetTime" : @(link.targetTimestamp),
  } mutableCopy];
  // The transcript as drawn: its presented scroll offset (bounds origin), the bottom of its content in window points
  // (the last row's bottom plus the content's bottom padding: the band above the composer is childrenTop minus this,
  // less that padding), its inset and whether the reader's finger or fling holds it (a pin waits for neither to end).
  UIScrollView *transcript = _transcript;
  if (transcript != nil && transcript.window != nil) {
    CALayer *listPresented = transcript.layer.presentationLayer ?: transcript.layer;
    CALayer *listParent = transcript.superview.layer.presentationLayer ?: transcript.superview.layer;
    CGRect listInWindow = listParent != nil ? [listParent convertRect:listPresented.frame toLayer:windowPresented] : CGRectNull;
    CGFloat drawnOffset = CGRectGetMinY(listPresented.bounds);
    values[@"listOffset"] = @(drawnOffset);
    values[@"listModelOffset"] = @(transcript.contentOffset.y);
    values[@"listInset"] = @(transcript.contentInset.bottom);
    values[@"listContentBottom"] = @(CGRectGetMinY(listInWindow) - drawnOffset + transcript.contentSize.height);
    values[@"listTracking"] = @(transcript.isTracking);
    values[@"listDragging"] = @(transcript.isDragging);
    values[@"listDecelerating"] = @(transcript.isDecelerating);
  }
  [_trace record:@"frame" values:values];
}

- (void)stop
{
  [_link invalidate];
  _link = nil;
  [_trace flush];
}

@end

// a11y-alternative: none needed — AstryxDockTouchWatcher is no gesture a person performs: it never recognizes and runs
// no action (it only counts the fingers already on the transcript, so a side-inset change can wait for the touch-up);
// the transcript's own scrolling and VoiceOver paths are unchanged.
/**
 * A passive recognizer on the transcript the dock rides with (`animatesSideInsets` only): it counts the fingers on the
 * transcript and never recognizes, prevents or delays anything (the list's pan, React Native's touch handler and every
 * other recognizer keep their touches), so the dock can tell a finger still holds an interactive dismissal whatever
 * state the list's own pan reports.
 */
@interface AstryxDockTouchWatcher : UIGestureRecognizer
@property (nonatomic, readonly) NSUInteger touchCount;
/** Called once the last finger of a sequence lifts (or the sequence is cancelled). */
@property (nonatomic, copy, nullable) void (^onAllTouchesEnded)(void);
@end

@implementation AstryxDockTouchWatcher {
  NSMutableSet<UITouch *> *_touches;
}

- (instancetype)initWithTarget:(id)target action:(SEL)action
{
  if (self = [super initWithTarget:target action:action]) {
    _touches = [NSMutableSet new];
    self.cancelsTouchesInView = NO;
    self.delaysTouchesBegan = NO;
    self.delaysTouchesEnded = NO;
  }
  return self;
}

- (NSUInteger)touchCount
{
  return _touches.count;
}

- (BOOL)canPreventGestureRecognizer:(UIGestureRecognizer *)preventedGestureRecognizer
{
  return NO;
}

- (BOOL)canBePreventedByGestureRecognizer:(UIGestureRecognizer *)preventingGestureRecognizer
{
  return NO;
}

- (void)touchesBegan:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event
{
  [_touches unionSet:touches];
}

- (void)touchesEnded:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event
{
  [self removeTouches:touches];
}

- (void)touchesCancelled:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event
{
  [self removeTouches:touches];
}

- (void)removeTouches:(NSSet<UITouch *> *)touches
{
  for (UITouch *touch in touches) [_touches removeObject:touch];
  if (_touches.count == 0) {
    // The sequence is over: the dock's touch-up, then fail (never recognized) so UIKit resets this recognizer.
    if (self.onAllTouchesEnded != nil) self.onAllTouchesEnded();
    self.state = UIGestureRecognizerStateFailed;
  }
}

- (void)reset
{
  [super reset];
  [_touches removeAllObjects];
}

@end

@interface AstryxKeyboardDockSurfaceView ()
- (void)releaseTranscript;
- (BOOL)transcriptStillOwned;
@end

@implementation AstryxKeyboardDockSurfaceView {
  UIView *_carrier;
  UIView *_tracker;
  NSLayoutConstraint *_trackerTop;
  BOOL _follows;
  // A notification-driven keyboard animation is running (will-change-frame seen, did-change-frame not yet).
  BOOL _animating;
  // The last notification's docked end frame: its top in window points (`_hasSettledTop` false when hidden or floating).
  BOOL _hasSettledTop;
  CGFloat _settledTop;
  CGFloat _offset;
  // A release that dismisses the keyboard: the children hold their window position (`_releaseHoldBottom`, their bottom
  // edge at the release) until the layout catches up — React Native's layout animation moves the dock's laid-out place
  // down on the keyboard's curve a frame or two after the notification — so they never move up (no dip) and never
  // fall behind; layoutSubviews shrinks the offset per layout frame.
  BOOL _holdingRelease;
  CGFloat _releaseHoldBottom;
  // The keyboard's show, hide and height change (a notification not following a drag): the carrier rides to the
  // children's keyboard place on the render server, animated with the notification's duration and curve in the
  // keyboard's own transaction (`rideKeyboard…`). `_rideTargetBottom` is that place (window points, fixed for the
  // ride: AstryxKeyboardDockRideTarget); every layout pass while `_riding` keeps the carrier's model at target −
  // laid-out bottom with no animation of its own — the additive ride animation carries on over it, so a padding commit
  // changes nothing on screen. `_restChildrenBottom` is the children's bottom in window points with no keyboard (kept
  // current from every hidden-and-settled layout).
  BOOL _riding;
  CGFloat _rideTargetBottom;
  NSTimeInterval _rideDuration;
  NSUInteger _rideToken;
  // A ride's start (CACurrentMediaTime) and the children's laid-out bottom above the dock's bottom edge then (the dock's
  // padding): a padding commit during the ride that lays the children out higher above the keyboard than the learned gap
  // retargets the ride (retargetRideToLayout:).
  CFTimeInterval _rideStartTime;
  CGFloat _ridePadding;
  CGFloat _restChildrenBottom;
  // The children's bottom above a settled keyboard's top (the library's accessory leaves its content's own margin
  // there): the ride keeps that gap on the keyboard. Learned from every settled docked layout (`_gap`).
  CGFloat _gap;
  CGFloat _lastLaidOutBottom;
  // The dock's bottom edge in window points when the keyboard last settled (did-change-frame, a ride's end, a guide
  // report; kept current while no keyboard is docked): a form sheet dragged down by its content moves the dock — and
  // the keyboard layout guide's view with it — below this while the keyboard stays where it is (`dockDrift`).
  CGFloat _settledDockBottom;
  // A transcript riding the dock (`transcriptNativeID`): the scroll view found under the named view, its bottom inset
  // set to what the children cover of it — from its bottom edge up to the children's drawn top — on every frame they
  // move (AstryxKeyboardDockTranscriptInset), its offset kept at its end when it was there
  // (AstryxKeyboardDockTranscriptOffset). Looked up on layout passes, held weakly.
  NSString *_transcriptNativeID;
  __weak UIScrollView *_transcriptScrollView;
  CGFloat _transcriptInset;
  // A lookup found no transcript in the tree as it stood: the next one waits for the tree to change (a mount
  // transaction that changed something, the dock entering a window, another id, a held list let go) instead of walking
  // the whole layout again on every layout pass. Cleared by those, never by time.
  BOOL _transcriptMissed;
  AstryxKeyboardDockTrace *_trace;
  AstryxKeyboardDockFrameSampler *_sampler;
  // How many docked keyboards the guide reported with no notification (emitChangeFromGuideIfKeyboardUp): the XCTest's count.
  NSUInteger _guideReports;
  // The settled top came from the keyboard layout guide (emitChangeFromGuideIfKeyboardUp), no keyboard notification
  // since: layoutSubviews drops it once the guide is back at the dock's rest (a phantom read never lingers).
  BOOL _settledFromGuide;
  // A guide check waits for a view-controller transition (a sheet presenting) to finish: the guide is not trusted while
  // the dock's controller moves (emitChangeFromGuideIfKeyboardUp).
  BOOL _guideCheckDeferred;
  // The keyboard hides while the dock has drifted down with a sheet the finger drags (a drag-close): the children stay
  // where they are drawn — on the keyboard's top — while the keyboard leaves (keyboardWillChangeFrame:); a later hide
  // notification of the same close keeps them there. Cleared by a docked change or leaving the window.
  BOOL _sheetHide;
  // A dismissing release whose keyboard layout guide lands at once (iOS 26.2): the children stay on the keyboard's drawn
  // top (the ride's target is where the finger left them) until the keyboard itself leaves — the hide's own
  // will-change-frame or did-change-frame, which UIKit posts only after it has resigned the text input, in the
  // transaction that takes the keyboard off the screen — and land at their rest there (`landDeparture:`), the transcript
  // with them. `_departureToken` voids the fallback (`landDepartureAfter:`) once it no longer applies.
  BOOL _holdingDeparture;
  NSUInteger _departureToken;
  // `animatesSideInsets` (revision 4): a commit that changes the dock's own left/right padding animates its subtree's new
  // geometry on the render server (AstryxDockSideAnimator: captured when the commit's Update mutation for this view is
  // seen, animated once it is mounted). Its timeline: the keyboard's own while a notification-driven ride runs
  // (`_rideOnKeyboardTimeline`: Messages' width moves on the keyboard's curve, frame for frame with its rise), else
  // Messages' touch-up spring from the commit (`_releaseTime` marks a release just before: the trace names it).
  BOOL _animatesSideInsets;
  AstryxDockSideAnimator *_sideAnimator;
  BOOL _rideOnKeyboardTimeline;
  CFTimeInterval _releaseTime;
  NSNumber *_reduceMotionOverride;
  // The last side-inset animation's timeline ("keyboard", "release", "spring", "held", "touch-up"; the XCTest reads it).
  NSString *_lastSideTiming;
  // A side-inset commit that lands while a finger still holds the transcript (an interactive dismissal whose keyboard
  // has left before the touch-up): the old width stays drawn until the finger lifts, then Messages' spring runs from the
  // touch-up. `_sideHoldPan` is the transcript's pan recognizer the dock listens to meanwhile.
  __weak UIPanGestureRecognizer *_sideHoldPan;
  NSUInteger _sideHoldToken;
  // The transcript's finger counter (AstryxDockTouchWatcher), on the transcript while `animatesSideInsets` is on.
  AstryxDockTouchWatcher *_touchWatcher;
  NSNumber *_touchDownOverride;
}

@synthesize followsKeyboard = _followsKeyboardProp;
@synthesize transcriptNativeID = _transcriptNativeIDProp;
@synthesize bottomInset = _bottomInsetProp;
@synthesize restingInset = _restingInsetProp;
@synthesize animatesSideInsets = _animatesSideInsetsProp;
@synthesize eventSink = _eventSink;

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    _followsKeyboardProp = YES;
    _follows = YES;
    _restChildrenBottom = NAN;
    _lastLaidOutBottom = NAN;
    _settledDockBottom = NAN;
    _gap = 0;
    _rideTargetBottom = NAN;
    _releaseTime = NAN;
    _carrier = [[UIView alloc] initWithFrame:self.bounds];
    _carrier.autoresizingMask = UIViewAutoresizingNone;
    // During a drag the carrier sits below the dock's frame (offset > 0): the dock never clips it, whatever `overflow`
    // its engine's style says (React Native's component forces visible too).
    self.clipsToBounds = NO;
    [self addSubview:_carrier];
    _tracker = [[UIView alloc] initWithFrame:CGRectZero];
    _tracker.translatesAutoresizingMaskIntoConstraints = NO;
    _tracker.userInteractionEnabled = NO;
    _tracker.hidden = YES;
    _tracker.isAccessibilityElement = NO;
    [self addSubview:_tracker];
    UIKeyboardLayoutGuide *guide = self.keyboardLayoutGuide;
    // The guide's default rest (the view's bottom edge, `usesBottomSafeArea` off) stays: a guide resting at the safe-area
    // line moved ahead of the view's own safe-area insets during a stack push and read as a keyboard
    // (emitChangeFromGuideIfKeyboardUp), padding the composer 150 pt above the bottom at rest.
    _trackerTop = [_tracker.topAnchor constraintEqualToAnchor:guide.topAnchor];
    [NSLayoutConstraint activateConstraints:@[
      _trackerTop,
      [_tracker.leadingAnchor constraintEqualToAnchor:self.leadingAnchor],
      [_tracker.trailingAnchor constraintEqualToAnchor:self.trailingAnchor],
      [_tracker.heightAnchor constraintEqualToConstant:0],
    ]];
    NSString *tracePath = NSProcessInfo.processInfo.environment[AstryxKeyboardDockTraceVariable];
    if (tracePath.length > 0) {
      // One file per dock (several docks live in one process: a screen's and a sheet footer's): `<path minus .json>-<address>.json`.
      NSString *stem = [tracePath hasSuffix:@".json"] ? [tracePath substringToIndex:tracePath.length - 5] : tracePath;
      _trace = [[AstryxKeyboardDockTrace alloc] initWithPath:[NSString stringWithFormat:@"%@-%p.json", stem, (void *)self]];
    }
    NSNotificationCenter *center = NSNotificationCenter.defaultCenter;
    [center addObserver:self selector:@selector(keyboardWillChangeFrame:) name:UIKeyboardWillChangeFrameNotification object:nil];
    [center addObserver:self selector:@selector(keyboardDidChangeFrame:) name:UIKeyboardDidChangeFrameNotification object:nil];
  }
  return self;
}

- (void)endSideHoldListening
{
  _sideHoldToken += 1;
  [_sideHoldPan removeTarget:self action:@selector(sideHoldPanChanged:)];
  _sideHoldPan = nil;
}

- (void)dealloc
{
  [_sideHoldPan removeTarget:self action:@selector(sideHoldPanChanged:)];
  if (_touchWatcher.view != nil) [_touchWatcher.view removeGestureRecognizer:_touchWatcher];
  [_sampler stop];
  [NSNotificationCenter.defaultCenter removeObserver:self];
}


- (CGFloat)carrierOffset
{
  return _offset;
}

#pragma mark - Children

- (UIView *)childHost
{
  return _carrier;
}

/** The dock never clips (the carrier rides below its frame during a drag): a touch on a child out there is the child's. */
- (UIView *)hitTest:(CGPoint)point withEvent:(UIEvent *)event
{
  if (!self.userInteractionEnabled || self.hidden || self.alpha < 0.01) return nil;
  for (UIView *subview in self.subviews.reverseObjectEnumerator) {
    UIView *hit = [subview hitTest:[subview convertPoint:point fromView:self] withEvent:event];
    if (hit != nil) return hit;
  }
  return [self pointInside:point withEvent:event] ? self : nil;
}


#pragma mark - Props

- (void)didUpdateProps
{
  if (_follows != _followsKeyboardProp) {
    _follows = _followsKeyboardProp;
    if (!_follows) {
      [self endRide];
    }
    [self setNeedsLayout];
  }
  if (_animatesSideInsets != _animatesSideInsetsProp) {
    _animatesSideInsets = _animatesSideInsetsProp;
    if (_animatesSideInsets && _sideAnimator == nil) _sideAnimator = [AstryxDockSideAnimator new];
    if (!_animatesSideInsets) {
      // Off: whatever runs lands now (the model is the layout already), nothing more is captured.
      [_sideAnimator discardCapture];
      [_sideAnimator removeAllAnimations];
      [self endSideHoldListening];
    }
    [self updateTouchWatcher];
  }
  NSString *transcriptID = _transcriptNativeIDProp.length > 0 ? _transcriptNativeIDProp : nil;
  if (transcriptID != _transcriptNativeID && ![transcriptID isEqualToString:_transcriptNativeID]) {
    // Another (or no) transcript: the one left behind keeps no inset of ours.
    [self releaseTranscript];
    _transcriptNativeID = transcriptID;
    _transcriptMissed = NO;
    [self setNeedsLayout];
  }
  // The children ride below the dock's frame during a drag: never clipped.
  self.clipsToBounds = NO;
}

#pragma mark - Transcript

/**
 * The named view's first scroll view, searched from this view's ancestors (the layout the dock and the transcript
 * share) — inside the dock's own boundary only. The walk up never crosses a view-controller boundary
 * (AstryxViewControllerBoundary.h: a nested runtime's edge, a presentation's owner), and a scroll view found under
 * another boundary than the dock's is refused: `nativeID` is a free string, so a project's dock naming an app view's id
 * (or the app's naming a project's) moves nothing outside its own runtime.
 */
/**
 * Whether `view`, reached from a view inside `ownBoundary`, sits in another boundary. A view's boundary is its
 * enclosing controller's, and only a controller's own view has a different enclosing controller from its superview's,
 * so every other view is in its parent's boundary: the walk asks AstryxBoundaryForView only at a controller's view.
 */
static BOOL AstryxEntersAnotherBoundary(UIView *view, UIViewController *_Nullable ownBoundary)
{
  return [view.nextResponder isKindOfClass:UIViewController.class] && AstryxBoundaryForView(view) != ownBoundary;
}

- (UIScrollView *)findTranscriptScrollView
{
  if (_transcriptNativeID == nil) return nil;
  UIViewController *ownBoundary = AstryxBoundaryForView(self);
  UIView *root = (self.hostView ?: self).superview;
  if (root == nil || AstryxBoundaryForView(root) != ownBoundary) return nil;
  for (NSUInteger up = 0; up < 3 && root.superview != nil && root.superview != self.window; up++) {
    UIView *next = root.superview;
    if (AstryxBoundaryForView(next) != ownBoundary) break;
    root = next;
  }
  // Breadth-first for the named view, then breadth-first under it for a scroll view, over the whole layout: each view is
  // visited at most once per walk (a read cursor, not a dequeue), so the cost is linear in the views searched, and
  // layoutSubviews runs it only while nothing is held and the tree changed since the last miss (_transcriptMissed). A
  // subtree in another boundary (a nested runtime's host inside this layout) is never entered: neither its named views
  // nor its scroll views are the dock's.
  NSMutableArray<UIView *> *queue = [NSMutableArray arrayWithObject:root];
  UIView *named = nil;
  for (NSUInteger next = 0; next < queue.count; next++) {
    UIView *view = queue[next];
    if (AstryxEntersAnotherBoundary(view, ownBoundary)) continue;
    if (self.viewMatchesID != nil && self.viewMatchesID(view, _transcriptNativeID)) {
      named = view;
      break;
    }
    [queue addObjectsFromArray:view.subviews];
  }
  if (named == nil) return nil;
  [queue removeAllObjects];
  [queue addObject:named];
  for (NSUInteger next = 0; next < queue.count; next++) {
    UIView *view = queue[next];
    if (AstryxEntersAnotherBoundary(view, ownBoundary)) continue;
    UIScrollView *engineScroll = self.scrollViewOfView != nil ? self.scrollViewOfView(view) : nil;
    if (engineScroll != nil) return engineScroll;
    if ([view isKindOfClass:UIScrollView.class]) return (UIScrollView *)view;
    [queue addObjectsFromArray:view.subviews];
  }
  return nil;
}

/** layoutSubviews' lookup: the transcript, or nil with the miss remembered until the tree changes. */
- (void)adoptTranscriptIfTreeChanged
{
  if (_transcriptMissed) return;
  _transcriptScrollView = [self findTranscriptScrollView];
  _transcriptInset = 0;
  _transcriptMissed = _transcriptScrollView == nil;
}


/**
 * Sets the transcript's bottom inset (content and indicator), keeping a list at its end at its end — unless a finger is
 * on it or it is decelerating (an interactive dismissal is a drag on this very list): then only the insets change and
 * the offset is the touch's, UIKit clamping it when the drag ends; a written offset would fight the finger and the fling.
 */
- (void)applyTranscriptInsetTo:(UIScrollView *)scrollView inset:(CGFloat)inset
{
  if (scrollView == nil) return;
  UIEdgeInsets contentInset = scrollView.contentInset;
  if (std::fabs(contentInset.bottom - inset) <= 0.01) return;
  BOOL touched = scrollView.isTracking || scrollView.isDragging || scrollView.isDecelerating;
  UIEdgeInsets adjusted = scrollView.adjustedContentInset;
  CGFloat automaticBottom = adjusted.bottom - contentInset.bottom;
  CGFloat offsetY = touched ? scrollView.contentOffset.y : AstryxKeyboardDockTranscriptOffset(scrollView.contentOffset.y, scrollView.contentSize.height, CGRectGetHeight(scrollView.bounds), adjusted.top, automaticBottom, contentInset.bottom, inset, 2);
  contentInset.bottom = inset;
  scrollView.contentInset = contentInset;
  UIEdgeInsets indicator = scrollView.verticalScrollIndicatorInsets;
  indicator.bottom = inset;
  scrollView.verticalScrollIndicatorInsets = indicator;
  if (!touched && std::fabs(offsetY - scrollView.contentOffset.y) > 0.01) {
    scrollView.contentOffset = CGPointMake(scrollView.contentOffset.x, offsetY);
    return;
  }
  // The inset changed but the offset did not (a thread shorter than its viewport, a list held where the user left it):
  // UIKit reports no scroll, so React Native's scroll event — the one carrying `contentInset` to JavaScript, where the
  // list sizes a short thread's container by it — would not fire. Tell the delegate as a scroll would.
  id<UIScrollViewDelegate> delegate = scrollView.delegate;
  if ([delegate respondsToSelector:@selector(scrollViewDidScroll:)]) [delegate scrollViewDidScroll:scrollView];
}

/**
 * The transcript rides the children: its bottom inset is their rise above their rest, on every frame they move. The
 * scroll view is looked up on layout passes only (`layoutSubviews`, where a mounted list can newly appear), never on a
 * follow tick: a list not mounted yet would otherwise cost a tree walk per frame.
 */
/**
 * Whether the list found earlier is still the dock's to ride: in a window, and in the dock's own view-controller
 * boundary. A list moved or recycled into another boundary between layouts (a nested runtime's host taking the view
 * over) is let go: its inset is taken back and the cache dropped, so the next layout pass looks the transcript up again.
 */
- (BOOL)transcriptStillOwned
{
  UIScrollView *scrollView = _transcriptScrollView;
  if (scrollView == nil || scrollView.window == nil) return NO;
  if (AstryxBoundaryForView(scrollView) == AstryxBoundaryForView(self)) return YES;
  [self releaseTranscript];
  return NO;
}

/** Takes the dock's inset back from the list and forgets it (the list changed boundary, or the dock is told another id). */
- (void)releaseTranscript
{
  UIScrollView *scrollView = _transcriptScrollView;
  _transcriptScrollView = nil;
  _transcriptInset = 0;
  // The next layout looks again: the list let go may come back, or another view may carry the id.
  _transcriptMissed = NO;
  if (scrollView == nil) return;
  UIEdgeInsets contentInset = scrollView.contentInset;
  if (contentInset.bottom == 0) return;
  contentInset.bottom = 0;
  scrollView.contentInset = contentInset;
  UIEdgeInsets indicator = scrollView.verticalScrollIndicatorInsets;
  indicator.bottom = 0;
  scrollView.verticalScrollIndicatorInsets = indicator;
}

- (void)updateTranscript
{
  if (_transcriptNativeID == nil) return;
  if (![self transcriptStillOwned]) return;
  UIScrollView *scrollView = _transcriptScrollView;
  // The list's bottom edge and the children's top as drawn (laid out, plus the carrier's offset), window points: the
  // inset is everything of the list the composer and what it rests on cover — at rest the composer and the bottom
  // inset, with the keyboard up the composer and the keyboard, and every frame in between.
  CGFloat listBottom = CGRectGetMaxY([scrollView convertRect:scrollView.bounds toView:nil]);
  CGFloat drawnTop = [self childrenTopInWindowAtOffset:_offset];
  CGFloat inset = AstryxKeyboardDockTranscriptInset(listBottom, drawnTop);
  if (std::fabs(inset - _transcriptInset) <= 0.01) return;
  _transcriptInset = inset;
  CGFloat insetBefore = scrollView.contentInset.bottom;
  CGFloat offsetBefore = scrollView.contentOffset.y;
  BOOL touched = scrollView.isTracking || scrollView.isDragging || scrollView.isDecelerating;
  [self applyTranscriptInsetTo:scrollView inset:inset];
  if (_trace != nil) {
    CGRect inWindow = [scrollView convertRect:scrollView.bounds toView:nil];
    [_trace record:@"transcript" values:@{@"inset" : @(inset), @"insetBefore" : @(insetBefore), @"offsetBefore" : @(offsetBefore), @"touched" : @(touched), @"tracking" : @(scrollView.isTracking), @"dragging" : @(scrollView.isDragging), @"decelerating" : @(scrollView.isDecelerating), @"offsetY" : @(scrollView.contentOffset.y), @"contentHeight" : @(scrollView.contentSize.height), @"viewport" : @(CGRectGetHeight(scrollView.bounds)), @"frameTop" : @(CGRectGetMinY(inWindow)), @"frameBottom" : @(CGRectGetMaxY(inWindow)), @"adjustedTop" : @(scrollView.adjustedContentInset.top), @"adjustedBottom" : @(scrollView.adjustedContentInset.bottom)}];
  }
}

#pragma mark - Layout

- (void)layoutSubviews
{
  [super layoutSubviews];
  [self dropGuideReportIfGuideAtRest];
  if (_transcriptNativeID != nil && ![self transcriptStillOwned]) [self adoptTranscriptIfTreeChanged];
  if (_animatesSideInsets || _touchWatcher.view != nil) [self updateTouchWatcher];
  CGFloat laidOut = [self childrenBottomInWindowAtOffset:0];
  // With no keyboard docked the dock's place is its settled place: a drift is only ever measured against a keyboard.
  if (!_hasSettledTop) _settledDockBottom = [self dockBottomInWindow];
  CGFloat drift = [self dockDrift];
  if (std::isfinite(laidOut)) {
    // The children's resting bottom: wherever the layout puts them while no keyboard is docked and nothing animates.
    if (!_hasSettledTop && !_animating && !_holdingRelease && !_riding) _restChildrenBottom = laidOut;
    // A settled docked keyboard with the layout at rest on it: the children's gap above its top, kept on the next move
    // (never while the dock has drifted down with a dragged sheet: the layout is not at rest on the keyboard then).
    if (_hasSettledTop && !_animating && !_riding && !_holdingRelease && std::isfinite(_settledTop) && drift <= 0.5) _gap = MAX(0, _settledTop - laidOut);
    _lastLaidOutBottom = laidOut;
  }
  if (_riding && _follows) {
    // After did-change-frame, a keyboard dragged below its settled top is a drag again (UIKit lays the dock out every
    // frame of it): the ride ends and the drag rule below takes over.
    BOOL dragged = !_animating && _hasSettledTop && std::isfinite(_settledTop) && ([self followTop] > _settledTop + 1 || drift > 1);
    CGFloat offset = std::isfinite(laidOut) && std::isfinite(_rideTargetBottom) ? _rideTargetBottom - laidOut : 0;
    if (dragged || (!_animating && std::fabs(offset) <= 1)) {
      // The layout reached the children's keyboard place (React Native's padding landed): their place is the layout's.
      [self endRide];
    } else {
      // A layout pass during the ride (the padding commit, the transcript's mounts): the carrier's model goes to the
      // target over the new layout with no animation of its own; the additive ride animation runs on over it, so the
      // children's place on screen does not change. No animation block is opened here: a pass inside someone else's
      // block moves the carrier on that same curve as the dock it compensates — UIKit's own layout pass inside the
      // keyboard's animation block, after a sheet it lifts with the keyboard has moved the dock up, takes the carrier
      // down by as much on the keyboard's curve, so the children ride only the part of the keyboard the lift leaves.
      if ([self retargetRideToLayout:laidOut]) return;
      [self applyOffset:offset animated:NO];
      return;
    }
  }
  if (_holdingRelease) {
    // The laid-out place (offset 0) moves down with the dock's padding animation; the children stay where the finger left
    // them until it reaches them, then ride it.
    CGFloat offset = std::isfinite(laidOut) ? MAX(0, _releaseHoldBottom - laidOut) : 0;
    if (offset <= 0.01) {
      _holdingRelease = NO;
      offset = 0;
    }
    [self applyOffset:offset animated:NO];
    return;
  }
  [self applyOffset:[self offsetNow] animated:NO];
}

/** The keyboard's top as drawn this frame: the tracker's presentation layer (UIKit animates the guide's constraint change on the keyboard's curve), in window points. */
- (CGFloat)presentedTop
{
  UIWindow *window = self.window;
  if (window == nil || _tracker == nil) return NAN;
  // Presentation geometry on both sides of the conversion: in the tick a padding commit moves this view, its model
  // frame has jumped while the presentation tree has not, and converting the tracker's presented frame through model
  // geometry would read off by exactly the commit's delta for that one sample.
  CALayer *presented = _tracker.layer.presentationLayer ?: _tracker.layer;
  CALayer *from = self.layer.presentationLayer ?: self.layer;
  CALayer *to = window.layer.presentationLayer ?: window.layer;
  CGRect inWindow = [from convertRect:presented.frame toLayer:to];
  return CGRectGetMinY(inWindow);
}

#pragma mark - Riding the keyboard (render server)

/**
 * Makes the layer's position animations additive (UIKit's are on current systems; one that is not — a from-to animation
 * that ignores the model — is re-expressed as the same motion relative to the model: from − to → 0). With an additive
 * ride, a layout pass may move the carrier's model under it (the padding commit's compensation) and the drawn place is
 * the new model plus the same remaining motion: nothing jumps.
 */
static void AstryxKeyboardDockMakePositionAnimationsAdditive(CALayer *layer)
{
  for (NSString *key in [layer.animationKeys copy]) {
    CAAnimation *animation = [layer animationForKey:key];
    if (![animation isKindOfClass:CABasicAnimation.class]) continue;
    CABasicAnimation *basic = (CABasicAnimation *)animation;
    if (basic.additive || ![basic.keyPath isEqualToString:@"position"] || basic.fromValue == nil || basic.byValue != nil) continue;
    CGPoint from = [basic.fromValue CGPointValue];
    CGPoint to = basic.toValue != nil ? [basic.toValue CGPointValue] : layer.position;
    CABasicAnimation *additive = [basic copy];
    additive.additive = YES;
    additive.fromValue = [NSValue valueWithCGPoint:CGPointMake(from.x - to.x, from.y - to.y)];
    additive.toValue = [NSValue valueWithCGPoint:CGPointZero];
    [layer removeAnimationForKey:key];
    [layer addAnimation:additive forKey:key];
  }
}

/**
 * A notification-driven show, hide or height change: the carrier rides to the children's keyboard place on the render
 * server with the keyboard's duration and curve. Called from will-change-frame, which UIKit posts inside the keyboard's
 * animation transaction, so the animation is committed with the keyboard's own and starts on the same frame (a
 * run-loop observer before the commit is too late: UIKit commits the keyboard's transaction first, and the composer
 * started 1–4 frames behind it, iOS 27 simulator). An interrupted change (a show reversed into a hide) rides again from
 * where the carrier is drawn (BeginFromCurrentState over the additive animation: continuous).
 */
- (void)rideKeyboardWithDuration:(NSTimeInterval)duration curve:(NSInteger)curve
{
  [self rideKeyboardWithDuration:duration curve:curve targetBottom:NAN];
}

/** As rideKeyboardWithDuration:curve:, to `targetBottom` (window points) when finite instead of the ride target. */
- (void)rideKeyboardWithDuration:(NSTimeInterval)duration curve:(NSInteger)curve targetBottom:(CGFloat)targetBottom
{
  if (!_follows || self.window == nil) {
    [self endRide];
    return;
  }
  _riding = YES;
  _rideDuration = MAX(duration, 0);
  // A pending end of an earlier ride (endRideAfter:) no longer applies, nor a dismissing release's hold.
  _rideToken += 1;
  _holdingDeparture = NO;
  _departureToken += 1;
  CGFloat laidOut = [self childrenBottomInWindowAtOffset:0];
  _rideStartTime = CACurrentMediaTime();
  _rideOnKeyboardTimeline = _rideDuration > 0;
  _releaseTime = NAN;
  CGFloat dockBottom = [self dockBottomInWindow];
  _ridePadding = std::isfinite(dockBottom) && std::isfinite(laidOut) ? dockBottom - laidOut : NAN;
  _rideTargetBottom = std::isfinite(targetBottom) ? targetBottom : AstryxKeyboardDockRideTarget(_hasSettledTop, _settledTop, _gap, _restChildrenBottom, laidOut);
  CGFloat offset = std::isfinite(_rideTargetBottom) && std::isfinite(laidOut) ? _rideTargetBottom - laidOut : 0;
  if (_trace != nil) {
    [_trace record:@"ride" values:@{@"target" : @(std::isfinite(_rideTargetBottom) ? _rideTargetBottom : -1), @"laidOut" : @(std::isfinite(laidOut) ? laidOut : -1), @"from" : @(_offset), @"offset" : @(offset), @"duration" : @(_rideDuration), @"curve" : @(curve), @"gap" : @(_gap), @"rest" : @(std::isfinite(_restChildrenBottom) ? _restChildrenBottom : -1)}];
    [_sampler stop];
    _sampler = [[AstryxKeyboardDockFrameSampler alloc] initWithTrace:_trace dock:self carrier:_carrier tracker:_tracker duration:_rideDuration + 0.4];
    _sampler.transcript = _transcriptScrollView;
  }
  if (_rideDuration <= 0) {
    [self applyOffset:offset animated:NO];
    return;
  }
  UIViewAnimationOptions options = (UIViewAnimationOptions)(curve << 16) | UIViewAnimationOptionBeginFromCurrentState | UIViewAnimationOptionAllowUserInteraction;
  [UIView animateWithDuration:_rideDuration delay:0 options:options animations:^{ [self applyOffset:offset animated:YES]; } completion:nil];
  AstryxKeyboardDockMakePositionAnimationsAdditive(_carrier.layer);
}

/**
 * A show's (or height change's) padding commit lands while the ride runs and lays the children out higher above the
 * keyboard than the gap learned so far — the accessory keeps space between its content and the keyboard in that padding
 * (KeyboardAccessoryView's `keyboardGap`) and this is the dock's first keyboard, so no settled layout has taught it the
 * gap yet: the ride's target becomes the layout's keyboard place (the gap is learned now), and the children reach it over
 * the rest of the keyboard's animation, on the ride's own curve — an additive animation of the difference beside the
 * ride's, so nothing jumps in this commit — instead of riding to the keyboard's top and easing up after it arrived
 * (endRideAfter:). Only the dock's own padding retargets: a dock UIKit moves (a sheet it lifts with the keyboard) moves its
 * children with it and keeps the ride's compensation. Returns whether it retargeted.
 */
- (BOOL)retargetRideToLayout:(CGFloat)laidOut
{
  if (!_animating || !_hasSettledTop || !std::isfinite(_settledTop) || !std::isfinite(laidOut) || !std::isfinite(_rideTargetBottom)) return NO;
  if (laidOut >= _rideTargetBottom - 1) return NO;
  CGFloat dockBottom = [self dockBottomInWindow];
  if (!std::isfinite(dockBottom) || !std::isfinite(_ridePadding) || (dockBottom - laidOut) - _ridePadding <= 1) return NO;
  CGFloat gap = _settledTop - laidOut;
  if (gap <= _gap + 1) return NO;
  CGFloat target = AstryxKeyboardDockRideTarget(YES, _settledTop, gap, _restChildrenBottom, laidOut);
  if (!std::isfinite(target) || target >= _rideTargetBottom - 1) return NO;
  CGFloat kept = _rideTargetBottom - laidOut;
  CGFloat offset = target - laidOut;
  NSTimeInterval remaining = _rideStartTime + _rideDuration - CACurrentMediaTime();
  if (_trace != nil) [_trace record:@"retarget" values:@{@"target" : @(target), @"from" : @(_rideTargetBottom), @"laidOut" : @(laidOut), @"gap" : @(gap), @"learned" : @(_gap), @"remaining" : @(remaining)}];
  _gap = gap;
  _rideTargetBottom = target;
  // The model goes to the new place now; the ride's additive animation runs on over it, and a second additive animation
  // carries the difference from where the children are drawn to zero over what is left of the keyboard's change.
  CAAnimation *ride = [_carrier.layer animationForKey:@"position"];
  [UIView performWithoutAnimation:^{ [self applyOffset:offset animated:NO]; }];
  if (remaining < 1.0 / 60) return YES;
  CABasicAnimation *difference = [CABasicAnimation animationWithKeyPath:@"position"];
  difference.additive = YES;
  difference.fromValue = [NSValue valueWithCGPoint:CGPointMake(0, kept - offset)];
  difference.toValue = [NSValue valueWithCGPoint:CGPointZero];
  difference.duration = remaining;
  difference.timingFunction = ride.timingFunction ?: [CAMediaTimingFunction functionWithName:kCAMediaTimingFunctionEaseOut];
  [_carrier.layer addAnimation:difference forKey:@"astryx.keyboardDock.retarget"];
  return YES;
}

/**
 * The longest position or bounds animation UIKit put on the tracker for the keyboard layout guide's last change (its
 * duration, a spring's settling duration), or 0 when the guide moved with no animation. UIKit solves the guide before it
 * posts will-change-frame, so a release's guide animation (if any) is already on the tracker's layer then.
 */
static NSTimeInterval AstryxKeyboardDockGuideAnimationDuration(CALayer *layer)
{
  NSTimeInterval longest = 0;
  for (NSString *key in layer.animationKeys) {
    CAAnimation *animation = [layer animationForKey:key];
    if (![animation isKindOfClass:CAPropertyAnimation.class]) continue;
    NSString *path = ((CAPropertyAnimation *)animation).keyPath;
    if (![path hasPrefix:@"position"] && ![path hasPrefix:@"bounds"]) continue;
    NSTimeInterval duration = [animation isKindOfClass:CASpringAnimation.class] ? ((CASpringAnimation *)animation).settlingDuration : animation.duration;
    if (std::isfinite(duration)) longest = MAX(longest, duration);
  }
  return longest;
}

/**
 * A released interactive drag: the children go to their keyboard place (the keyboard back up) or their rest (going) —
 * AstryxKeyboardDockRideTarget, as a ride — on the keyboard layout guide's own timing: with UIKit's animation of the
 * guide when it animated the change (its duration, the notification's curve), at once when it did not (iOS 26.2: a
 * composer laid out on the guide lands in the release's first frame, either way), so the children are where UIKit's own
 * guide-following views are on every frame. Like a ride, later layout passes keep the children on that place through the
 * padding's commit, and did-change-frame ends it once the layout is there.
 */
- (void)followReleaseWithCurve:(NSInteger)curve
{
  if (!_follows || self.window == nil) {
    [self endRide];
    return;
  }
  NSTimeInterval guideDuration = AstryxKeyboardDockGuideAnimationDuration(_tracker.layer);
  _riding = YES;
  _rideOnKeyboardTimeline = NO;
  _releaseTime = CACurrentMediaTime();
  _rideDuration = guideDuration;
  _rideToken += 1;
  _departureToken += 1;
  CGFloat laidOut = [self childrenBottomInWindowAtOffset:0];
  CGFloat drawn = [self childrenBottomInWindowAtOffset:_offset];
  // A dismissal whose guide lands at once: the keyboard stays on the screen until UIKit has resigned the text input and
  // posts the hide's own notifications (traced: ~36 ms later, the keyboard gone in that transaction), so the children
  // hold where the finger left them — on the keyboard's drawn top — and land with the keyboard (landDeparture:).
  _holdingDeparture = guideDuration <= 0 && !_hasSettledTop && std::isfinite(drawn) && std::isfinite(laidOut);
  _rideTargetBottom = _holdingDeparture ? drawn : AstryxKeyboardDockRideTarget(_hasSettledTop, _settledTop, _gap, _restChildrenBottom, laidOut);
  CGFloat offset = std::isfinite(_rideTargetBottom) && std::isfinite(laidOut) ? _rideTargetBottom - laidOut : 0;
  if (_trace != nil) {
    [_trace record:@"release" values:@{@"target" : @(std::isfinite(_rideTargetBottom) ? _rideTargetBottom : -1), @"laidOut" : @(std::isfinite(laidOut) ? laidOut : -1), @"from" : @(_offset), @"offset" : @(offset), @"guideDuration" : @(guideDuration), @"docked" : @(_hasSettledTop), @"holds" : @(_holdingDeparture)}];
    [_sampler stop];
    _sampler = [[AstryxKeyboardDockFrameSampler alloc] initWithTrace:_trace dock:self carrier:_carrier tracker:_tracker duration:guideDuration + 1.2];
    _sampler.transcript = _transcriptScrollView;
  }
  if (_holdingDeparture) {
    [UIView performWithoutAnimation:^{ [self applyOffset:offset animated:NO]; }];
    // Bounded: a keyboard that never says it left (no hide notification) still lets the children go a moment later.
    [self landDepartureAfter:0.5];
    return;
  }
  if (guideDuration <= 0) {
    // No guide animation: the children land with the guide, in this transaction, whatever block the notification is in.
    [UIView performWithoutAnimation:^{ [self applyOffset:offset animated:NO]; }];
    return;
  }
  UIViewAnimationOptions options = (UIViewAnimationOptions)(curve << 16) | UIViewAnimationOptionBeginFromCurrentState | UIViewAnimationOptionAllowUserInteraction;
  [UIView animateWithDuration:guideDuration delay:0 options:options animations:^{ [self applyOffset:offset animated:YES]; } completion:nil];
  AstryxKeyboardDockMakePositionAnimationsAdditive(_carrier.layer);
}

/**
 * The keyboard leaves after a dismissing release (the hide's own will-change-frame or did-change-frame): the held
 * children go from the keyboard's drawn top to their rest now, un-animated, in the transaction that takes the keyboard
 * off the screen; the transcript's inset and offset follow in the same pass (applyOffset). Later layout passes keep that
 * place through the padding's commit (the ride), and the ride ends once the layout is there.
 */
- (void)landDeparture:(NSString *)reason
{
  if (!_holdingDeparture) return;
  _holdingDeparture = NO;
  _departureToken += 1;
  if (!_riding || !_follows || self.window == nil) return;
  CGFloat laidOut = [self childrenBottomInWindowAtOffset:0];
  _rideTargetBottom = AstryxKeyboardDockRideTarget(NO, NAN, _gap, _restChildrenBottom, laidOut);
  CGFloat offset = std::isfinite(_rideTargetBottom) && std::isfinite(laidOut) ? _rideTargetBottom - laidOut : 0;
  if (_trace != nil) [_trace record:@"departure" values:@{@"reason" : reason, @"target" : @(std::isfinite(_rideTargetBottom) ? _rideTargetBottom : -1), @"laidOut" : @(std::isfinite(laidOut) ? laidOut : -1), @"from" : @(_offset), @"offset" : @(offset)}];
  [UIView performWithoutAnimation:^{ [self applyOffset:offset animated:NO]; }];
}

/** Lands a dismissing release's hold `delay` seconds from now if no hide notification has: a short ease to the rest. */
- (void)landDepartureAfter:(NSTimeInterval)delay
{
  NSUInteger token = _departureToken;
  __weak __typeof(self) weakSelf = self;
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(delay * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
    __strong __typeof(weakSelf) strongSelf = weakSelf;
    if (strongSelf == nil || !strongSelf->_holdingDeparture || token != strongSelf->_departureToken) return;
    strongSelf->_holdingDeparture = NO;
    strongSelf->_departureToken += 1;
    if (!strongSelf->_riding || !strongSelf->_follows || strongSelf.window == nil) return;
    CGFloat laidOut = [strongSelf childrenBottomInWindowAtOffset:0];
    strongSelf->_rideTargetBottom = AstryxKeyboardDockRideTarget(NO, NAN, strongSelf->_gap, strongSelf->_restChildrenBottom, laidOut);
    CGFloat offset = std::isfinite(strongSelf->_rideTargetBottom) && std::isfinite(laidOut) ? strongSelf->_rideTargetBottom - laidOut : 0;
    if (strongSelf->_trace != nil) [strongSelf->_trace record:@"departure" values:@{@"reason" : @"timeout", @"offset" : @(offset)}];
    [UIView animateWithDuration:0.15 delay:0 options:UIViewAnimationOptionCurveEaseOut animations:^{ [strongSelf applyOffset:offset animated:YES]; } completion:nil];
  });
}

/** The ride is over: the carrier's place is the layout's again (the caller places it). */
- (void)endRide
{
  _riding = NO;
  _rideOnKeyboardTimeline = NO;
  _rideTargetBottom = NAN;
  _rideToken += 1;
  _holdingDeparture = NO;
  _departureToken += 1;
  // The keyboard and the dock are where the ride left them: the dock's place a later drift is measured from.
  if (_hasSettledTop) _settledDockBottom = [self dockBottomInWindow];
}

/**
 * Bounds a ride after did-change-frame: a layout that never reaches the children's keyboard place (the first show on a
 * mount, whose gap is not learned yet; a padding that never came) ends the ride a moment later, easing the children to
 * the layout's place and learning the gap it leaves.
 */
- (void)endRideAfter:(NSTimeInterval)delay
{
  NSUInteger token = _rideToken;
  __weak __typeof(self) weakSelf = self;
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(delay * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
    __strong __typeof(weakSelf) strongSelf = weakSelf;
    if (strongSelf == nil || token != strongSelf->_rideToken || !strongSelf->_riding) return;
    CGFloat laidOut = [strongSelf childrenBottomInWindowAtOffset:0];
    [strongSelf endRide];
    if (strongSelf->_hasSettledTop && std::isfinite(strongSelf->_settledTop) && std::isfinite(laidOut)) strongSelf->_gap = MAX(0, strongSelf->_settledTop - laidOut);
    if (strongSelf->_trace != nil) [strongSelf->_trace record:@"ride-ended" values:@{@"offset" : @(strongSelf->_offset), @"gap" : @(strongSelf->_gap)}];
    [UIView animateWithDuration:0.15 delay:0 options:UIViewAnimationOptionCurveEaseOut animations:^{ [strongSelf applyOffset:0 animated:YES]; } completion:nil];
  });
}

/** The children's top edge in window points were the carrier at `offset` (NaN off-window): the composer's top. */
- (CGFloat)childrenTopInWindowAtOffset:(CGFloat)offset
{
  if (self.window == nil) return NAN;
  CGFloat childTop = CGFLOAT_MAX;
  for (UIView *child in _carrier.subviews) childTop = MIN(childTop, CGRectGetMinY(child.frame));
  if (childTop == CGFLOAT_MAX) childTop = 0;
  return [self convertPoint:CGPointMake(0, offset + childTop) toView:nil].y;
}

/** The children's bottom edge in window points were the carrier at `offset` (NaN off-window). */
- (CGFloat)childrenBottomInWindowAtOffset:(CGFloat)offset
{
  if (self.window == nil) return NAN;
  CGFloat childBottom = 0;
  for (UIView *child in _carrier.subviews) childBottom = MAX(childBottom, CGRectGetMaxY(child.frame));
  return [self convertPoint:CGPointMake(0, offset + childBottom) toView:nil].y;
}

/**
 * The keyboard's top as drawn, for the drag rule: the guide's PRESENTED top. An interactive drag moves the guide's
 * model and presentation together, frame by frame with the finger; a notification-driven change (a hide) sets the
 * guide's model to its end at once — before the notification is even posted, so a layout pass in between would read
 * the whole keyboard height as a drag and drop the children — while the presentation stays where the keyboard is.
 */
- (CGFloat)currentTop
{
  if (self.window == nil) return NAN;
  CGFloat presented = [self presentedTop];
  return std::isfinite(presented) ? presented : [self convertPoint:_tracker.frame.origin toView:nil].y;
}

/**
 * The keyboard's top as THIS layout pass will put it on screen, for the drag rule (window points): the keyboard layout
 * guide's model top (AstryxKeyboardDockFollowTop). UIKit moves the guide's model with the finger and lays the dock out
 * before it commits, so the presentation still holds the previous frame's top: following it left the children one
 * frame behind the keyboard on every step of an interactive drag (the composer 4–20 pt off the keyboard during a hold;
 * the last step of a return — the keyboard back at its settled top while the finger is still down — never applied
 * until the release, so the keyboard covered the composer by up to 8 pt for 2–3 frames after a cancel). The
 * carrier's model is set in this same pass, so it lands in the same commit as the guide; inside a UIKit animation
 * block it inherits the guide's own animation. The presented top stands in only where the model is not this frame's
 * keyboard (AstryxKeyboardDockFollowTop: a guide animated on its own, a hide solved before its notification).
 */
- (CGFloat)followTop
{
  if (self.window == nil || _tracker == nil) return NAN;
  CGFloat modelTop = NAN;
  CGFloat restTop = NAN;
  if (![self readGuideTop:&modelTop restTop:&restTop]) return [self currentTop];
  BOOL animatesOnItsOwn = AstryxKeyboardDockGuideAnimationDuration(_tracker.layer) > 0 && UIView.inheritedAnimationDuration <= 0;
  // With no keyboard the guide rests at the dock's own bottom safe area — or at the window's bottom when the dock sits
  // below it: a sheet dragged down carries the dock off the screen while the hidden keyboard's top is the window's
  // bottom (iOS 26.2 drag-close: the guide's model at 874 before the hide's notification, the dock's rest at ~1310).
  restTop = MIN(restTop, CGRectGetHeight(self.window.bounds));
  return AstryxKeyboardDockFollowTop(modelTop, [self presentedTop], restTop, animatesOnItsOwn);
}

- (CGFloat)offsetNow
{
  return AstryxKeyboardDockFollowOffset(_follows, _animating, _hasSettledTop, _settledTop, [self followTop], [self dockDrift]);
}

/** The dock's bottom edge in window points (model geometry: what the layout pass sees; NaN off-window). */
- (CGFloat)dockBottomInWindow
{
  if (self.window == nil) return NAN;
  return [self convertPoint:CGPointMake(0, CGRectGetHeight(self.bounds)) toView:nil].y;
}

/**
 * How far the dock's bottom edge sits below where it was when the keyboard settled (0 when unknown, never negative): a
 * form sheet dragged down by its content (the Social comments sheet) carries the dock down while the keyboard stays.
 * The dock's own padding changes grow it upward from a bottom that stays put, so they are no drift.
 */
- (CGFloat)dockDrift
{
  if (!_hasSettledTop || !std::isfinite(_settledDockBottom)) return 0;
  CGFloat bottom = [self dockBottomInWindow];
  return std::isfinite(bottom) ? MAX(0, bottom - _settledDockBottom) : 0;
}

- (void)applyOffset:(CGFloat)offset animated:(BOOL)animated
{
  CGRect bounds = self.bounds;
  CGRect frame = CGRectMake(0, offset, bounds.size.width, bounds.size.height);
  BOOL moved = std::fabs(offset - _offset) > 0.01 || !CGRectEqualToRect(_carrier.frame, frame);
  _offset = offset;
  _carrier.frame = frame;
  [self updateTranscript];
  if (_trace != nil && (moved || animated)) {
    CGFloat currentTop = [self currentTop];
    CGFloat modelTop = [self convertPoint:_tracker.frame.origin toView:nil].y;
    CGRect dockInWindow = [self convertRect:self.bounds toView:nil];
    // The children's bottom edge in window points: where the composer ends (the carrier spans the whole dock).
    CGFloat contentBottom = -1;
    for (UIView *child in _carrier.subviews) contentBottom = MAX(contentBottom, CGRectGetMaxY([child convertRect:child.bounds toView:nil]));
    [_trace record:animated ? @"animate" : @"layout"
            values:@{
              @"currentTop" : @(std::isfinite(currentTop) ? currentTop : -1),
              @"modelTop" : @(std::isfinite(modelTop) ? modelTop : -1),
              @"settledTop" : @(_hasSettledTop ? _settledTop : -1),
              @"offset" : @(offset),
              @"dockBottom" : @(CGRectGetMaxY(dockInWindow)),
              @"contentBottom" : @(contentBottom),
              @"animating" : @(_animating),
              @"follows" : @(_follows),
              @"drift" : @([self dockDrift]),
            }];
  }
}

#pragma mark - Keyboard notifications

/** The notification's end frame in this view's window, and the window's height (nil when there is no window). */
- (BOOL)readEndFrame:(NSNotification *)notification into:(CGRect *)endFrame windowHeight:(CGFloat *)windowHeight
{
  UIWindow *window = self.window;
  NSValue *value = notification.userInfo[UIKeyboardFrameEndUserInfoKey];
  if (window == nil || value == nil) return NO;
  *endFrame = [window convertRect:value.CGRectValue fromWindow:nil];
  *windowHeight = window.bounds.size.height;
  return YES;
}

- (void)keyboardWillChangeFrame:(NSNotification *)notification
{
  CGRect endFrame = CGRectZero;
  CGFloat windowHeight = 0;
  if (![self readEndFrame:notification into:&endFrame windowHeight:&windowHeight]) return;
  BOOL docked = AstryxKeyboardDockIsDocked(endFrame, windowHeight);
  CGFloat laidOutNow = [self childrenBottomInWindowAtOffset:0];
  if (!_hasSettledTop && !_animating && !_riding && _offset == 0 && std::isfinite(laidOutNow)) {
    // A change starting from no keyboard: the children's current laid-out bottom IS their rest (the layout may have
    // changed since the last hidden layout recorded it: a sheet grown, a footer re-padded).
    _restChildrenBottom = laidOutNow;
  }
  // A drag released: the carrier sits below its place with no ride running (a ride's own offset is no drag's).
  BOOL dragReleased = _offset > 0.01 && !_riding;
  // How far the dock has drifted down with a sheet since the keyboard settled (measured before the settled state below
  // is replaced): a hide now is a drag-close's.
  CGFloat driftAtWill = [self dockDrift];
  // Where the children are drawn now (model geometry: the drag rule's last place).
  CGFloat drawnBottom = [self childrenBottomInWindowAtOffset:_offset];
  _hasSettledTop = docked;
  _settledTop = docked ? CGRectGetMinY(endFrame) : NAN;
  _settledFromGuide = NO;
  _settledDockBottom = [self dockBottomInWindow];
  NSTimeInterval duration = [notification.userInfo[UIKeyboardAnimationDurationUserInfoKey] doubleValue];
  _animating = duration > 0;
  if (_trace != nil) {
    [_trace record:@"will" values:@{@"endTop" : @(CGRectGetMinY(endFrame)), @"docked" : @(docked), @"duration" : @(duration), @"offset" : @(_offset)}];
  }
  NSInteger curve = [notification.userInfo[UIKeyboardAnimationCurveUserInfoKey] integerValue];
  if (docked) _sheetHide = NO;
  if (_holdingDeparture) {
    if (!docked) {
      // A dismissing release's hold, and the hide's own notification: UIKit posts it once it has resigned the text input,
      // inside the transaction that takes the keyboard away — the children land at their rest in it (never on this
      // notification's duration: the keyboard does not animate out).
      [self landDeparture:@"will"];
      [self setNeedsLayout];
      [self emitChange:endFrame windowHeight:windowHeight docked:docked settled:NO];
      return;
    }
    // The keyboard comes back during the hold: the ride below takes the children from where they are drawn.
    _holdingDeparture = NO;
    _departureToken += 1;
  }
  BOOL sheetHide = !docked && _follows && (_sheetHide || (driftAtWill > 1 && !_riding && !_holdingRelease));
  if (sheetHide) {
    // A drag-close: the keyboard hides while the sheet the finger dragged carries the dock away. The children stay where
    // they are drawn (on the keyboard's top, AstryxKeyboardDockFollowOffset) — never lower than their rest — while the
    // keyboard leaves below them, so the keyboard never covers them; the sheet's own dismissal takes them off with it.
    // The ride is the hold: its compensation keeps that place through the padding's commit and the sheet's moves.
    BOOL again = _sheetHide;
    _sheetHide = YES;
    _holdingRelease = NO;
    if (!again || !_riding) {
      CGFloat rest = std::isfinite(_restChildrenBottom) ? _restChildrenBottom : drawnBottom;
      CGFloat target = std::isfinite(drawnBottom) ? MIN(rest, drawnBottom) : rest;
      if (_trace != nil) [_trace record:@"sheet-hide" values:@{@"drift" : @(driftAtWill), @"drawn" : @(std::isfinite(drawnBottom) ? drawnBottom : -1), @"target" : @(std::isfinite(target) ? target : -1)}];
      [self rideKeyboardWithDuration:duration curve:curve targetBottom:target];
    } else if (_trace != nil) {
      [_trace record:@"sheet-hide-kept" values:@{@"offset" : @(_offset)}];
    }
    [self setNeedsLayout];
  } else if (dragReleased && !docked && !std::isfinite(_restChildrenBottom)) {
    // A drag released and the keyboard dismisses, with no rest known yet (the dock mounted with the keyboard up): there
    // is no place to ride to, so the children hold where the finger left them and the offset shrinks per layout frame as
    // the laid-out place reaches them (layoutSubviews); never up, never behind; bounded by the keyboard's animation.
    if (_trace != nil) {
      [_sampler stop];
      _sampler = [[AstryxKeyboardDockFrameSampler alloc] initWithTrace:_trace dock:self carrier:_carrier tracker:_tracker duration:MAX(duration, 0) + 0.4];
      _sampler.transcript = _transcriptScrollView;
    }
    _holdingRelease = YES;
    _releaseTime = CACurrentMediaTime();
    _releaseHoldBottom = [self childrenBottomInWindowAtOffset:_offset];
    if (_trace != nil) [_trace record:@"hold" values:@{@"holdBottom" : @(_releaseHoldBottom), @"offset" : @(_offset)}];
    [self setNeedsLayout];
    [self endHoldAfter:MAX(duration, 0) + 0.05];
  } else if (dragReleased) {
    // An interactive drag released (the keyboard coming back up, or going): the children go where UIKit puts the keyboard
    // layout guide, in the same transaction and on the same timing (followReleaseWithCurve:), not on the notification's
    // duration — UIKit's release motion is its own: on iOS 26.2 the guide lands at once and the keyboard settles back in
    // ~0.14 s or leaves within ~0.06 s, while the notification says 0.38 s (an earlier ride on it left the keyboard over the
    // composer for 5–12 frames on a return and the composer floating 4–13 frames after a dismissal). A dismissal whose
    // guide lands at once holds the children on the keyboard until the keyboard itself leaves (landDeparture:).
    _holdingRelease = NO;
    [self followReleaseWithCurve:curve];
    [self setNeedsLayout];
  } else {
    // A show, hide or height change: the children ride the keyboard on the render server, with its duration and curve,
    // in its own transaction, from where they are drawn (rideKeyboardWithDuration:curve:; the padding's one commit is
    // compensated).
    _holdingRelease = NO;
    [self rideKeyboardWithDuration:duration curve:curve];
    // UIKit's layout pass inside the keyboard's block lays the dock out after a sheet it lifts has moved
    // (layoutSubviews, the ride's compensation on the keyboard's curve).
    [self setNeedsLayout];
  }
  [self emitChange:endFrame windowHeight:windowHeight docked:docked settled:NO];
}

- (void)didMoveToWindow
{
  [super didMoveToWindow];
  // Another window or none: whatever the last lookup missed may be there now.
  _transcriptMissed = NO;
  if (self.window == nil) {
    // Off-window (a covered screen UIKit took out of the window, a dismissed sheet): no keyboard geometry applies; the
    // next notification on-window settles it again.
    _animating = NO;
    _hasSettledTop = NO;
    _settledTop = NAN;
    _settledFromGuide = NO;
    _holdingRelease = NO;
    _sheetHide = NO;
    [self endRide];
    [self applyOffset:0 animated:NO];
    // The transcript keeps no inset of ours while the dock is off-window (a dismissed screen's list, if it outlives it).
    [self applyTranscriptInsetTo:_transcriptScrollView inset:0];
    _transcriptInset = 0;
    // No side-inset motion survives leaving the window: the children are at their layout.
    [_sideAnimator discardCapture];
    [_sideAnimator removeAllAnimations];
    [self endSideHoldListening];
    if (_touchWatcher.view != nil) [_touchWatcher.view removeGestureRecognizer:_touchWatcher];
    _releaseTime = NAN;
  } else {
    [self setNeedsLayout];
    // A dock mounted while a keyboard is already up (a screen pushed, a sheet opened, with the keyboard showing) hears
    // no notification for it: the keyboard layout guide knows — its top above the safe-area bottom is a docked keyboard —
    // so the change is reported now, settled, from the guide (the padding needs no notification to be right).
    [self emitChangeFromGuideIfKeyboardUp];
  }
}

/**
 * The transition the dock's controller is in, if any: its nearest view controller's coordinator (UIKit answers for the
 * controller, its ancestors and a presentation it is part of), or the one of a controller it presents or that presents it.
 */
static id<UIViewControllerTransitionCoordinator> AstryxKeyboardDockControllerTransition(UIViewController *controller)
{
  return controller.transitionCoordinator ?: controller.presentedViewController.transitionCoordinator ?: controller.presentingViewController.transitionCoordinator;
}

// Stops at the first view controller (a boundary is a controller: never crossed); reads coordinators only, presents nothing.
static id<UIViewControllerTransitionCoordinator> AstryxKeyboardDockTransition(UIView *view)
{
  for (UIResponder *responder = view; responder != nil; responder = responder.nextResponder) {
    if ([responder isKindOfClass:UIViewController.class]) return AstryxKeyboardDockControllerTransition((UIViewController *)responder);
  }
  return nil;
}

/** The keyboard layout guide's top (model) and its no-keyboard rest, this view's bottom safe area, in window points. */
- (BOOL)readGuideTop:(CGFloat *)guideTop restTop:(CGFloat *)restTop
{
  if (self.window == nil || _tracker == nil) return NO;
  *guideTop = [self convertPoint:_tracker.frame.origin toView:nil].y;
  // With no keyboard the guide rests at THIS view's bottom safe area — not the window's: a dock in a centred iPad form
  // sheet rests far above the window's bottom, and comparing with the window would report a phantom keyboard there.
  // A keyboard covering the view puts the guide's top above the view's own rest.
  *restTop = [self convertPoint:CGPointMake(0, CGRectGetHeight(self.bounds) - self.safeAreaInsets.bottom) toView:nil].y;
  return std::isfinite(*guideTop) && std::isfinite(*restTop);
}

- (void)emitChangeFromGuideIfKeyboardUp
{
  UIWindow *window = self.window;
  if (window == nil || _tracker == nil) return;
  // A keyboard notification's animation settles the dock itself.
  if (_animating) return;
  // While the dock's controller is in a transition (a UIKit sheet presenting it: BottomSheet's native footer) the guide
  // is solved against a view still moving in and can read far above the dock's rest with no keyboard at all — a phantom
  // keyboard that pushed the footer ~190 pt below the screen (iOS 26.2, fit detents, about half of cold first opens).
  // Ask again once the transition has finished, on the settled layout.
  id<UIViewControllerTransitionCoordinator> transition = AstryxKeyboardDockTransition(self);
  if (transition != nil) {
    if (_guideCheckDeferred) return;
    _guideCheckDeferred = YES;
    __weak __typeof(self) weakSelf = self;
    [transition animateAlongsideTransition:nil completion:^(id<UIViewControllerTransitionCoordinatorContext> context) {
      // The completion runs inside UIKit's transition teardown: the next turn reads the settled layout.
      dispatch_async(dispatch_get_main_queue(), ^{
        __strong __typeof(weakSelf) strongSelf = weakSelf;
        if (strongSelf == nil) return;
        strongSelf->_guideCheckDeferred = NO;
        [strongSelf emitChangeFromGuideIfKeyboardUp];
      });
    }];
    return;
  }
  [self layoutIfNeeded];
  CGFloat guideTop = NAN;
  CGFloat restTop = NAN;
  if (![self readGuideTop:&guideTop restTop:&restTop]) return;
  CGFloat windowHeight = CGRectGetHeight(window.bounds);
  if (!(guideTop > 0) || guideTop >= restTop - 0.5) return;
  CGRect endFrame = CGRectMake(0, guideTop, CGRectGetWidth(window.bounds), windowHeight - guideTop);
  _hasSettledTop = YES;
  _settledTop = guideTop;
  _settledFromGuide = YES;
  _settledDockBottom = [self dockBottomInWindow];
  _guideReports += 1;
  [self emitChange:endFrame windowHeight:windowHeight docked:YES settled:YES];
}

/**
 * A settled top the guide reported (no keyboard notification since) whose guide is back at the dock's rest was no
 * keyboard, or one that left without a word: dropped, with a settled no-keyboard change so the padding goes too.
 */
- (void)dropGuideReportIfGuideAtRest
{
  if (!_settledFromGuide || !_hasSettledTop || _animating) return;
  CGFloat guideTop = NAN;
  CGFloat restTop = NAN;
  if (![self readGuideTop:&guideTop restTop:&restTop]) return;
  if (guideTop < restTop - 0.5) return;
  _hasSettledTop = NO;
  _settledTop = NAN;
  _settledFromGuide = NO;
  if (_trace != nil) [_trace record:@"guide-at-rest" values:@{@"guideTop" : @(guideTop), @"restTop" : @(restTop)}];
  UIWindow *window = self.window;
  [self emitChange:CGRectZero windowHeight:CGRectGetHeight(window.bounds) docked:NO settled:YES];
}

- (void)keyboardDidChangeFrame:(NSNotification *)notification
{
  // The animation is over whatever the window: an off-window dock never keeps a suspended state.
  _animating = NO;
  CGRect endFrame = CGRectZero;
  CGFloat windowHeight = 0;
  if (![self readEndFrame:notification into:&endFrame windowHeight:&windowHeight]) return;
  BOOL docked = AstryxKeyboardDockIsDocked(endFrame, windowHeight);
  _hasSettledTop = docked;
  _settledTop = docked ? CGRectGetMinY(endFrame) : NAN;
  _settledFromGuide = NO;
  _settledDockBottom = [self dockBottomInWindow];
  if (_trace != nil) [_trace record:@"did" values:@{@"endTop" : @(CGRectGetMinY(endFrame)), @"docked" : @(docked), @"offset" : @(_offset)}];
  // A dismissing release's hold that heard no second will-change-frame: the keyboard's change is over, it has left.
  if (_holdingDeparture && !docked) [self landDeparture:@"did"];
  if (_riding && _follows) {
    // The layout may not be at the children's place yet (React Native's padding lands when JavaScript commits it, in
    // one commit, possibly after the keyboard has arrived): the children stay on their keyboard place — `gap` above a
    // docked keyboard, the rest after a hide — until the layout reaches it (layoutSubviews ends the ride), bounded a
    // moment later.
    CGFloat laidOut = [self childrenBottomInWindowAtOffset:0];
    BOOL reached = !std::isfinite(laidOut) || !std::isfinite(_rideTargetBottom) || std::fabs(_rideTargetBottom - laidOut) <= 1;
    _lastLaidOutBottom = std::isfinite(laidOut) ? laidOut : _lastLaidOutBottom;
    if (reached) {
      [self endRide];
    } else {
      [self endRideAfter:MAX(_rideDuration, 0.25) + 0.1];
    }
  } else {
    [self endRide];
  }
  [self setNeedsLayout];
  [self emitChange:endFrame windowHeight:windowHeight docked:docked settled:YES];
}

/** Ends a dismissing release's hold `delay` seconds from now if the layout has not released it by then: a short ease to the laid-out place. */
- (void)endHoldAfter:(NSTimeInterval)delay
{
  __weak AstryxKeyboardDockSurfaceView *weakSelf = self;
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(delay * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
    AstryxKeyboardDockSurfaceView *strongSelf = weakSelf;
    if (strongSelf == nil || !strongSelf->_holdingRelease) return;
    strongSelf->_holdingRelease = NO;
    if (strongSelf->_trace != nil) [strongSelf->_trace record:@"hold-ended" values:@{@"offset" : @(strongSelf->_offset)}];
    [UIView animateWithDuration:0.15 delay:0 options:UIViewAnimationOptionCurveEaseOut animations:^{ [strongSelf applyOffset:0 animated:YES]; } completion:nil];
  });
}

- (void)emitChange:(CGRect)endFrame windowHeight:(CGFloat)windowHeight docked:(BOOL)docked settled:(BOOL)settled
{
  if (self.eventSink == nil) return;
  CGRect dockInWindow = [self convertRect:self.bounds toView:nil];
  double height = docked ? windowHeight - CGRectGetMinY(endFrame) : 0;
  double overlap = docked ? MAX(0, CGRectGetMaxY(dockInWindow) - CGRectGetMinY(endFrame)) : 0;
  [self.eventSink onKeyboardDockChange:height overlap:overlap settled:settled];
}

#pragma mark - The engine's commits (the trace's mount count, side insets)

- (void)engineWillMountSideInsetChange
{
  // `animatesSideInsets`: this commit changes the dock's own left/right padding — capture the subtree's geometry before
  // it is mounted.
  if (!_animatesSideInsets || _sideAnimator == nil || self.window == nil) return;
  [_sideAnimator captureLayersUnder:_carrier.layer];
}

/** Whether a finger is on the transcript the dock rides with (its pan recognizer began and has not ended). */
- (BOOL)transcriptTouchIsDown
{
  if (_touchDownOverride != nil) return _touchDownOverride.boolValue;
  UIScrollView *transcript = _transcriptScrollView;
  if (transcript == nil) return NO;
  if (_touchWatcher.view == transcript && _touchWatcher.touchCount > 0) return YES;
  UIPanGestureRecognizer *pan = transcript.panGestureRecognizer;
  return transcript.isTracking || (pan != nil && (pan.state == UIGestureRecognizerStateBegan || pan.state == UIGestureRecognizerStateChanged));
}

/** Puts the finger counter on the transcript (and only there) while side insets animate; takes it off otherwise. */
- (void)updateTouchWatcher
{
  UIScrollView *transcript = _animatesSideInsets ? _transcriptScrollView : nil;
  if (_touchWatcher.view == transcript && (transcript == nil || _touchWatcher != nil)) return;
  if (_touchWatcher.view != nil) [_touchWatcher.view removeGestureRecognizer:_touchWatcher];
  if (transcript == nil) return;
  if (_touchWatcher == nil) {
    _touchWatcher = [[AstryxDockTouchWatcher alloc] initWithTarget:nil action:nil];
    __weak __typeof(self) weakSelf = self;
    _touchWatcher.onAllTouchesEnded = ^{
      __strong __typeof(weakSelf) strongSelf = weakSelf;
      if (strongSelf != nil && strongSelf->_sideAnimator.isHolding) [strongSelf releaseSideHold:@"touch-up"];
    };
  }
  [transcript addGestureRecognizer:_touchWatcher];
}

/** Listens for the touch-up that releases a held side-inset change (bounded: a hold never outlives a few seconds). */
- (void)beginSideHold
{
  _sideHoldToken += 1;
  UIPanGestureRecognizer *pan = _touchDownOverride != nil ? nil : _transcriptScrollView.panGestureRecognizer;
  if (pan != nil && _sideHoldPan != pan) {
    [_sideHoldPan removeTarget:self action:@selector(sideHoldPanChanged:)];
    [pan addTarget:self action:@selector(sideHoldPanChanged:)];
    _sideHoldPan = pan;
  }
  NSUInteger token = _sideHoldToken;
  __weak __typeof(self) weakSelf = self;
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(10 * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
    __strong __typeof(weakSelf) strongSelf = weakSelf;
    if (strongSelf != nil && token == strongSelf->_sideHoldToken) [strongSelf releaseSideHold:@"timeout"];
  });
}

- (void)sideHoldPanChanged:(UIPanGestureRecognizer *)pan
{
  if (pan.state == UIGestureRecognizerStateEnded || pan.state == UIGestureRecognizerStateCancelled || pan.state == UIGestureRecognizerStateFailed) [self releaseSideHold:@"touch-up"];
}

/** The touch-up: the held side-inset change runs Messages' spring from now. */
- (void)releaseSideHold:(NSString *)reason
{
  _sideHoldToken += 1;
  [_sideHoldPan removeTarget:self action:@selector(sideHoldPanChanged:)];
  _sideHoldPan = nil;
  NSUInteger layers = [_sideAnimator releaseHoldWithTiming:AstryxDockSideSpring()];
  _lastSideTiming = reason;
  if (_trace != nil) [_trace record:@"side-release" values:@{@"reason" : reason, @"layers" : @(layers)}];
}

/** Whether Reduce Motion is on (a test may pin it). */
- (BOOL)reducesMotion
{
  return _reduceMotionOverride != nil ? _reduceMotionOverride.boolValue : UIAccessibilityIsReduceMotionEnabled();
}

/**
 * The captured side-inset commit is mounted: its geometry changes animate on the timeline Messages uses (see the ivars).
 * The keyboard's: the ride's own animation (UIKit's, copied: its curve or spring) from the ride's start. A release's:
 * Messages' spring from the touch-up, if the commit follows it closely (else from now). Reduce Motion: none.
 */
- (void)animateCapturedSideInsets
{
  CABasicAnimation *timing = AstryxDockSideSpring();
  CFTimeInterval start = NAN;
  CFTimeInterval now = CACurrentMediaTime();
  NSString *kind = @"spring";
  CAAnimation *ride = [_carrier.layer animationForKey:@"position"];
  if (_riding && _animating && _rideOnKeyboardTimeline && [ride isKindOfClass:CABasicAnimation.class] && now < _rideStartTime + MAX(_rideDuration, ride.duration)) {
    timing = (CABasicAnimation *)ride;
    start = _rideStartTime;
    kind = @"keyboard";
  } else if (std::isfinite(_releaseTime) && now - _releaseTime >= 0 && now - _releaseTime < 0.15) {
    // After a release: Messages' spring, from the commit (1–4 frames after the release). Not shifted onto the release's
    // timeline: the catch-up of what it had covered compressed the first ~100 ms (captured: 75 % at 50 ms against
    // Messages' 39 % at 58 ms); from the commit the curve is Messages' own, frame for frame.
    kind = @"release";
  }
  BOOL reduce = [self reducesMotion];
  if (!reduce && [self transcriptTouchIsDown]) {
    // The finger still holds the transcript (the keyboard left during an interactive dismissal): the keyboard-up width
    // stays drawn until the touch-up, as in Messages.
    NSUInteger held = [_sideAnimator holdLayersUnder:_carrier.layer reduceMotion:NO];
    [self beginSideHold];
    _releaseTime = NAN;
    _lastSideTiming = @"held";
    if (_trace != nil) [_trace record:@"side" values:@{@"timing" : @"held", @"layers" : @(held)}];
    return;
  }
  NSUInteger layers = [_sideAnimator animateLayersUnder:_carrier.layer timing:timing timelineStart:start reduceMotion:reduce];
  _releaseTime = NAN;
  _lastSideTiming = kind;
  if (_trace != nil) {
    UIScrollView *transcript = _transcriptScrollView;
    [_trace record:@"side" values:@{@"timing" : kind, @"since" : @(std::isfinite(start) ? now - start : -1), @"layers" : @(layers), @"reduceMotion" : @(reduce), @"transcript" : @(transcript != nil), @"pan" : @(transcript != nil ? (NSInteger)transcript.panGestureRecognizer.state : -1), @"tracking" : @(transcript.isTracking), @"fingers" : @(_touchWatcher.view == transcript ? _touchWatcher.touchCount : 0)}];
  }
}

- (void)engineDidMountChanges:(BOOL)changed
{
  // While a dismissing release holds the children or a ride runs, every mount (the padding's commit — or the frames a
  // layout animation steps each frame, should another surface arm one; a child's frame change lays out no parent on its
  // own) re-lays the dock out in that same transaction, so the carrier's model is recomputed against the layout as it
  // stands: the hold shrinks per frame, the ride's compensation lands with the commit it compensates.
  if (_holdingRelease || _riding) [self setNeedsLayout];
  // A commit that changed the tree while the named transcript was missing: the next layout looks again, and one is
  // asked for so a list mounted by this commit is ridden from its first frame. Nothing while a transcript is held or
  // none is named: then a commit costs no lookup.
  if (changed && _transcriptMissed) {
    _transcriptMissed = NO;
    [self setNeedsLayout];
  }
  if (_trace != nil && changed) [_trace countMount];
  if (_sideAnimator != nil) {
    if (_sideAnimator.hasCapture) [self animateCapturedSideInsets];
    // A view unmounted while its side-inset animation ran (and perhaps recycled elsewhere) keeps none of it.
    [_sideAnimator sweepLayersNotUnder:_carrier.layer];
  }
}

@end

#pragma mark - Testing

/**
 * The XCTest's hooks (ios/Tests/AstryxKeyboardDockTests.mm declares this category for itself): not in the shipped
 * header, so an app sees neither; they name the transcript as the `transcriptNativeID` prop would and answer the
 * scroll view the dock would ride.
 */
@interface AstryxKeyboardDockSurfaceView (AstryxTesting)
- (void)setTranscriptNativeIDForTesting:(nullable NSString *)transcriptNativeID;
- (nullable UIScrollView *)transcriptScrollViewForTesting;
- (void)applyTranscriptInsetForTesting:(CGFloat)inset to:(UIScrollView *)scrollView;
- (nullable UIScrollView *)adoptTranscriptForTesting;
- (BOOL)revalidateTranscriptForTesting;
- (nullable UIScrollView *)layoutLookupTranscriptForTesting;
- (BOOL)transcriptMissedForTesting;
- (void)mountTransactionForTesting:(BOOL)changed;
- (BOOL)reportsDockedKeyboardForTesting;
- (NSUInteger)guideReportsForTesting;
- (void)markSettledTopFromGuideForTesting:(CGFloat)top;
- (NSDictionary<NSString *, NSNumber *> *)keyboardGeometryForTesting;
- (UIView *)carrierForTesting;
- (BOOL)isRidingKeyboardForTesting;
- (void)setDragOffsetForTesting:(CGFloat)offset;
- (void)pinTrackerToAnchorForTesting:(NSLayoutYAxisAnchor *)anchor;
- (void)setReduceMotionForTesting:(nullable NSNumber *)reduceMotion;
- (void)setAnimatesSideInsetsForTesting:(BOOL)animates;
- (void)captureSideInsetsForTesting;
- (void)mountSideInsetsForTesting;
- (NSUInteger)sideAnimatedLayerCountForTesting;
- (void)beginReleaseTimelineForTesting;
- (nullable NSString *)lastSideTimingForTesting;
- (void)setTranscriptTouchDownForTesting:(nullable NSNumber *)down;
- (void)endTranscriptTouchForTesting;
- (BOOL)isHoldingSideInsetsForTesting;
@end

@implementation AstryxKeyboardDockSurfaceView (AstryxTesting)

- (void)setTranscriptNativeIDForTesting:(NSString *)transcriptNativeID
{
  self->_transcriptNativeID = transcriptNativeID.length > 0 ? transcriptNativeID : nil;
  self->_transcriptScrollView = nil;
  self->_transcriptInset = 0;
  self->_transcriptMissed = NO;
}

- (UIScrollView *)transcriptScrollViewForTesting
{
  return [self findTranscriptScrollView];
}

- (void)applyTranscriptInsetForTesting:(CGFloat)inset to:(UIScrollView *)scrollView
{
  [self applyTranscriptInsetTo:scrollView inset:inset];
}

- (UIScrollView *)adoptTranscriptForTesting
{
  self->_transcriptScrollView = [self findTranscriptScrollView];
  self->_transcriptInset = 0;
  return self->_transcriptScrollView;
}

- (UIScrollView *)layoutLookupTranscriptForTesting
{
  // layoutSubviews' own step (a held list is kept; a miss waits for the tree to change), without the rest of the layout.
  if (self->_transcriptNativeID != nil && ![self transcriptStillOwned]) [self adoptTranscriptIfTreeChanged];
  return self->_transcriptScrollView;
}

- (BOOL)transcriptMissedForTesting
{
  return self->_transcriptMissed;
}

- (void)mountTransactionForTesting:(BOOL)changed
{
  [self engineDidMountChanges:changed];
}

- (BOOL)revalidateTranscriptForTesting
{
  return [self transcriptStillOwned];
}

- (BOOL)reportsDockedKeyboardForTesting
{
  return self->_hasSettledTop;
}

- (NSUInteger)guideReportsForTesting
{
  return self->_guideReports;
}

/** The state emitChangeFromGuideIfKeyboardUp leaves when the guide reads as a docked keyboard at `top` (window points). */
- (void)markSettledTopFromGuideForTesting:(CGFloat)top
{
  self->_hasSettledTop = YES;
  self->_settledTop = top;
  self->_settledFromGuide = YES;
}

/** The guide's top (model), the guide's no-keyboard rest, the drawn top and the carrier's offset, window points (NaN off-window). */
- (NSDictionary<NSString *, NSNumber *> *)keyboardGeometryForTesting
{
  UIWindow *window = self.window;
  CGFloat guideTop = window != nil ? [self convertPoint:self->_tracker.frame.origin toView:nil].y : NAN;
  CGFloat restTop = window != nil ? [self convertPoint:CGPointMake(0, CGRectGetHeight(self.bounds) - self.safeAreaInsets.bottom) toView:nil].y : NAN;
  return @{
    @"guideTop" : @(guideTop),
    @"restTop" : @(restTop),
    @"currentTop" : @([self currentTop]),
    @"settledTop" : @(self->_hasSettledTop ? self->_settledTop : NAN),
    @"offset" : @(self->_offset),
    @"windowHeight" : @(window != nil ? CGRectGetHeight(window.bounds) : NAN),
  };
}

/** The view the children mount into (its presentation layer is where they are drawn). */
- (UIView *)carrierForTesting
{
  return self->_carrier;
}

/** Whether a notification-driven ride is running (will-change-frame until the layout reached the children's place). */
- (BOOL)isRidingKeyboardForTesting
{
  return self->_riding;
}

/**
 * Pins the keyboard-guide tracker to `anchor` instead of the keyboard layout guide (a hosted test's stand-in for the
 * guide, moved the way UIKit moves the guide during an interactive drag: in window space, before the commit).
 */
- (void)pinTrackerToAnchorForTesting:(NSLayoutYAxisAnchor *)anchor
{
  self->_trackerTop.active = NO;
  self->_trackerTop = [self->_tracker.topAnchor constraintEqualToAnchor:anchor];
  self->_trackerTop.active = YES;
  [self setNeedsLayout];
}

/** Places the carrier as an interactive drag leaves it (`offset` below the children's laid-out place, no ride running). */
- (void)setReduceMotionForTesting:(NSNumber *)reduceMotion
{
  self->_reduceMotionOverride = reduceMotion;
}

- (void)setAnimatesSideInsetsForTesting:(BOOL)animates
{
  self->_animatesSideInsets = animates;
  if (animates && self->_sideAnimator == nil) self->_sideAnimator = [AstryxDockSideAnimator new];
  if (!animates) {
    [self->_sideAnimator discardCapture];
    [self->_sideAnimator removeAllAnimations];
  }
  [self updateTouchWatcher];
}

/** What -engineWillMountSideInsetChange does when the commit changes the dock's side padding. */
- (void)captureSideInsetsForTesting
{
  if (self->_animatesSideInsets && self.window != nil) [self->_sideAnimator captureLayersUnder:self->_carrier.layer];
}

/** What -engineDidMountChanges: does once that commit is mounted. */
- (void)mountSideInsetsForTesting
{
  if (self->_sideAnimator == nil) return;
  if (self->_sideAnimator.hasCapture) [self animateCapturedSideInsets];
  [self->_sideAnimator sweepLayersNotUnder:self->_carrier.layer];
}

- (NSUInteger)sideAnimatedLayerCountForTesting
{
  return self->_sideAnimator.animatedLayerCount;
}

- (NSString *)lastSideTimingForTesting
{
  return self->_lastSideTiming;
}

- (void)setTranscriptTouchDownForTesting:(NSNumber *)down
{
  self->_touchDownOverride = down;
}

/** What the transcript pan's end does. */
- (void)endTranscriptTouchForTesting
{
  self->_touchDownOverride = @NO;
  [self releaseSideHold:@"touch-up"];
}

- (BOOL)isHoldingSideInsetsForTesting
{
  return self->_sideAnimator.isHolding;
}

- (void)beginReleaseTimelineForTesting
{
  self->_releaseTime = CACurrentMediaTime();
}

- (void)setDragOffsetForTesting:(CGFloat)offset
{
  [self endRide];
  self->_holdingRelease = NO;
  [self applyOffset:offset animated:NO];
}

@end
