// Copyright (c) Meta Platforms, Inc. and affiliates.

// The full-width back swipe below iOS 26 (`fullScreenGestureEnabled`). See
// AstryxFullWidthPop.mm.
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

/** A navigation controller with a full-width pop recognizer of its own (the back-swipe gate makes it wait too). */
@protocol AstryxFullWidthPopProvider <NSObject>
/** The pan, or nil (iOS 26+ has UIKit's content pop instead). */
- (nullable UIGestureRecognizer *)astryx_fullWidthPopRecognizer;
@end

@interface AstryxFullWidthPop : NSObject

/** Adds the pan to `navigation`'s view (disabled until `allowed`). */
- (instancetype)initWithNavigationController:(UINavigationController *)navigation NS_DESIGNATED_INITIALIZER;
- (instancetype)init NS_UNAVAILABLE;

@property (nonatomic, readonly) UIPanGestureRecognizer *recognizer;
/** The host's rule: below iOS 26, the top screen's `fullScreenGestureEnabled`, a screen to pop to, swipes allowed. Set only
 *  while the stack is settled (disabling a recognizer mid-pop cancels it). */
@property (nonatomic) BOOL allowed;
/** Called when a full-width pop begins (the host cancels React Native's touches). */
@property (nonatomic, copy, nullable) void (^onBegan)(void);

/** The navigation controller delegate's answers: the slide animator and its percent-driven interaction while this pan
 *  drives a pop; nil otherwise (UIKit's own transitions). */
- (nullable id<UIViewControllerAnimatedTransitioning>)animatorForOperation:(UINavigationControllerOperation)operation;
- (nullable id<UIViewControllerInteractiveTransitioning>)interactionForAnimator:(id<UIViewControllerAnimatedTransitioning>)animator;

@end

NS_ASSUME_NONNULL_END
