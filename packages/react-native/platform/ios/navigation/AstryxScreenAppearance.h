// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. A stack screen's own `appearance` and the chrome that follows the
// top screen: the navigation bar, the status bar and a tabs host's tab bar.
//
// Measured with a plain UIKit app on the iOS 26.2 simulator, every frame at 60 fps (experiments/
// uikit-screen-appearance): the screen controller's overrideUserInterfaceStyle carries its
// content, large title and status bar through UIKit's push and pop, but iOS 26's Liquid Glass bar buttons and tab bar
// follow the BAR's and the tab bar CONTROLLER's styles, not the screen's — so those two follow the top screen, set inside
// the transition coordinator's alongside animation (glyphs and tints cross-fade with the push; the glass then eases its
// material to the content). An interactive back keeps the bars in the top screen's style until it commits: switched at
// its start, the back button showed the destination's style for the whole gesture and stayed so for 20+ frames after a
// cancel. The status bar during an interactive back follows the page under the time (the same
// reference with the status bar forwarded to the top controller and nothing else): the glyphs take the destination's
// style the moment the leaving page's rounded corner uncovers the time (11.2-12.2% of the width at 60 Hz) and the
// leaving page's back as it covers it again on a cancel (10.0%), never drawn against a background of their own tone.
// Held until the gesture committed, they drew white on the light destination for most of the swipe; switched at its
// start (asking the top controller throughout), dark on a dark leaving page for its first ~13%. So the
// stack follows the leaving page's on-screen position frame by frame and hands over where its rounded corner has
// cleared the time glyph (14% of the width; at 11%, the glyph switched with half of it still on the leaving page for
// 3-7 frames).
// A text field inside a screen with its own style draws, and gets its keyboard (keyboardAppearance default), in that
// style: the screen view sits inside the controller's view, so the controller's overrideUserInterfaceStyle reaches it.

#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

/** When the chrome takes a new top screen's style. */
typedef NS_ENUM(NSInteger, AstryxScreenStyleMoment) {
  /** No transition: at once. */
  AstryxScreenStyleMomentNow,
  /** A push or pop that animates by itself: inside the transition coordinator's alongside animation. */
  AstryxScreenStyleMomentAlongside,
  /** An interactive back: the bars only once the interaction ends and completes; a cancel keeps the top screen's style. */
  AstryxScreenStyleMomentOnCommit,
};

/** The moment for a transition (`hasCoordinator`: a push or pop is running; `interactive`: driven by a gesture). Pure. */
FOUNDATION_EXTERN AstryxScreenStyleMoment AstryxScreenStyleMomentFor(BOOL hasCoordinator, BOOL interactive);

/** `appearance` as a style: 'light' / 'dark' → Light / Dark, anything else Unspecified (the screen follows its host). Pure. */
FOUNDATION_EXTERN UIUserInterfaceStyle AstryxScreenStyleFromName(NSString *_Nullable name);

/**
 * The fraction of the screen's width an interactive back's leaving page has moved when the status bar hands over to the
 * destination (and back on a cancel): where its rounded corner uncovers the time.
 */
FOUNDATION_EXTERN const CGFloat AstryxStatusBarHandoverFraction;

/**
 * Whether the status bar still asks the screen being left during an interactive back: its page, moved `translation` pt
 * (either direction) across a stack `width` pt wide, still covers the time. Pure.
 */
FOUNDATION_EXTERN BOOL AstryxStackStatusBarHoldsLeaving(CGFloat translation, CGFloat width);

/** The controller a stack's status bar asks: the held leaving screen while there is one, else the top. Pure. */
FOUNDATION_EXTERN UIViewController *_Nullable AstryxStackStatusBarChild(UIViewController *_Nullable top, UIViewController *_Nullable heldLeaving);

/**
 * The style a tab bar controller takes: the selected stack's top screen's own (`screen`) when it has one, else the host's
 * (`host`). Pure.
 */
FOUNDATION_EXTERN UIUserInterfaceStyle AstryxTabBarStyleFor(UIUserInterfaceStyle host, UIUserInterfaceStyle screen);

/**
 * The style a tab's own controller is pinned to while the tab bar controller carries a screen's style, so the tab's
 * content keeps the host's: none (Unspecified, nothing to pin) without a screen style, or when the controller sets its own
 * (`own`); otherwise the host's style resolved for its context (`resolvedHost`: the host's, or the context's when the host
 * follows it). Pure.
 */
FOUNDATION_EXTERN UIUserInterfaceStyle AstryxTabChildPinFor(UIUserInterfaceStyle screen, UIUserInterfaceStyle own, UIUserInterfaceStyle resolvedHost);

/** A container that follows a child stack's top screen's style (the tabs host's tab bar controller, revision 6). */
@protocol AstryxScreenStyleFollower <NSObject>
/** The stack in `navigation` switched its bar to its top screen's `style` (Unspecified: the top screen has none). */
- (void)astryx_stack:(UINavigationController *)navigation didSwitchTopScreenStyle:(UIUserInterfaceStyle)style;
@end

/** A controller that carries a screen's own appearance apart from its overrideUserInterfaceStyle (which may be a pin). */
@protocol AstryxScreenAppearanceCarrier <NSObject>
@property (nonatomic, readonly) UIUserInterfaceStyle astryx_screenAppearanceStyle;
@end

/** The appearance `controller` asks for: a carrier's own, else its overrideUserInterfaceStyle. */
FOUNDATION_EXTERN UIUserInterfaceStyle AstryxScreenStyleOf(UIViewController *_Nullable controller);

/**
 * The style a stack screen without an appearance is pinned to while its navigation controller carries another screen's
 * (so it keeps the host's): none without a screen style on the stack, or for a screen with its own; else the host's style
 * resolved for its context. Pure (the same rule as AstryxTabChildPinFor).
 */
FOUNDATION_EXTERN UIUserInterfaceStyle AstryxStackScreenPinFor(UIUserInterfaceStyle stackScreenStyle, UIUserInterfaceStyle own, UIUserInterfaceStyle resolvedHost);

/** The style the top screen of the stack in `controller` (a navigation controller, or a container holding one) asks for. */
FOUNDATION_EXTERN UIUserInterfaceStyle AstryxTopScreenStyleIn(UIViewController *_Nullable controller);

NS_ASSUME_NONNULL_END
