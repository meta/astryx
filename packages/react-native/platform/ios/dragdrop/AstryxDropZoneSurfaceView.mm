// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxDropZoneSurfaceView: the drop zone's UIKit half, free of any engine (the Fabric component AstryxDropZone.mm
// fills it). A view that receives dragged items, behind the library's platform/gestures/dragDrop seam
// (docs/architecture/drag-and-drop.md). The Android twin is android/…/dragdrop/AstryxDropZone.kt.
//
// - A UIDropInteraction on the view. It handles a session whose first local item is a drag item's payload
//   (AstryxDragPayload) of an accepted type (`acceptTypes`, empty: any), or, with `acceptsText`, a session that can load
//   plain text (another app, a text field). UIKit asks the deepest view under the drag first; a zone that cannot handle
//   the session lets it pass to an enclosing zone, so the innermost accepting zone gets the events.
// - Every update proposes `dropOperation` (UIDropProposal; the copy badge for `copy`). Locations are the session's
//   location in the zone (pt from its top-left): onDropZoneEnter, then onDropZoneMove whenever it changed (UIKit's updates,
//   and each auto-scroll frame, since scrolling moves the zone under a still finger), onDropZoneLeave on exit, and
//   onDropZonePerform on the drop with the item (in the app) or the loaded text (from another app, `itemId` empty).
// - The zone writes the operation it performed into the payload, so the item's onDragItemEnd reports it.
// - Auto-scroll (`autoScrollEdge` > 0): while the drag is over the zone, a CADisplayLink scrolls the nearest enclosing
//   UIScrollView toward an edge the drag is within `autoScrollEdge` pt of (in its visible bounds), faster nearer the edge
//   (autoScrollStep in the library's dragDrop.ts: up to 18 pt per 60 Hz frame), and the next enclosing scroll view that
//   scrolls on the other axis likewise (a horizontal board around vertical columns).
// - VoiceOver: one drop point descriptor at the zone's (its host view's) centre.
#import "AstryxDropZoneSurfaceView.h"
#import "AstryxDragItemSurfaceView.h"
#import "../AstryxDisplayLinkPolicy.h"

/** The library's autoScrollStep (platform/gestures/dragDrop.ts): pt per 60 Hz frame, signed, clamped to the content. */
static CGFloat AstryxAutoScrollStep(CGFloat position, CGFloat extent, CGFloat offset, CGFloat maxOffset, CGFloat edge)
{
  static const CGFloat kMaxStep = 18;
  if (edge <= 0 || extent <= 0) return 0;
  CGFloat band = MIN(edge, extent / 2);
  CGFloat step = 0;
  if (position < band) step = -kMaxStep * MIN(1, (band - position) / band);
  else if (position > extent - band) step = kMaxStep * MIN(1, (position - (extent - band)) / band);
  if (step < 0) return MAX(step, -offset);
  if (step > 0) return MIN(step, MAX(0, maxOffset - offset));
  return 0;
}

@implementation AstryxDropZoneSurfaceView {
  UIDropInteraction *_drop;
  UIDropOperation _operation;
  CGFloat _edge;
  /** The session over the zone (nil outside one), its last reported location, and the auto-scroll's frame clock. */
  id<UIDropSession> _session;
  CGPoint _lastLocation;
  BOOL _reported;
  CADisplayLink *_link;
  CFTimeInterval _lastTick;
}

@synthesize dropEnabled = _dropEnabled;
@synthesize acceptTypes = _acceptTypes;
@synthesize acceptsText = _acceptsText;
@synthesize dropOperation = _dropOperation;
@synthesize autoScrollEdge = _autoScrollEdge;
@synthesize eventSink = _eventSink;

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    _dropEnabled = YES;
    _acceptTypes = @[];
    _dropOperation = AstryxDropZoneSeamDropOperationMove;
    _operation = UIDropOperationMove;
    _drop = [[UIDropInteraction alloc] initWithDelegate:self];
    [self addInteraction:_drop];
  }
  return self;
}

- (UIView *)host
{
  return self.hostView ?: self;
}

- (void)didUpdateProps
{
  _operation = _dropOperation == AstryxDropZoneSeamDropOperationCopy ? UIDropOperationCopy : UIDropOperationMove;
  _edge = MAX(0, _autoScrollEdge);
  [self updateAccessibilityDropPoint];
}

