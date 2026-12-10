// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxModalHostView: React Native's Modal host (RCTModalHostViewComponentView), presenting from the TOP of the
// presentation stack that starts at its page's view controller instead of from the page itself.
//
// Why: React Native presents a Modal from `[self reactViewController]`. When that controller already presents another
// Modal (a drawn sheet open, a second one opened from elsewhere in the tree — another tab's stack, a modal route), UIKit
// refuses the second presentation, so the library had to draw every drawn sheet of a tree in ONE shared window, whose
// content then renders at the first sheet's place and reads its providers. Presenting from the top (AstryxTopPresenter:
// the page's controller, then each controller it presents, skipping one being dismissed) makes sibling windows legal: each
// sheet keeps its own window at its own place in the tree. The walk starts at the page's own controller, so it never
// leaves a Preview container (a project's windows present inside it).
//
// Everything else is React Native's: this class overrides only the two methods RCTModalHostViewComponentView documents
// for subclasses (present/dismiss), and its shadow node reuses React Native's C++ props, event emitter and state types
// (AstryxModalHostShadowNode.h), so presentation styles, orientations, swipe dismissal, onShow/onDismiss, onRequestClose
// and VoiceOver focus save/restore behave as React Native's Modal.
//
// The presentation itself (from the top, deferred while a transition runs, the hand-down on close) lives in
// AstryxModalHostSurfaceView, engine-free; this subclass hands it React Native's controller and base.
//
// Dismissal order: UIKit dismisses a controller together with everything it presents. Closing a window that has other
// windows above it goes through AstryxModalCloseWindow (AstryxModalHandDown.mm): its own controllers (an alert it showed)
// go with it, the other modal-host windows above (and what they present) are presented again in order without visible
// movement. Each surviving host ends in exactly one state: presented again (registry entry, controller, presentation
// delegate re-set) or ended (registry entry removed, React Native's host told it is no longer presented, `onDismiss`
// sent to JavaScript). A host whose controller is no longer presented when React Native closes it completes at once.
// A closed window that UIKit cannot dismiss yet lets every touch through to the page below (AstryxModalCloseWindow).
//
// Main queue only. Simulator evidence only; not a device, accessibility or support claim.
#import "AstryxModalHostView.h"
#import "AstryxModalOwnerGone.h"
#import "AstryxModalHostShadowNode.h"
#import "AstryxModalHostSurfaceView.h"

#import <React/UIView+React.h>
#import <os/log.h>

using namespace facebook::react;

namespace facebook::react {
extern const char AstryxModalHostComponentName[] = "AstryxModalHost";
}

static os_log_t AstryxModalLog(void)
{
  static os_log_t log;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    log = os_log_create("org.astryx.exploration.platform", "modal");
  });
  return log;
}

@interface AstryxModalHostView () <AstryxModalHostEvents>
@end

@implementation AstryxModalHostView {
  /** The engine-free presentation: React Native's controller goes through it (never in the view tree). */
  AstryxModalHostSurfaceView *_surface;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxModalHostComponentDescriptor>();
}

- (AstryxModalHostSurfaceView *)surface
{
  if (_surface == nil) {
    _surface = [[AstryxModalHostSurfaceView alloc] initWithFrame:CGRectZero];
    _surface.eventSink = self;
    _surface.presentationDelegate = self;
    // The surface stays out of the view tree: a deferred presentation checks this view's window.
    _surface.hostView = self;
  }
  return _surface;
}

#pragma mark Owner gone (AstryxModalOwnerGone.h)

// No window outlives this host: React Native's handling first (it starts its dismissal and adds its snapshot), then the
// guarantee; before recycling forgets the controller; when invalidated.
- (void)didMoveToSuperview
{
  [super didMoveToSuperview];
  if (self.superview == nil) AstryxModalHostOwnerGone(self);
}

- (void)prepareForRecycle
{
  AstryxModalHostOwnerGone(self);
  [super prepareForRecycle];
}

- (void)invalidate
{
  AstryxModalHostOwnerGone(self);
  [super invalidate];
}

- (void)presentViewController:(UIViewController *)modalViewController animated:(BOOL)animated completion:(void (^)(void))completion
{
  if (![[self surface] presentController:modalViewController fromBase:[self reactViewController] animated:animated completion:completion]) {
    // No page controller yet (React Native's own path then does nothing either).
    [super presentViewController:modalViewController animated:animated completion:completion];
  }
}

- (void)dismissViewController:(UIViewController *)modalViewController animated:(BOOL)animated completion:(void (^)(void))completion
{
  [[self surface] dismissController:modalViewController
                           animated:animated
                         completion:completion
                            dismiss:^(void (^done)(void)) {
                              [super dismissViewController:modalViewController animated:animated completion:done];
                            }];
}

#pragma mark - Events (AstryxModalHostEvents)

/** A hand-down could not present this host's window again: React Native's host and JavaScript learn it is gone. */
- (void)onDismiss
{
  @try {
    // React Native's own flag (RCTModalHostViewComponentView's `_isPresented`), so a later `visible` presents again.
    [self setValue:@NO forKey:@"isPresented"];
  } @catch (NSException *exception) {
    os_log_fault(AstryxModalLog(), "modal host: could not reset React Native's presented flag (%{public}@)", exception.reason);
  }
  if (_eventEmitter) {
    std::static_pointer_cast<const ModalHostViewEventEmitter>(_eventEmitter)->onDismiss(ModalHostViewEventEmitter::OnDismiss{});
  }
}

// React Native's own controller and host send these; the surface only ends a window (onDismiss above).
- (void)onRequestClose
{
}

- (void)onShow
{
}

- (void)onOrientationChange:(AstryxModalHostSeamOrientationChangeEventOrientation)orientation
{
}

@end
