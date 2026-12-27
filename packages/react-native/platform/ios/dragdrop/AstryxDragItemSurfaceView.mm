// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxDragItemSurfaceView: the drag item's UIKit half, free of any engine (the Fabric component AstryxDragItem.mm
// fills it). A view the person can lift and drag, behind the library's platform/gestures/dragDrop seam
// (docs/architecture/drag-and-drop.md). The Android twin is android/…/dragdrop/AstryxDragItem.kt.
//
// - A UIDragInteraction on the view, enabled on iPhone too (UIKit leaves it off there by default). UIKit runs the lift:
//   its long press, the lift animation of the view's snapshot (clipped to `previewCornerRadius`), the session, the
//   arbitration with scroll views (the lift waits for a press held still; a scroll that starts first wins) and with a
//   context menu on the same item (a press held still shows the menu; moving the lifted item drags), pointer drags on
//   iPad and Mac Catalyst, and the drag-and-drop haptics.
// - The item: one UIDragItem whose localObject is an AstryxDragPayload (id, type, text), which AstryxDropZone reads, and
//   whose item provider offers `itemText` as plain text when set (other apps, text fields). The session stays in the app
//   unless `crossApp` (and there is text to carry).
// - Events: onDragItemLift when the lift animates, onDragItemStart when the session begins, onDragItemEnd with the
//   operation (move, copy, cancel) when it ends. A lift released without a drag ends too (cancel), so each lift has an end.
// - When the session begins, the engine is told first (onDragItemStart): React Native's component cancels its touch then
//   (as a scroll view's drag does), so a press inside the item does not fire after its lift.
// - VoiceOver: one drag source descriptor at the item's centre (UIAccessibilityLocationDescriptor), named by the
//   item's (its host view's) accessibility label when it has one.
// a11y-alternative: the engine's accessibility actions on the host view (React Native's accessibilityActions prop, which
// its component turns into VoiceOver custom actions) run what the drag runs (docs/architecture/gesture-accessibility.md).
#import "AstryxDragItemSurfaceView.h"

@implementation AstryxDragPayload

- (instancetype)initWithId:(NSString *)itemId type:(NSString *)itemType text:(NSString *)itemText
{
  if (self = [super init]) {
    _itemId = [itemId copy];
    _itemType = [itemType copy];
    _itemText = [itemText copy];
    _performedOperation = UIDropOperationCancel;
  }
  return self;
}

@end

@implementation AstryxDragItemSurfaceView {
  UIDragInteraction *_drag;
  CGFloat _cornerRadius;
  /** The lift is showing (until its end event). */
  BOOL _lifted;
  /** A session began from the current lift. */
  BOOL _inSession;
  AstryxDragPayload *_payload;
}

@synthesize dragEnabled = _dragEnabled;
@synthesize itemId = _itemId;
@synthesize itemType = _itemType;
@synthesize itemText = _itemText;
@synthesize crossApp = _crossApp;
@synthesize previewCornerRadius = _previewCornerRadius;
@synthesize eventSink = _eventSink;

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    _dragEnabled = YES;
    _itemId = @"";
    _itemType = @"item";
    _itemText = @"";
    _drag = [[UIDragInteraction alloc] initWithDelegate:self];
    _drag.enabled = YES;
    [self addInteraction:_drag];
  }
  return self;
}

- (UIView *)host
{
  return self.hostView ?: self;
}

- (void)didUpdateProps
{
  if (_itemId == nil) _itemId = @"";
  if (_itemType.length == 0) _itemType = @"item";
  if (_itemText == nil) _itemText = @"";
  _cornerRadius = MAX(0, _previewCornerRadius);
  _drag.enabled = _dragEnabled;
  [self updateAccessibilityDragSource];
}

- (void)layoutSubviews
{
  [super layoutSubviews];
  [self updateAccessibilityDragSource];
}

