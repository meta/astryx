// Copyright (c) Meta Platforms, Inc. and affiliates.

// Exploration-only. A view the person can lift and drag (UIDragInteraction), the library's platform/gestures/dragDrop
// seam; docs/architecture/drag-and-drop.md. See AstryxDragItem.mm; the UIKit half (and AstryxDragPayload) is
// AstryxDragItemSurfaceView.
#import <React/RCTViewComponentView.h>
#import <UIKit/UIKit.h>

#import "AstryxDragItemSurfaceView.h"

NS_ASSUME_NONNULL_BEGIN

@interface AstryxDragItem : RCTViewComponentView
@end

NS_ASSUME_NONNULL_END
