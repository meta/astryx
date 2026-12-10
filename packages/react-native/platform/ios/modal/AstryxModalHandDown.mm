// Copyright (c) Meta Platforms, Inc. and affiliates.

// Closing one window of a presentation stack while windows above it survive. See AstryxModalHandDown.h.
//
// UIKit dismisses a controller together with everything it presents, and cannot take a window out of the middle of a
// stack. So closing a lower window means: dismiss it and everything above, then present the survivors again. What goes
// and what comes back is split by owner: controllers presented while the closing window was the top one (an alert it
// showed) go with it; from the first other modal-host window up, everything (that window and anything presented over it,
// alerts included, so their handlers still fire) is presented again, in order. The split and the plan are pure C below.
//
// The gap is hidden: a snapshot of the whole window covers the screen while the chain is dismissed and the survivors are
// presented again, all without animation; then the closing window's own snapshot fades out under the survivors, which
// therefore never appear to move. The chain is dismissed one controller at a time from the top, each as the top
// presentation (a presenter's dismissal of a whole stack only half-detaches the controllers in the middle, and a page
// sheet left that way can never be presented again). Each survivor is presented again only once its old presentation has detached (UIKit
// can finish detaching a page or form sheet a turn after the dismissal's completion): waited for on the next main-queue
// turns, bounded; a survivor still attached at the bound is reported ended (never left "presented" with nothing on
// screen). A re-presented sheet gets its detents, selected detent and grabber back. VoiceOver moves to the top survivor.
// Every close is logged at info level (subsystem org.astryx.exploration.platform, category `modal`): the counts, the
// chain's classes and the hand-down's duration against the frame time.
//
// Interactive dismissals (a sheet's swipe, the VoiceOver escape) reach only the top window: UIKit routes touches and
// VoiceOver to the top presentation, so a window with others above it is closed only through this function.
//
// The cover always comes off: a re-present UIKit refuses (its completion never runs) is detected on the next turn and the
// survivor is ended, and a run-wide watchdog (AstryxHandDownWatchdogMs) finishes the run whatever happened. Every
// survivor gets its presentation controller's delegate back (not only modal-host windows: another library's sheet keeps
// its swipe and dismissal callbacks). System controllers that run out of process (share sheet, mail and message
// composers, Safari, pickers) are not presented again: they end with the closing window (logged).
#import "AstryxModalHandDown.h"

#import <AstryxPlatform/AstryxSurfacePresenter.h>
#import <QuartzCore/QuartzCore.h>
#import <objc/runtime.h>
#import <os/log.h>

// BEGIN AstryxModalDismissPlan (pure C: packages/react-native/platform/src/__tests__/modalHostDecisions.test.ts compiles it)
#include <stdbool.h>

typedef enum {
  AstryxModalDismissDirect,    /* nothing above: React Native's own dismissal */
  AstryxModalDismissWithOwned, /* only the closing window's own controllers above (an alert it showed): they go with it */
  AstryxModalDismissHandDown,  /* other modal-host windows above: dismiss the chain, present the survivors again */
} AstryxModalDismissPlan;

/** Where the survivors start in the chain above a closing window (bottom to top): the first modal-host window. */
static int AstryxModalSurvivorStart(const bool *isHost, int count)
{
  for (int i = 0; i < count; i++) {
    if (isHost[i]) return i;
  }
  return count;
}

/** How a closing window is dismissed, from what sits above it: `owned` of its own controllers, `survivors` to keep. */
static AstryxModalDismissPlan AstryxModalDismissPlanFor(int owned, int survivors)
{
  if (survivors > 0) return AstryxModalDismissHandDown;
  return owned > 0 ? AstryxModalDismissWithOwned : AstryxModalDismissDirect;
}

/** Main-queue turns a survivor may wait for its old presentation to detach before it is reported ended. */
static const int AstryxHandDownMaxWaitTurns = 30;
/** Milliseconds after which a hand-down finishes no matter what (cover off; survivors not back yet are ended). */
static const int AstryxHandDownWatchdogMs = 1000;
/** Milliseconds a dismissal step above a closing window may take before the chain continues without its completion. */
static const int AstryxHandDownStepMs = 500;
// END AstryxModalDismissPlan

@implementation AstryxModalHandDownHooks
@end

