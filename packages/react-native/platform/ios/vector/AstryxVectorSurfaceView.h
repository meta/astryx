// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxVectorSurfaceView: the vector scene's CoreGraphics half, free of any engine (AstryxVectorSurfaceView.mm
// describes the behaviour). It adopts the generated AstryxVectorViewHost: an engine sets the changed props, then calls
// didUpdateProps once per update; a scene that does not draw is reported to `eventSink`. A public header of the
// AstryxPlatform pod: UIKit and the seam only.
#import <UIKit/UIKit.h>

#import <AstryxPlatform/AstryxVectorViewHost.h>

NS_ASSUME_NONNULL_BEGIN

/**
 * The control a vector view's Large Content Viewer image goes on, found from `view` (the vector view); nil when none.
 * The engine decides which of its views may be written to and where the walk stops (its own surface's root view), so
 * a view never writes outside the runtime that mounted it.
 */
typedef UIView *_Nullable (^AstryxVectorLargeContentTargetFinder)(UIView *view);

@interface AstryxVectorSurfaceView : UIView <AstryxVectorViewHost>

/**
 * The scene as the UTF-8 bytes an engine holds (`scene` as NSString cannot carry bytes that are not UTF-8; those report
 * `unreadable`, as any unreadable scene does). Same as setting `scene`: a changed scene is read in didUpdateProps.
 */
- (void)setSceneData:(nullable NSData *)sceneData;

/**
 * The engine's view this view draws inside, when the engine wraps it in a view of its own; nil when the engine hosts
 * this view directly. A horizontal flip of its layer (right-to-left mirroring) flips the Large Content image.
 */
@property (nonatomic, weak, nullable) UIView *ownerView;

/**
 * Finds the control the Large Content image goes on (`isLargeContentImage`). nil (the default): no control, so the view
 * puts its image nowhere.
 */
@property (nonatomic, copy, nullable) AstryxVectorLargeContentTargetFinder largeContentTargetFinder;

/** The view's ancestors changed (an engine that moves the view's container calls it): the image follows the control. */
- (void)ancestorsDidChange;
/** The owner's transform may have changed (its layout ran): a new mirroring draws the image again. */
- (void)ownerTransformDidChange;
/** Back to a fresh view (recycling): no scene, no image on any control, no pending error. */
- (void)prepareForReuse;

@end

NS_ASSUME_NONNULL_END
