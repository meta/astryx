// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxGestureRootView: a View around the app with one recognizer (the menu guard) that never takes a touch.
//
// With a UIMenu on screen (react-native-screens' header menu items are UIBarButtonItem menus), iOS 26 lets the touch
// that dismisses it through to the content below (`_UIPassthroughScrollInteraction`, so a drag still scrolls). UIKit's
// own views get that touch late and then cancelled (a passthrough gate recognizer on the window delays touches to
// views), so a cell or button under the menu does nothing. React Native's touch handler is a gesture recognizer, not a
// view: it sees the touch at once and to its end, so a Pressable under the menu fired (measured on the iOS 27
// simulator: a tap outside the doc site's category menu dismissed it and pushed the Browse row under the finger).
//
// The guard begins nothing: in touchesBegan it checks whether a context-menu container is on screen in the touch's
// window scene and, if so, cancels React's touch handler for this touch on the next main-queue turn (after React has
// registered the touch), the way React Native cancels its own touches when a native recognizer takes over
// (RCTSurfaceTouchHandler disable + re-enable → touchCancel to JS, so Pressability ends the press with no onPress).
// Then it fails. Native scrolling under the menu is untouched.
//
// The menu is recognised by UIKit's private container class name (`_UIContextMenuContainerView`): there is no public
// "a menu is presented" query for bar-button menus. If UIKit renames it, the guard does nothing (the tap-through
// returns); it never blocks a touch. Simulator evidence only; not device qualification.
//
// Only a menu that is up counts, and only once (build 34: a menu's first tap did nothing). A container
// can outlive its menu: during the dismiss animation (its presentation layer fades while the model alpha is already
// final) and after it, until UIKit tears it down. Counting such a container cancelled the next tap anywhere on the
// screen. So a container counts only while it is shown, takes touches, is visible in its presentation layer and still
// holds a visible view (the menu's platter); and the guard cancels one touch per container: the touch that dismisses
// a menu ends it, so a later touch that still finds the same container is not cancelled (`AstryxMenuGuardShouldCancel`,
// pure C: src/__tests__/menuGuardDecision.test.ts compiles and runs it).
#import "AstryxGestureRootView.h"

#import <UIKit/UIGestureRecognizerSubclass.h>
#import <react/renderer/components/AstryxPlatformSpec/ComponentDescriptors.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>
#import <react/renderer/components/AstryxPlatformSpec/RCTComponentViewHelpers.h>

using namespace facebook::react;

// BEGIN AstryxMenuGuardDecision (pure C: packages/react-native/platform/src/__tests__/menuGuardDecision.test.ts compiles it)
#include <stdbool.h>

/** What the guard reads of one menu container. */
typedef struct {
  bool hidden;
  float alpha;              /* the view's alpha (the model value: already 0 when a fade-out starts) */
  float presentedOpacity;   /* the layer as drawn now (its presentation layer; the model opacity when none) */
  bool takesTouches;        /* userInteractionEnabled */
  int visibleContentViews;  /* subviews shown, not transparent and not empty: the menu's platter */
} AstryxMenuContainerState;

/** Whether this container is a menu that is up now (not one that is leaving or has left). */
static inline bool AstryxMenuContainerIsUp(AstryxMenuContainerState state)
{
  return !state.hidden && state.alpha > 0.01f && state.presentedOpacity > 0.01f && state.takesTouches && state.visibleContentViews > 0;
}

/**
 * Whether to cancel React's handling of a touch: a menu is up, and this touch is not a second one on the container whose
 * dismissing touch was already cancelled (that touch dismissed the menu; a container still there afterwards is leaving).
 */
static inline bool AstryxMenuGuardShouldCancel(bool menuIsUp, bool alreadyCancelledForThisContainer)
{
  return menuIsUp && !alreadyCancelledForThisContainer;
}
// END AstryxMenuGuardDecision

static BOOL AstryxIsMenuContainerClass(UIView *view)
{
  return [NSStringFromClass([view class]) containsString:@"ContextMenuContainerView"];
}