/** A survivor's hand-down: blocks to run when it is over, and whether its owner closed it meanwhile. */
@interface AstryxHandDownMark : NSObject
@property (nonatomic, strong) NSMutableArray *blocks;
@property (nonatomic) BOOL cancelled;
@end

@implementation AstryxHandDownMark
@end

/** The associated-object key of a survivor's AstryxHandDownMark (on the controller itself: never crosses hosts). */
static char AstryxHandingDownKey;

static AstryxHandDownMark *_Nullable AstryxMarkOf(UIViewController *controller)
{
  return controller != nil ? objc_getAssociatedObject(controller, &AstryxHandingDownKey) : nil;
}

BOOL AstryxModalIsHandingDown(UIViewController *controller)
{
  return AstryxMarkOf(controller) != nil;
}

void AstryxModalWhenHandDownEnds(UIViewController *controller, void (^block)(void))
{
  AstryxHandDownMark *mark = AstryxMarkOf(controller);
  if (mark == nil) {
    block();
    return;
  }
  [mark.blocks addObject:[block copy]];
}

void AstryxModalCancelHandDown(UIViewController *controller)
{
  AstryxMarkOf(controller).cancelled = YES;
}

static void AstryxMarkHandingDown(UIViewController *controller)
{
  if (AstryxMarkOf(controller) != nil) return;
  AstryxHandDownMark *mark = [AstryxHandDownMark new];
  mark.blocks = [NSMutableArray array];
  objc_setAssociatedObject(controller, &AstryxHandingDownKey, mark, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
}

static void AstryxHandDownOver(UIViewController *controller)
{
  AstryxHandDownMark *mark = AstryxMarkOf(controller);
  if (mark == nil) return;
  objc_setAssociatedObject(controller, &AstryxHandingDownKey, nil, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
  for (void (^block)(void) in mark.blocks) block();
}

/** The associated-object key marking a controller whose window lets touches through (AstryxModalLetTouchesThrough). */
static char AstryxTouchesThroughKey;

static BOOL AstryxLetsTouchesThrough(UIViewController *controller)
{
  return controller != nil && objc_getAssociatedObject(controller, &AstryxTouchesThroughKey) != nil;
}

/** The container of `controller`'s current presentation stops taking touches, unless a window above lives inside it. */
static void AstryxContainerLetsTouchesThrough(UIViewController *controller)
{
  // Only while presented: the getter would otherwise make a new presentation controller.
  if (controller.presentingViewController == nil && !controller.isBeingPresented) return;
  UIView *container = controller.presentationController.containerView;
  // A window-level container only (over-full-screen, sheets, full screen); a current-context one sits in a page.
  if (container == nil || container.window == nil || container.superview != container.window) return;
  for (UIViewController *above = controller.presentedViewController; above != nil; above = above.presentedViewController) {
    if (above.isViewLoaded && [above.view isDescendantOfView:container]) return;
  }
  container.userInteractionEnabled = NO;
}

void AstryxModalLetTouchesThrough(UIViewController *controller)
{
  if (controller == nil) return;
  objc_setAssociatedObject(controller, &AstryxTouchesThroughKey, @YES, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
  if (controller.isViewLoaded) controller.view.userInteractionEnabled = NO;
  AstryxContainerLetsTouchesThrough(controller);
}

void AstryxModalTakeTouchesAgain(UIViewController *controller)
{
  if (!AstryxLetsTouchesThrough(controller)) return;
  objc_setAssociatedObject(controller, &AstryxTouchesThroughKey, nil, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
  // A new presentation gets a new container; the view's own state (and an inert window's) is restored here.
  if (controller.isViewLoaded) {
    controller.view.userInteractionEnabled = YES;
    controller.view.hidden = NO;
    controller.view.accessibilityElementsHidden = NO;
  }
  // Shown again while its old presentation still stands (the close still waited for the chain): that presentation's
  // container takes touches again too (review dc2682a0).
  if (controller.presentingViewController != nil || controller.isBeingPresented) {
    UIView *container = controller.presentationController.containerView;
    if (container != nil && container.window != nil && container.superview == container.window) container.userInteractionEnabled = YES;
  }
}

static os_log_t AstryxHandDownLog(void)
{
  static os_log_t log;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    log = os_log_create("org.astryx.exploration.platform", "modal");
  });
  return log;
}

/** A sheet's settings that live on its presentation controller (a new one per presentation). */
@interface AstryxSheetState : NSObject
@property (nonatomic, copy) NSArray<UISheetPresentationControllerDetent *> *detents;
@property (nonatomic, copy, nullable) UISheetPresentationControllerDetentIdentifier selected;
@property (nonatomic, copy, nullable) UISheetPresentationControllerDetentIdentifier largestUndimmed;
@property (nonatomic) BOOL grabber;
@end

/** What a survivor's presentation carried that a new presentation controller loses. */
@interface AstryxPresentationState : NSObject
@property (nonatomic, weak, nullable) id<UIAdaptivePresentationControllerDelegate> delegate;
@property (nonatomic, strong, nullable) id sheet;
@end

@implementation AstryxPresentationState
@end

@implementation AstryxSheetState
@end

static id AstryxSheetStateOf(UIViewController *controller)
{
  if (@available(iOS 15.0, *)) {
    UISheetPresentationController *sheet = controller.presentingViewController != nil ? controller.sheetPresentationController : nil;
    if (sheet == nil) return [NSNull null];
    AstryxSheetState *state = [AstryxSheetState new];
    state.detents = sheet.detents;
    state.selected = sheet.selectedDetentIdentifier;
    state.largestUndimmed = sheet.largestUndimmedDetentIdentifier;
    state.grabber = sheet.prefersGrabberVisible;
    return state;
  }
  return [NSNull null];
}

static AstryxPresentationState *AstryxPresentationStateOf(UIViewController *controller)
{
  AstryxPresentationState *state = [AstryxPresentationState new];
  state.delegate = controller.presentingViewController != nil ? controller.presentationController.delegate : nil;
  state.sheet = AstryxSheetStateOf(controller);
  return state;
}

/** A system controller that runs out of process (it cannot be presented again; it ends with the closing window). */
static BOOL AstryxIsSystemController(UIViewController *controller)
{
  static NSArray<NSString *> *names;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    names = @[ @"UIActivityViewController", @"SFSafariViewController", @"MFMailComposeViewController", @"MFMessageComposeViewController",
               @"UIImagePickerController", @"PHPickerViewController", @"UIDocumentPickerViewController", @"UIDocumentBrowserViewController" ];
  });
  for (NSString *name in names) {
    Class cls = NSClassFromString(name);
    if (cls != nil && [controller isKindOfClass:cls]) return YES;
  }
  return NO;
}

