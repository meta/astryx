// Copyright (c) Meta Platforms, Inc. and affiliates.

// The windows a Preview project and the host's chrome draw in (docs: the Preview-like-standalone design, README
// § Preview boundary). On each window scene:
//
//   app window       UIWindowLevelNormal       the host app (its Preview route stays underneath while a project runs)
//   project window   UIWindowLevelNormal + 1   AstryxPreviewHostView's container as root: the project's whole UI, and
//                                              everything it presents (from that root, over that window only)
//   chrome window    UIWindowLevelNormal + 2   the host's own controls above every project presentation: the Preview's
//                                              exit control (AstryxOverlayWindowHost) and the host's consent sheets
//
// The chrome window never becomes key (a project's first responder and keyboard stay), passes every touch outside its
// own content through to the windows below unless it blocks touches (while a consent sheet is up: no tap reaches the
// project), carries the accessibility identifier `preview-nub-window`, and forwards the status bar, home indicator and
// orientation to the project window's root while a project shows (else to the app window's root).
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

/** The window a Preview project draws in (UIWindowLevelNormal + 1); AstryxPreviewHostView creates and releases it. */
@interface AstryxProjectWindow : UIWindow
@end

/**
 * The host's chrome window on a scene (UIWindowLevelNormal + 2). Hidden whenever no project shows and it holds no
 * content, so outside Preview it decides nothing (status bar, home indicator, orientation, vertical bar).
 */
@interface AstryxChromeWindow : UIWindow
/** Takes every touch (and is modal to VoiceOver) instead of passing touches outside its content through. */
@property (nonatomic) BOOL blocksTouches;
/** The app window the chrome stands over (the overlay host's own window): its root answers when no project shows. */
@property (nonatomic, weak, nullable) UIWindow *appWindow;
/** Shows or hides the window for what it holds: shown while a project shows or its root has content. */
- (void)updateVisibility;
@end

/** Blocks touches for the duration of a host sheet (consent): counted, so overlapping sheets keep it until the last ends. */
FOUNDATION_EXPORT void AstryxChromeBeginBlocking(AstryxChromeWindow *chrome);
FOUNDATION_EXPORT void AstryxChromeEndBlocking(AstryxChromeWindow *chrome);

/** Asks the scene's chrome root (if it shows) to re-read the status bar, home indicator and vertical bar. */
FOUNDATION_EXPORT void AstryxChromeSetNeedsSystemBarsUpdate(UIWindowScene *_Nullable scene);

/** The scene's chrome window, made on first use (nil without a scene). */
FOUNDATION_EXPORT AstryxChromeWindow *_Nullable AstryxChromeWindowForScene(UIWindowScene *_Nullable scene);

/** The chrome window if the scene has one (never made here). */
FOUNDATION_EXPORT AstryxChromeWindow *_Nullable AstryxExistingChromeWindowForScene(UIWindowScene *_Nullable scene);

/** Records that `window` shows (or no longer shows) a project on its scene: the chrome forwards to it while it shows. */
FOUNDATION_EXPORT void AstryxNoteProjectWindowShown(AstryxProjectWindow *window, BOOL shown);

/** The project window showing on `scene`, if any. */
FOUNDATION_EXPORT AstryxProjectWindow *_Nullable AstryxShownProjectWindowForScene(UIWindowScene *_Nullable scene);

/**
 * Where the app's own runtime presents while a project window shows on the scene of `window`: the chrome window's root,
 * set to block touches until the presentation goes (never into the project window, never invisibly under it). Nil when
 * no project shows there (the app presents as it always does).
 */
FOUNDATION_EXPORT UIViewController *_Nullable AstryxAppPresenterOverProject(UIWindow *_Nullable window);

/**
 * The window walk (tests and device evidence): every controller on `scene`'s windows (children and presented chains)
 * that crosses — a controller of a project's boundary in the app's or the chrome's windows, or a controller presented
 * for the app inside a project's window — described one per entry. Empty: no crossing in either direction.
 */
FOUNDATION_EXPORT NSArray<NSString *> *AstryxWindowCrossings(UIWindowScene *_Nullable scene);

/** Counts for tests: the project windows on `scene` that are visible. */
FOUNDATION_EXPORT NSUInteger AstryxVisibleProjectWindowCount(UIWindowScene *_Nullable scene);

/**
 * Whether `view` belongs to a Preview project's runtime, failing closed (the one rule every app-only view behaviour
 * reads: the system menu's custom preview card, the web view's link menu). The registry's namespace resolver decides when
 * it answers (`app`: the app's; anything else: a project's). When it has no answer, the view is a project's if it is in a
 * project window (AstryxProjectWindow), under a project's boundary controller, or inside a project host view (the
 * embedded path) — a lookup miss never gives a project the app's behaviour. A nil view is a project's (nothing proves
 * otherwise). Main thread.
 */
FOUNDATION_EXPORT BOOL AstryxViewBelongsToProject(UIView *_Nullable view);

NS_ASSUME_NONNULL_END
