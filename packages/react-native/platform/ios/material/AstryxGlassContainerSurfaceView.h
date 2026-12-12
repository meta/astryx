// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxGlassContainerSurfaceView: the glass container's UIKit half, free of any engine (AstryxGlassContainerView.mm
// describes the behaviour). It adopts the generated AstryxGlassContainerViewHost: an engine sets `spacing`, calls
// didUpdateProps, and mounts the children into `childHost`.
#import <UIKit/UIKit.h>

#import "AstryxGlassContainerViewHost.h"

NS_ASSUME_NONNULL_BEGIN

@interface AstryxGlassContainerSurfaceView : UIView <AstryxGlassContainerViewHost>

/** Where the children mount: the container effect's content view, where UIKit groups their glass. */
@property (nonatomic, readonly) UIView *childHost;

@end

NS_ASSUME_NONNULL_END