static void AstryxApplySheetState(UIViewController *controller, id state)
{
  if (![state isKindOfClass:AstryxSheetState.class]) return;
  if (@available(iOS 15.0, *)) {
    UISheetPresentationController *sheet = controller.sheetPresentationController;
    if (sheet == nil) return;
    AstryxSheetState *saved = state;
    sheet.detents = saved.detents;
    sheet.selectedDetentIdentifier = saved.selected;
    sheet.largestUndimmedDetentIdentifier = saved.largestUndimmed;
    sheet.prefersGrabberVisible = saved.grabber;
  }
}

/** The window's direct subview that holds `view` (a presentation's container). */
static UIView *_Nullable AstryxWindowLevelContainer(UIView *view, UIWindow *window)
{
  UIView *container = view;
  while (container != nil && container.superview != window) container = container.superview;
  return container;
}

@interface AstryxHandDownRun : NSObject
@property (nonatomic, strong) NSArray<UIViewController *> *survivors;
@property (nonatomic, strong) NSArray *sheetStates;
@property (nonatomic, strong) AstryxModalHandDownHooks *hooks;
@property (nonatomic, weak) UIViewController *base;
@property (nonatomic, weak) UIWindow *window;
@property (nonatomic, strong, nullable) UIView *cover;
@property (nonatomic, strong, nullable) UIView *closingSnapshot;
@property (nonatomic) BOOL animated;
@property (nonatomic) CFTimeInterval start;
@property (nonatomic, weak, nullable) UIViewController *lastPresented;
@property (nonatomic) BOOL finished;
/** The survivor being presented (the watchdog ends it and those after it). */
@property (nonatomic) NSUInteger current;
@end

@implementation AstryxHandDownRun
@end