- (void)updateAccessibilityDragSource
{
  UIView *host = [self host];
  if (!_dragEnabled) {
    host.accessibilityDragSourceDescriptors = nil;
    return;
  }
  NSString *name = host.accessibilityLabel.length > 0 ? host.accessibilityLabel : _itemText;
  if (name.length == 0) name = _itemId;
  CGPoint centre = CGPointMake(CGRectGetMidX(host.bounds), CGRectGetMidY(host.bounds));
  host.accessibilityDragSourceDescriptors = @[ [[UIAccessibilityLocationDescriptor alloc] initWithName:name point:centre inView:host] ];
}

#pragma mark UIDragInteractionDelegate

- (NSArray<UIDragItem *> *)dragInteraction:(UIDragInteraction *)interaction itemsForBeginningSession:(id<UIDragSession>)session
{
  if (!_dragEnabled) return @[];
  NSItemProvider *provider = _itemText.length > 0 ? [[NSItemProvider alloc] initWithObject:_itemText] : [[NSItemProvider alloc] init];
  UIDragItem *item = [[UIDragItem alloc] initWithItemProvider:provider];
  _payload = [[AstryxDragPayload alloc] initWithId:_itemId type:_itemType text:_itemText];
  item.localObject = _payload;
  return @[ item ];
}

- (BOOL)dragInteraction:(UIDragInteraction *)interaction sessionIsRestrictedToDraggingApplication:(id<UIDragSession>)session
{
  return !(_crossApp && _itemText.length > 0);
}

- (UITargetedDragPreview *)dragInteraction:(UIDragInteraction *)interaction previewForLiftingItem:(UIDragItem *)item session:(id<UIDragSession>)session
{
  UIView *host = [self host];
  if (host.window == nil) return nil;
  UIDragPreviewParameters *parameters = [UIDragPreviewParameters new];
  parameters.visiblePath = [UIBezierPath bezierPathWithRoundedRect:host.bounds cornerRadius:_cornerRadius];
  return [[UITargetedDragPreview alloc] initWithView:host parameters:parameters];
}

- (void)dragInteraction:(UIDragInteraction *)interaction willAnimateLiftWithAnimator:(id<UIDragAnimating>)animator session:(id<UIDragSession>)session
{
  _lifted = YES;
  [self.eventSink onDragItemLift];
  __weak AstryxDragItemSurfaceView *weakSelf = self;
  [animator addCompletion:^(UIViewAnimatingPosition position) {
    // Released before a drag: the lift animates back to its start, and no session follows.
    if (position == UIViewAnimatingPositionStart) [weakSelf endWithOperation:UIDropOperationCancel];
  }];
}

- (void)dragInteraction:(UIDragInteraction *)interaction sessionWillBegin:(id<UIDragSession>)session
{
  _inSession = YES;
  _lifted = YES;
  [self.eventSink onDragItemStart];
}

- (void)dragInteraction:(UIDragInteraction *)interaction session:(id<UIDragSession>)session didEndWithOperation:(UIDropOperation)operation
{
  [self endWithOperation:operation];
}

- (void)endWithOperation:(UIDropOperation)operation
{
  if (!_lifted && !_inSession) return;
  _lifted = NO;
  _inSession = NO;
  // A zone in this app records what it did (UIKit reports `move` for an in-app drop it did not see the proposal of).
  if (_payload != nil && _payload.performedOperation != UIDropOperationCancel) operation = _payload.performedOperation;
  _payload = nil;
  NSString *name = operation == UIDropOperationCopy ? @"copy" : operation == UIDropOperationMove ? @"move" : @"cancel";
  [self.eventSink onDragItemEnd:name dropped:operation == UIDropOperationCopy || operation == UIDropOperationMove];
}

- (void)didMoveToWindow
{
  [super didMoveToWindow];
  if (self.window == nil && (_lifted || _inSession)) [self endWithOperation:UIDropOperationCancel];
}

@end