- (void)layoutSubviews
{
  [super layoutSubviews];
  [self updateAccessibilityDropPoint];
}

- (void)updateAccessibilityDropPoint
{
  UIView *host = [self host];
  if (!_dropEnabled) {
    host.accessibilityDropPointDescriptors = nil;
    return;
  }
  NSString *name = host.accessibilityLabel.length > 0 ? host.accessibilityLabel : @"";
  CGPoint centre = CGPointMake(CGRectGetMidX(host.bounds), CGRectGetMidY(host.bounds));
  host.accessibilityDropPointDescriptors = @[ [[UIAccessibilityLocationDescriptor alloc] initWithName:name point:centre inView:host] ];
}

#pragma mark The session's item

/** The session's drag item payload, or nil (a drag from another app, or not one of this package's items). */
- (AstryxDragPayload *)payloadOf:(id<UIDropSession>)session
{
  for (UIDragItem *item in session.localDragSession.items) {
    if ([item.localObject isKindOfClass:AstryxDragPayload.class]) return item.localObject;
  }
  return nil;
}

- (BOOL)acceptsType:(NSString *)type
{
  if (_acceptTypes.count == 0) return YES;
  return [_acceptTypes containsObject:type ?: @""];
}

- (BOOL)accepts:(id<UIDropSession>)session
{
  if (!_dropEnabled) return NO;
  AstryxDragPayload *payload = [self payloadOf:session];
  if (payload != nil) return [self acceptsType:payload.itemType];
  return _acceptsText && session.localDragSession == nil && [session canLoadObjectsOfClass:NSString.class];
}

#pragma mark UIDropInteractionDelegate

- (BOOL)dropInteraction:(UIDropInteraction *)interaction canHandleSession:(id<UIDropSession>)session
{
  return [self accepts:session];
}

- (void)dropInteraction:(UIDropInteraction *)interaction sessionDidEnter:(id<UIDropSession>)session
{
  _session = session;
  _reported = NO;
  [self reportLocation:YES];
  [self startAutoScroll];
}

- (UIDropProposal *)dropInteraction:(UIDropInteraction *)interaction sessionDidUpdate:(id<UIDropSession>)session
{
  if (![self accepts:session]) return [[UIDropProposal alloc] initWithDropOperation:UIDropOperationForbidden];
  _session = session;
  [self reportLocation:!_reported];
  return [[UIDropProposal alloc] initWithDropOperation:_operation];
}

- (void)dropInteraction:(UIDropInteraction *)interaction sessionDidExit:(id<UIDropSession>)session
{
  [self stopAutoScroll];
  AstryxDragPayload *payload = [self payloadOf:session];
  _session = nil;
  _reported = NO;
  [self.eventSink onDropZoneLeave:payload.itemId ?: @""];
}

- (void)dropInteraction:(UIDropInteraction *)interaction performDrop:(id<UIDropSession>)session
{
  [self stopAutoScroll];
  CGPoint at = [session locationInView:self];
  _session = nil;
  _reported = NO;
  AstryxDragPayload *payload = [self payloadOf:session];
  if (payload != nil) {
    payload.performedOperation = _operation;
    [self emitPerformAt:at itemId:payload.itemId type:payload.itemType text:payload.itemText];
    return;
  }
  __weak AstryxDropZoneSurfaceView *weakSelf = self;
  [session loadObjectsOfClass:NSString.class completion:^(NSArray<__kindof id<NSItemProviderReading>> *objects) {
    NSString *text = [objects.firstObject isKindOfClass:NSString.class] ? objects.firstObject : @"";
    [weakSelf emitPerformAt:at itemId:@"" type:@"" text:text];
  }];
}

- (void)dropInteraction:(UIDropInteraction *)interaction sessionDidEnd:(id<UIDropSession>)session
{
  [self stopAutoScroll];
  _session = nil;
  _reported = NO;
}

#pragma mark Events

- (void)reportLocation:(BOOL)entering
{
  if (_session == nil) return;
  CGPoint at = [_session locationInView:self];
  if (!entering && _reported && fabs(at.x - _lastLocation.x) < 0.25 && fabs(at.y - _lastLocation.y) < 0.25) return;
  _lastLocation = at;
  AstryxDragPayload *payload = [self payloadOf:_session];
  NSString *itemId = payload.itemId ?: @"";
  NSString *itemType = payload.itemType ?: @"";
  if (self.eventSink == nil) return;
  if (entering || !_reported) {
    _reported = YES;
    [self.eventSink onDropZoneEnter:at.x y:at.y itemId:itemId itemType:itemType];
  } else {
    [self.eventSink onDropZoneMove:at.x y:at.y itemId:itemId itemType:itemType];
  }
}