static void AstryxHandDownFinish(AstryxHandDownRun *run)
{
  if (run.finished) return;
  run.finished = YES;
  UIWindow *window = run.window;
  UIView *snapshot = run.closingSnapshot;
  UIViewController *first = nil;
  for (UIViewController *survivor in run.survivors) {
    if (survivor.presentingViewController != nil) {
      first = survivor;
      break;
    }
  }
  // The closing window's snapshot goes under the first survivor and fades out; the full cover goes at once.
  UIView *firstContainer = first != nil && window != nil ? AstryxWindowLevelContainer(first.view, window) : nil;
  if (snapshot != nil && window != nil) {
    if (firstContainer != nil) [window insertSubview:snapshot belowSubview:firstContainer];
    else [window addSubview:snapshot];
  }
  [run.cover removeFromSuperview];
  run.cover = nil;
  if (snapshot != nil) {
    if (run.animated) {
      [UIView animateWithDuration:0.25 animations:^{
        snapshot.alpha = 0;
      } completion:^(BOOL finished) {
        [snapshot removeFromSuperview];
      }];
    } else {
      [snapshot removeFromSuperview];
    }
  }
  UIViewController *top = run.lastPresented;
  if (top != nil) UIAccessibilityPostNotification(UIAccessibilityScreenChangedNotification, top.view);
  os_log_info(AstryxHandDownLog(), "hand-down of %lu window(s) took %.1f ms (frame %.1f ms)", (unsigned long)run.survivors.count,
              (CACurrentMediaTime() - run.start) * 1000, 1000.0 / MAX(1, UIScreen.mainScreen.maximumFramesPerSecond));
}

static void AstryxHandDownEnd(AstryxHandDownRun *run, UIViewController *controller, NSString *why)
{
  os_log_fault(AstryxHandDownLog(), "hand-down: %{public}@ not presented again (%{public}@): ended", NSStringFromClass(controller.class), why);
  if (run.hooks.isHost != nil && run.hooks.isHost(controller) && run.hooks.ended) run.hooks.ended(controller);
  AstryxHandDownOver(controller);
}

static void AstryxHandDownPresent(AstryxHandDownRun *run, NSUInteger index, int waited)
{
  if (run.finished) return;
  run.current = index;
  if (index >= run.survivors.count) {
    AstryxHandDownFinish(run);
    return;
  }
  UIViewController *controller = run.survivors[index];
  if (AstryxIsSystemController(controller)) {
    os_log_info(AstryxHandDownLog(), "hand-down: system controller %{public}@ ends with the closing window", NSStringFromClass(controller.class));
    AstryxHandDownOver(controller);
    AstryxHandDownPresent(run, index + 1, 0);
    return;
  }
  if (AstryxMarkOf(controller).cancelled) {
    // Its owner closed it during the hand-down (checked now, at the moment of presenting again): it stays down.
    os_log_info(AstryxHandDownLog(), "hand-down: %{public}@ closed by its owner meanwhile; not presented again", NSStringFromClass(controller.class));
    AstryxHandDownOver(controller);
    AstryxHandDownPresent(run, index + 1, 0);
    return;
  }
  BOOL host = run.hooks.isHost != nil && run.hooks.isHost(controller);
  UIViewController *top = AstryxTopPresenter(run.base);
  BOOL detached = controller.presentingViewController == nil && !controller.isBeingDismissed;
  BOOL settled = top != nil && !top.isBeingPresented && !top.isBeingDismissed;
  if (!detached || !settled) {
    if (waited >= AstryxHandDownMaxWaitTurns) {
      AstryxHandDownEnd(run, controller, [NSString stringWithFormat:@"still attached after %d turns", waited]);
      AstryxHandDownPresent(run, index + 1, 0);
      return;
    }
    dispatch_async(dispatch_get_main_queue(), ^{
      AstryxHandDownPresent(run, index, waited + 1);
    });
    return;
  }
  if (waited > 0) os_log_info(AstryxHandDownLog(), "hand-down: %{public}@ waited %d turn(s) to detach", NSStringFromClass(controller.class), waited);
  AstryxPresentationState *state = run.sheetStates[index];
  AstryxApplySheetState(controller, state.sheet);
  // Every survivor's presentation delegate comes back (a new presentation controller starts without one); a modal host
  // then sets itself (the same object) in its hook.
  if (state.delegate != nil) controller.presentationController.delegate = state.delegate;
  if (host && run.hooks.willPresentAgain) run.hooks.willPresentAgain(controller);
  run.lastPresented = controller;
  __block BOOL continued = NO;
  void (^next)(void) = ^{
    if (continued) return;
    continued = YES;
    // A survivor that let its touches through (an orphan, a closed window) keeps doing so in its new presentation.
    if (AstryxLetsTouchesThrough(controller)) AstryxContainerLetsTouchesThrough(controller);
    AstryxHandDownOver(controller);
    AstryxHandDownPresent(run, index + 1, 0);
  };
  [top presentViewController:controller animated:NO completion:next];
  // UIKit can refuse a presentation (already presenting, a view outside the window hierarchy) without ever running the
  // completion: checked on the next turn.
  dispatch_async(dispatch_get_main_queue(), ^{
    if (continued || run.finished) return;
    if (controller.presentingViewController != nil) return;  // presenting; its completion continues the run
    AstryxHandDownEnd(run, controller, @"UIKit refused the presentation");
    next();
  });
}