static AstryxMenuContainerState AstryxMenuContainerStateOf(UIView *view)
{
  CALayer *drawn = view.layer.presentationLayer ?: view.layer;
  int visible = 0;
  for (UIView *child in view.subviews) {
    if (!child.hidden && child.alpha > 0.01 && !CGRectIsEmpty(child.bounds)) visible += 1;
  }
  return (AstryxMenuContainerState){
      .hidden = view.hidden,
      .alpha = (float)view.alpha,
      .presentedOpacity = drawn.opacity,
      .takesTouches = view.userInteractionEnabled,
      .visibleContentViews = visible,
  };
}

/** The system context menu (UIMenu) container that is up in the window's scene, or nil. */
static UIView *_Nullable AstryxPresentedMenuContainer(UIWindow *_Nullable window)
{
  if (!window) return nil;
  NSArray<UIWindow *> *windows = window.windowScene ? window.windowScene.windows : @[ window ];
  for (UIWindow *candidate in windows) {
    for (UIView *subview in candidate.subviews) {
      if (AstryxIsMenuContainerClass(subview) && AstryxMenuContainerIsUp(AstryxMenuContainerStateOf(subview))) return subview;
    }
  }
  return nil;
}

/** React Native's touch handler above `view` (RCTSurfaceTouchHandler, on the surface view). */
static UIGestureRecognizer *_Nullable AstryxReactTouchHandler(UIView *_Nullable view)
{
  Class handlerClass = NSClassFromString(@"RCTSurfaceTouchHandler");
  if (!handlerClass) return nil;
  for (UIView *current = view; current; current = current.superview) {
    for (UIGestureRecognizer *recognizer in current.gestureRecognizers) {
      if ([recognizer isKindOfClass:handlerClass]) return recognizer;
    }
  }
  return nil;
}

/** The container whose dismissing touch was cancelled last (weak: gone with the container). */
static __weak UIView *AstryxLastCancelledContainer = nil;

@interface AstryxMenuGuardRecognizer : UIGestureRecognizer
@end

@implementation AstryxMenuGuardRecognizer

- (void)touchesBegan:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event
{
  [super touchesBegan:touches withEvent:event];
  UIView *container = AstryxPresentedMenuContainer(touches.anyObject.window);
  // A touch with no menu up (the tap that opens the next one) forgets the container: should UIKit present the next menu
  // in the same container object, its dismissing touch is cancelled too.
  if (container == nil) AstryxLastCancelledContainer = nil;
  if (AstryxMenuGuardShouldCancel(container != nil, container != nil && container == AstryxLastCancelledContainer)) {
    AstryxLastCancelledContainer = container;
    __weak UIView *view = self.view;
    dispatch_async(dispatch_get_main_queue(), ^{
      UIGestureRecognizer *handler = AstryxReactTouchHandler(view);
      if (!handler || !handler.enabled) return;
      handler.enabled = NO;
      handler.enabled = YES;
    });
  }
  self.state = UIGestureRecognizerStateFailed;
}

@end

@interface AstryxGestureRootView () <UIGestureRecognizerDelegate>
@end

@implementation AstryxGestureRootView {
  AstryxMenuGuardRecognizer *_guard;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxGestureRootViewComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const AstryxGestureRootViewProps>();
    _props = defaultProps;
    _guard = [[AstryxMenuGuardRecognizer alloc] initWithTarget:nil action:nil];
    _guard.name = @"AstryxMenuGuard";
    _guard.cancelsTouchesInView = NO;
    _guard.delaysTouchesBegan = NO;
    _guard.delaysTouchesEnded = NO;
    _guard.delegate = self;
    [self addGestureRecognizer:_guard];
  }
  return self;
}

- (BOOL)gestureRecognizer:(UIGestureRecognizer *)gestureRecognizer
    shouldRecognizeSimultaneouslyWithGestureRecognizer:(UIGestureRecognizer *)otherGestureRecognizer
{
  return YES;
}

@end
