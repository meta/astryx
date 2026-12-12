// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxDropZoneSurfaceView: the drop zone's UIKit half, free of any engine (AstryxDropZoneSurfaceView.mm describes the
// behaviour). It adopts the generated AstryxDropZoneHost: an engine sets the changed props, then calls didUpdateProps
// once per update; the view's events go to `eventSink`. The engine mounts the zone's children into this view (it carries
// the UIDropInteraction) and names its own view as `hostView` when that view is the accessible element.
#import <UIKit/UIKit.h>

#import "AstryxDropZoneHost.h"

NS_ASSUME_NONNULL_BEGIN

@interface AstryxDropZoneSurfaceView : UIView <AstryxDropZoneHost, UIDropInteractionDelegate>

/** The engine's view that holds this one (nil: this view): its accessibility element carries the VoiceOver drop point. */
@property (nonatomic, weak, nullable) UIView *hostView;

/** The host's accessibility label may have changed: the VoiceOver drop point follows. */
- (void)updateAccessibilityDropPoint;

@end

NS_ASSUME_NONNULL_END