/**
 * Dismiss `chain` (bottom to top) one controller at a time from the top, each as the top presentation, then `done`. A
 * presenter's dismissal of a whole stack only "removes" the controllers in the middle (UIKit animates just the top one):
 * a page sheet removed that way stays attached to its old presenter and can never be presented again (simulator and
 * hosted XCTest, iOS 26.2), so every controller above the closing window is dismissed properly first.
 */
/** Calls `next` on the first main-queue turn where `controller` is detached (no presenter, not being dismissed). */
static void AstryxContinueWhenDetached(UIViewController *controller, void (^next)(void), CFTimeInterval since)
{
  dispatch_async(dispatch_get_main_queue(), ^{
    if (controller.presentingViewController == nil && !controller.isBeingDismissed) {
      next();
      return;
    }
    if (CACurrentMediaTime() - since > AstryxHandDownStepMs / 1000.0) return;  // the step's bound takes over
    AstryxContinueWhenDetached(controller, next, since);
  });
}

static void AstryxDismissFromTop(NSArray<UIViewController *> *chain, NSInteger index, void (^done)(void))
{
  if (index < 0) {
    done();
    return;
  }
  UIViewController *controller = chain[(NSUInteger)index];
  UIViewController *presenter = controller.presentingViewController;
  if (presenter == nil || controller.isBeingDismissed) {
    AstryxDismissFromTop(chain, index - 1, done);
    return;
  }
  // Bounded: a step whose completion UIKit never runs continues after AstryxHandDownStepMs (logged), so the chain (and
  // the closing window's own dismissal and onDismiss after it) always finishes.
  __block BOOL continued = NO;
  void (^next)(void) = ^{
    if (continued) return;
    continued = YES;
    AstryxDismissFromTop(chain, index - 1, done);
  };
  [presenter dismissViewControllerAnimated:NO completion:next];
  // UIKit can be slow to run a non-animated sheet dismissal's completion although the controller is already detached:
  // move on as soon as it is (checked each main-queue turn).
  AstryxContinueWhenDetached(controller, next, CACurrentMediaTime());
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)AstryxHandDownStepMs * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{
    if (continued) return;
    os_log_fault(AstryxHandDownLog(), "dismissing %{public}@ above a closing window: no completion after %d ms; continuing", NSStringFromClass(controller.class), AstryxHandDownStepMs);
    next();
  });
}

/** The controller a transition runs on, on `closing` or above it (a window above being dismissed, `closing` entering). */
static UIViewController *AstryxBusyInChain(UIViewController *closing)
{
  if (closing.isBeingPresented) return closing;
  for (UIViewController *next = closing.presentedViewController; next != nil; next = next.presentedViewController) {
    if (next.isBeingDismissed || next.isBeingPresented) return next;
  }
  return nil;
}

/** How long a close waits for the chain to settle before its window is made inert (it still closes once it settles). */
static const CFTimeInterval AstryxHandDownSettleBound = 3.0;

/**
 * Calls `go(YES)` once nothing moves on or above `closing`, or `go(NO)` when `bound` (s) passes first. Waits on the busy
 * controller's transition coordinator (its completion, then a look on the next turn); without one, a look a frame
 * later. Never spins the main queue.
 */
