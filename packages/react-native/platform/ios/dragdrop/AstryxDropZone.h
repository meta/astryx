// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. A view that receives dragged items (UIDropInteraction), with auto-scroll of the
// enclosing scroll views; the library's platform/gestures/dragDrop seam, docs/architecture/drag-and-drop.md. See
// AstryxDropZone.mm; the UIKit half is AstryxDropZoneSurfaceView.
#import <React/RCTViewComponentView.h>
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

@interface AstryxDropZone : RCTViewComponentView
@end

NS_ASSUME_NONNULL_END
