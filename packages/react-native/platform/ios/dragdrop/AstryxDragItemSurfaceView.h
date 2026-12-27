// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxDragItemSurfaceView: the drag item's UIKit half, free of any engine (AstryxDragItem.mm describes the behaviour).
// It adopts the generated AstryxDragItemHost: an engine sets the changed props, then calls didUpdateProps once per
// update; the view's events go to `eventSink`. The engine mounts the item's children into this view (it carries the
// UIDragInteraction) and names its own view as `hostView` when that view draws the item's box or is the accessible
// element.
#import <UIKit/UIKit.h>

#import "AstryxDragItemHost.h"

NS_ASSUME_NONNULL_BEGIN

/** The drag session's local object for a drag item: what a drop zone reads. */
@interface AstryxDragPayload : NSObject
@property (nonatomic, copy, readonly) NSString *itemId;
@property (nonatomic, copy, readonly) NSString *itemType;
@property (nonatomic, copy, readonly) NSString *itemText;
/** The zone that performed the drop writes the operation here (for the item's onDragItemEnd). */
@property (nonatomic, assign) UIDropOperation performedOperation;
- (instancetype)initWithId:(NSString *)itemId type:(NSString *)itemType text:(NSString *)itemText;
@end

@interface AstryxDragItemSurfaceView : UIView <AstryxDragItemHost, UIDragInteractionDelegate>

/**
 * The engine's view that holds this one (nil: this view): the lift preview is its snapshot (its background and border
 * included) and its accessibility element carries the VoiceOver drag source, named by its accessibility label.
 */
@property (nonatomic, weak, nullable) UIView *hostView;

/** The host's accessibility label may have changed: the VoiceOver drag source follows. */
- (void)updateAccessibilityDragSource;

@end

NS_ASSUME_NONNULL_END