static void AstryxWhenChainSettles(UIViewController *closing, CFTimeInterval since, CFTimeInterval bound, void (^go)(BOOL settled))
{
  UIViewController *busy = AstryxBusyInChain(closing);
  if (busy == nil) {
    go(YES);
    return;
  }
  if (CACurrentMediaTime() - since > bound) {
    go(NO);
    return;
  }
  __block BOOL looked = NO;
  void (^lookAgain)(void) = ^{
    if (looked) return;
    looked = YES;
    dispatch_async(dispatch_get_main_queue(), ^{
      AstryxWhenChainSettles(closing, since, bound, go);
    });
  };
  id<UIViewControllerTransitionCoordinator> coordinator = busy.transitionCoordinator;
  if (coordinator != nil) {
    [coordinator animateAlongsideTransition:nil completion:^(__unused id<UIViewControllerTransitionCoordinatorContext> context) {
      lookAgain();
    }];
  }
  // A frame later without a coordinator; with one, a slower look in case its completion never comes.
  const int64_t later = (coordinator != nil ? 250 : 16) * (int64_t)NSEC_PER_MSEC;
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, later), dispatch_get_main_queue(), lookAgain);
}

static AstryxModalHandDownCounts AstryxModalCloseWindowNow(UIViewController *closing, BOOL animated, AstryxModalHandDownHooks *hooks,
                                                          void (^direct)(void (^_Nullable completion)(void)), void (^_Nullable completion)(void));

AstryxModalHandDownCounts AstryxModalCloseWindow(UIViewController *closing, BOOL animated, AstryxModalHandDownHooks *hooks,
                                                 void (^direct)(void (^_Nullable completion)(void)), void (^_Nullable completion)(void))
{
  // UIKit refuses a dismissal while a transition runs on the closing window or above it: a window above still being
  // dismissed (a replaced sheet leaves with its replacer, whose window closed in the same commit), or
  // the closing window still entering. The refused dismissal never completes, so the window stayed presented — invisible,
  // its sheet gone — and took every tap. The close waits for the chain to settle and then runs. From the close on, the
  // window lets every touch through to the page below (before, the page took no tap until the chain had
  // settled, up to the bound, as after a finished dismissal in UIKit it does at once); a chain still moving after the
  // bound also hides it and silences it to VoiceOver until it settles.
  if (AstryxBusyInChain(closing) != nil) {
    os_log_info(AstryxHandDownLog(), "closing %{public}@ waits for a transition on or above it", NSStringFromClass(closing.class));
    AstryxModalLetTouchesThrough(closing);
    AstryxWhenChainSettles(closing, CACurrentMediaTime(), AstryxHandDownSettleBound, ^(BOOL settled) {
      if (settled) {
        AstryxModalCloseWindowNow(closing, animated, hooks, direct, completion);
        return;
      }
      os_log_error(AstryxHandDownLog(), "closing %{public}@: the chain still moves after %.1f s; hidden until it settles", NSStringFromClass(closing.class), AstryxHandDownSettleBound);
      if (closing.isViewLoaded) {
        closing.view.hidden = YES;
        closing.view.accessibilityElementsHidden = YES;
      }
      AstryxModalLetTouchesThrough(closing);
      AstryxWhenChainSettles(closing, CACurrentMediaTime(), INFINITY, ^(__unused BOOL settledLater) {
        AstryxModalCloseWindowNow(closing, animated, hooks, direct, completion);
      });
    });
    return (AstryxModalHandDownCounts){0, 0, 0};
  }
  return AstryxModalCloseWindowNow(closing, animated, hooks, direct, completion);
}

