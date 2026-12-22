// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxModalHostSurfaceView: the modal host's UIKit half, free of any engine (AstryxModalHostSurfaceView.mm describes
// the presentation rules). It adopts the generated AstryxModalHostHost.
//
// Two ways in:
// - An engine with its own modal controller (React Native's Modal host, AstryxModalHostView.mm) hands each presentation
//   and dismissal to -presentController:fromBase:animated:completion: and
//   -dismissController:animated:completion:dismiss:. The surface presents from the top of the base's presentation
//   chain (sibling windows), defers while a transition runs there, and closes through the hand-down
//   (AstryxModalHandDown.h). A window the hand-down cannot present again ends: the surface sends `onDismiss`.
// - An engine without one sets the props and calls didUpdateProps: `visible` presents the surface's own controller,
//   whose view holds `contentView` (where that engine mounts the modal's content), and the surface sends onShow,
//   onDismiss, onRequestClose and onOrientationChange itself.
#import <UIKit/UIKit.h>

#import "AstryxModalHostHost.h"

NS_ASSUME_NONNULL_BEGIN

@interface AstryxModalHostSurfaceView : UIView <AstryxModalHostHost, UIAdaptivePresentationControllerDelegate>

/**
 * The engine's view this presentation belongs to when this view is not in the view tree (React Native's Modal host):
 * a deferred presentation goes ahead only while it is in a window. nil: this view.
 */
@property (nonatomic, weak, nullable) UIView *hostView;

/** Where an engine without its own controller mounts the modal's content (it fills the presented window). */
@property (nonatomic, readonly) UIView *contentView;

/**
 * Who a presentation's controller reports swipe dismissal to (UIPresentationController's delegate), set again on every
 * re-presentation by the hand-down; nil: this view (the own-controller path).
 */
@property (nonatomic, weak, nullable) id<UIAdaptivePresentationControllerDelegate> presentationDelegate;

/**
 * Presents `controller` from the top of `base`'s presentation chain (the page's own controller, then each controller it
 * presents): at once, or once a transition still running there has finished (a close meanwhile cancels it). NO when
 * `base` is nil (nothing was presented: the caller's own path applies).
 */
- (BOOL)presentController:(UIViewController *)controller
                 fromBase:(nullable UIViewController *)base
                 animated:(BOOL)animated
               completion:(nullable void (^)(void))completion;

/**
 * Closes `controller`: a pending presentation is cancelled, a window the hand-down holds waits for it, and a window with
 * other modal-host windows above goes through the hand-down. `dismiss` performs UIKit's own dismissal of `controller`
 * and calls `done` when it finished.
 */
- (void)dismissController:(UIViewController *)controller
                 animated:(BOOL)animated
               completion:(nullable void (^)(void))completion
                  dismiss:(void (^)(void (^done)(void)))dismiss;

@end

NS_ASSUME_NONNULL_END
