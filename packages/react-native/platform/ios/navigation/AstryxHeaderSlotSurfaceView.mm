// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxHeaderSlotSurfaceView: the header slot's UIKit half (see the header; AstryxHeaderSlotView.mm describes the
// slot). No engine types: the slot's kind arrives through the seam, its size from the engine's layout.
#import "AstryxHeaderSlotSurfaceView.h"

@implementation AstryxHeaderSlotSurfaceView {
  /** `slot`, as set through the seam (AstryxHeaderSlotHost), and whether it changed since the last didUpdateProps. */
  AstryxHeaderSlotSeamSlot _slot;
  BOOL _slotChanged;
}

- (void)setCenter:(CGPoint)center
{
  [super setCenter:center];
  if (_placementDidChange) _placementDidChange();
}

- (void)setFrame:(CGRect)frame
{
  [super setFrame:frame];
  if (_placementDidChange) _placementDidChange();
}

- (void)didMoveToWindow
{
  [super didMoveToWindow];
  if (_placementDidChange) _placementDidChange();
}

/** A touch is about to reach the content: the bar may have moved it without moving this view (its superview re-laid out),
 *  so where it shows is checked again before the press measures. */
- (UIView *)hitTest:(CGPoint)point withEvent:(UIEvent *)event
{
  UIView *hit = [super hitTest:point withEvent:event];
  if (hit != nil && _willReceiveTouch) _willReceiveTouch();
  return hit;
}

- (CGSize)intrinsicContentSize
{
  return _contentSize;
}

- (CGSize)sizeThatFits:(CGSize)size
{
  return _contentSize;
}

- (BOOL)applyLayoutSize:(CGSize)size
{
  if (CGSizeEqualToSize(size, _contentSize)) return NO;
  _contentSize = size;
  self.bounds = CGRectMake(0, 0, size.width, size.height);
  [self invalidateIntrinsicContentSize];
  [self.owner headerSlotDidChange:self];
  return YES;
}

- (void)setNeedsContentOffset
{
  if (_placementDidChange) _placementDidChange();
}

- (AstryxHeaderSlotKind)kind
{
  switch (_slot) {
    case AstryxHeaderSlotSeamSlotLeft:
      return AstryxHeaderSlotKindLeft;
    case AstryxHeaderSlotSeamSlotRight:
      return AstryxHeaderSlotKindRight;
    default:
      return AstryxHeaderSlotKindTitle;
  }
}

#pragma mark AstryxHeaderSlotHost

- (AstryxHeaderSlotSeamSlot)slot
{
  return _slot;
}

- (void)setSlot:(AstryxHeaderSlotSeamSlot)slot
{
  if (slot == _slot) return;
  _slot = slot;
  _slotChanged = YES;
}

/** A changed kind: the owner's bar chrome rebuilds its title view or custom item. */
- (void)didUpdateProps
{
  if (!_slotChanged) return;
  _slotChanged = NO;
  [self.owner headerSlotDidChange:self];
}

@end