static AstryxModalHandDownCounts AstryxModalCloseWindowNow(UIViewController *closing, BOOL animated, AstryxModalHandDownHooks *hooks,
                                                          void (^direct)(void (^_Nullable completion)(void)), void (^_Nullable completion)(void))
{
  // Gone by another path while the close waited: nothing to dismiss (UIKit would run no completion); the owner learns
  // it is gone.
  if (closing.presentingViewController == nil && !closing.isBeingDismissed) {
    AstryxModalCancelHandDown(closing);
    if (completion) completion();
    return (AstryxModalHandDownCounts){0, 0, 0};
  }
  // The chain above, bottom to top (a controller being dismissed included: it is still attached).
  NSMutableArray<UIViewController *> *above = [NSMutableArray array];
  for (UIViewController *next = closing.presentedViewController; next != nil; next = next.presentedViewController) [above addObject:next];
  int count = (int)above.count;
  bool *isHost = count > 0 ? (bool *)calloc((size_t)count, sizeof(bool)) : NULL;
  NSMutableArray<NSString *> *names = [NSMutableArray array];
  for (int i = 0; i < count; i++) {
    isHost[i] = hooks.isHost != nil && hooks.isHost(above[(NSUInteger)i]);
    [names addObject:[NSString stringWithFormat:@"%@%s", NSStringFromClass(above[(NSUInteger)i].class), isHost[i] ? "(host)" : ""]];
  }
  int start = AstryxModalSurvivorStart(isHost, count);
  free(isHost);
  AstryxModalHandDownCounts counts = {.above = (NSUInteger)count, .owned = (NSUInteger)start, .survivors = (NSUInteger)(count - start)};
  AstryxModalDismissPlan plan = AstryxModalDismissPlanFor(start, count - start);
  os_log_info(AstryxHandDownLog(), "closing %{public}@: %d above [%{public}@], %d owned, %d surviving", NSStringFromClass(closing.class), count,
              [names componentsJoinedByString:@", "], start, count - start);
  UIViewController *presenter = closing.presentingViewController;
  if (plan == AstryxModalDismissDirect || presenter == nil) {
    direct(completion);
    return counts;
  }
  if (plan == AstryxModalDismissWithOwned) {
    // What the closing window presented goes first (from the top), then the closing window.
    AstryxDismissFromTop(above, count - 1, ^{
      __block BOOL completed = NO;
      [presenter dismissViewControllerAnimated:animated completion:^{
        if (completed) return;
        completed = YES;
        if (completion) completion();
      }];
      // Bounded as the hand-down: React Native's completion (onDismiss, VoiceOver focus) runs whatever UIKit does.
      dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)AstryxHandDownWatchdogMs * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{
        if (completed) return;
        completed = YES;
        os_log_fault(AstryxHandDownLog(), "closing window with its own controllers: no completion after %d ms; completing", AstryxHandDownWatchdogMs);
        if (completion) completion();
      });
    });
    return counts;
  }
  AstryxHandDownRun *run = [AstryxHandDownRun new];
  run.start = CACurrentMediaTime();
  run.hooks = hooks;
  run.base = presenter;
  run.animated = animated;
  run.survivors = [above subarrayWithRange:NSMakeRange((NSUInteger)start, (NSUInteger)(count - start))];
  // Marked before they are dismissed: their presenters see the disappearance as a hand-down, not as gone.
  for (UIViewController *survivor in run.survivors) AstryxMarkHandingDown(survivor);
  NSMutableArray *states = [NSMutableArray array];
  for (UIViewController *survivor in run.survivors) [states addObject:AstryxPresentationStateOf(survivor)];
  run.sheetStates = states;
  UIWindow *window = closing.view.window;
  run.window = window;
  if (window != nil) {
    UIView *closingSnapshot = [closing.view snapshotViewAfterScreenUpdates:NO];
    closingSnapshot.frame = [closing.view convertRect:closing.view.bounds toView:window];
    closingSnapshot.userInteractionEnabled = NO;
    run.closingSnapshot = closingSnapshot;
    UIView *cover = [window snapshotViewAfterScreenUpdates:NO];
    cover.frame = window.bounds;
    [window addSubview:cover];
    run.cover = cover;
  }
  // Everything above goes first, from the top (each a proper dismissal), then the closing window, without animation.
  AstryxDismissFromTop(above, count - 1, ^{
    [presenter dismissViewControllerAnimated:NO completion:^{
      if (completion) completion();
      AstryxHandDownPresent(run, 0, 0);
    }];
  });
  // Whatever happens, the run finishes: the cover comes off and survivors not back yet are ended.
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)AstryxHandDownWatchdogMs * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{
    if (run.finished) return;
    os_log_fault(AstryxHandDownLog(), "hand-down: watchdog after %d ms", AstryxHandDownWatchdogMs);
    for (NSUInteger i = run.current; i < run.survivors.count; i++) {
      UIViewController *survivor = run.survivors[i];
      if (survivor.presentingViewController == nil) AstryxHandDownEnd(run, survivor, @"watchdog");
      else AstryxHandDownOver(survivor);
    }
    AstryxHandDownFinish(run);
  });
  return counts;
}