- (void)emitPerformAt:(CGPoint)at itemId:(NSString *)itemId type:(NSString *)type text:(NSString *)text
{
  [self.eventSink onDropZonePerform:at.x y:at.y itemId:itemId ?: @"" itemType:type ?: @"" text:text ?: @""];
}

#pragma mark Auto-scroll

- (void)startAutoScroll
{
  if (_edge <= 0 || _link != nil) return;
  _link = [CADisplayLink displayLinkWithTarget:self selector:@selector(tick:)];
  // A finger drives the scroll: the interacting phase (the shared frame-rate policy; Low Power Mode caps it).
  AstryxDisplayLinkApplyPolicy(_link, AstryxDisplayLinkPhaseInteracting);
  _lastTick = 0;
  [_link addToRunLoop:NSRunLoop.mainRunLoop forMode:NSRunLoopCommonModes];
}

- (void)stopAutoScroll
{
  [_link invalidate];
  _link = nil;
}

/** The nearest enclosing scroll view that scrolls along `horizontal` (or either, when `any`), from `view` up. */
static UIScrollView *AstryxEnclosingScrollView(UIView *view, BOOL horizontal, BOOL any)
{
  for (UIView *v = view.superview; v != nil; v = v.superview) {
    if (![v isKindOfClass:UIScrollView.class]) continue;
    UIScrollView *scroll = (UIScrollView *)v;
    if (!scroll.scrollEnabled) continue;
    CGFloat contentExtent = horizontal ? scroll.contentSize.width + scroll.adjustedContentInset.left + scroll.adjustedContentInset.right : scroll.contentSize.height + scroll.adjustedContentInset.top + scroll.adjustedContentInset.bottom;
    CGFloat visibleExtent = horizontal ? scroll.bounds.size.width : scroll.bounds.size.height;
    if (any || contentExtent > visibleExtent + 0.5) return scroll;
  }
  return nil;
}

- (void)tick:(CADisplayLink *)link
{
  if (_session == nil || self.window == nil) {
    [self stopAutoScroll];
    return;
  }
  CFTimeInterval now = link.timestamp;
  double frames = _lastTick > 0 ? MIN(4.0, (now - _lastTick) * 60.0) : 1.0;
  _lastTick = now;
  BOOL scrolled = NO;
  // The nearest scroll view on each axis (a vertical column inside a horizontal board, or the other way round; one
  // view that scrolls both ways serves both).
  for (int axis = 0; axis < 2; axis++) {
    BOOL isHorizontal = axis == 1;
    UIScrollView *scroll = AstryxEnclosingScrollView(self, isHorizontal, NO);
    if (scroll == nil) continue;
    CGPoint at = [_session locationInView:scroll];
    CGPoint offset = scroll.contentOffset;
    UIEdgeInsets inset = scroll.adjustedContentInset;
    CGFloat min = isHorizontal ? -inset.left : -inset.top;
    CGFloat extent = isHorizontal ? scroll.bounds.size.width : scroll.bounds.size.height;
    CGFloat content = isHorizontal ? scroll.contentSize.width + inset.right : scroll.contentSize.height + inset.bottom;
    CGFloat max = MAX(min, content - extent);
    CGFloat current = isHorizontal ? offset.x : offset.y;
    CGFloat position = (isHorizontal ? at.x : at.y) - current;
    CGFloat step = AstryxAutoScrollStep(position, extent, current - min, max - min, _edge) * frames;
    if (fabs(step) < 0.5) continue;
    CGFloat next = MAX(min, MIN(max, current + step));
    if (isHorizontal) offset.x = next;
    else offset.y = next;
    [scroll setContentOffset:offset animated:NO];
    scrolled = YES;
  }
  // Scrolling moves the zone under a still finger: report the new location.
  if (scrolled) [self reportLocation:NO];
}

- (void)didMoveToWindow
{
  [super didMoveToWindow];
  if (self.window == nil) {
    [self stopAutoScroll];
    _session = nil;
    _reported = NO;
  }
}

@end
