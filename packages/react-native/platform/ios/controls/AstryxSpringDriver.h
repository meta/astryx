// Copyright (c) Meta Platforms, Inc. and affiliates.

// The display-link driver the platform's spring-driven views share (the drag-and-snap view, the swipe row, the zoomable
// pager): one per view (instance-scoped: no shared link, no process-wide state), it owns a CADisplayLink under the shared
// frame-rate policy (AstryxDisplayLinkPolicy.h, the animating phase: up to 120 Hz, 60 under Low Power Mode) in the
// common run-loop modes and calls its frame handler with its owner and the frame time since the last frame, capped at
// 50 ms (astryx::motion::kMaxFrame). The view integrates its springs with AstryxSpring.h (common/cpp/AstryxMotion) in the
// handler and calls -stop when they rest or when it leaves its window.
//
// Lifetime: a running CADisplayLink retains its target, here the driver (never the view), and the driver holds its owner
// weakly. So a running link never keeps a removed view alive, and once the owner is gone the next frame stops the link
// itself (the handler is not called); the views also stop their driver in -dealloc.
#import <Foundation/Foundation.h>
#import <QuartzCore/QuartzCore.h>

NS_ASSUME_NONNULL_BEGIN

typedef void (^AstryxSpringFrameHandler)(id owner, CFTimeInterval dt);

@interface AstryxSpringDriver : NSObject

/**
 * `owner` is held weakly; `handler` receives the live owner and the frame time (s, capped at 50 ms) on each frame. The
 * handler must not capture the owner strongly (use the `owner` argument).
 */
- (instancetype)initWithOwner:(id)owner frameHandler:(AstryxSpringFrameHandler)handler NS_DESIGNATED_INITIALIZER;
- (instancetype)init NS_UNAVAILABLE;

/** Starts the link (the first frame measures from now); a running driver keeps running. */
- (void)start;
/** Stops the link; safe to call when stopped. */
- (void)stop;
/** Whether the link is running. */
@property (nonatomic, readonly, getter=isRunning) BOOL running;

@end

NS_ASSUME_NONNULL_END
