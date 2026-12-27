// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxStackHostSurfaceView: the iOS stack host (the navigation design §3.2, host contract §3.6), free of any engine
// (AstryxStackHostSurfaceView.mm describes the behaviour). It owns a UINavigationController and adopts the generated
// AstryxStackHostHost: an engine sets the changed props, then calls didUpdateProps once per update; the events go to
// `eventSink`.
//
// The engine places this view (the navigation controller's view fills it) and hands it its screens in the router's
// order (-insertScreen:atIndex: / -removeScreen:, AstryxStackScreenSurfaceView); it calls -contentDidChange after each
// batch of view-tree changes (the stack reconciles with the screens then) and -tearDown when it deletes the host.
#import <UIKit/UIKit.h>

#import <AstryxPlatform/AstryxStackHostHost.h>

NS_ASSUME_NONNULL_BEGIN

@class AstryxStackHostSurfaceView;
@class AstryxStackScreenSurfaceView;

/** What the stack asks of its engine beyond the seam's events. */
@protocol AstryxStackHostEngine <NSObject>
/** A back swipe began: the engine cancels its touch in progress inside `navigationView` (a press under the finger must
 *  not fire), as a scroll view's drag does. */
- (void)stackHost:(AstryxStackHostSurfaceView *)host cancelTouchesIn:(UIView *)navigationView;
@end

@interface AstryxStackHostSurfaceView : UIView <AstryxStackHostHost>
@property (nonatomic, weak, nullable) id<AstryxStackHostEngine> engine;

/** A screen joined the router's list at `index` (screens only; React's order), or left it. */
- (void)insertScreen:(AstryxStackScreenSurfaceView *)screen atIndex:(NSUInteger)index;
- (void)removeScreen:(AstryxStackScreenSurfaceView *)screen;
/** After each batch of the engine's view-tree changes: the stack reconciles, and each screen looks at its content again. */
- (void)contentDidChange;
/** The engine deleted the host: the containment goes, and every screen's controller with it. */
- (void)tearDown;

/** The stack holds more than one screen. */
@property (nonatomic, readonly) BOOL hasScreenBelowTop;
/** The router's stack has an active screen below this one (it is not the stack's root). */
- (BOOL)hasScreenBelow:(AstryxStackScreenSurfaceView *)screen;
/** The back button or the VoiceOver escape on the top screen: pops when `canPop`, else reports onBackPrevented. */
- (void)backRequestedFromScreen:(AstryxStackScreenSurfaceView *)screen source:(NSString *)source;
/** `screen`'s `appearance` changed: the chrome follows it now when it is the settled top. */
- (void)screenAppearanceDidChange:(AstryxStackScreenSurfaceView *)screen;
/** The screen took another content scroll view (its scroll target moved to another list, or the list re-mounted): the
 *  top screen's settled change calls didShowHandler, so the tabs host follows the new scroll view. */
- (void)screenContentScrollViewDidChange:(AstryxStackScreenSurfaceView *)screen;
/** A tab re-select could not pop to the root (`popToRootEnabled` false): reports onBackPrevented (`reselect`). */
- (void)reportReselectPrevented;
/** The stack's navigation controller (a tab holding only this stack installs it as the tab's controller). */
@property (nonatomic, readonly) UINavigationController *stackNavigationController;
/**
 * A container holds the navigation controller (the tabs host, as a tab's view controller, §3.1): the host then
 * neither adds it to the view controller above it nor puts its view inside itself, and it reconciles whether or not
 * this view is in a window. NO gives the controller back (the host re-attaches it when it is in a window).
 */
@property (nonatomic, getter=isAdopted) BOOL adopted;
/** Called after every settled transition, and when the top screen takes another content scroll view (the tabs host
 *  re-reads the tab's scroll view for minimize). */
@property (nonatomic, copy, nullable) void (^didShowHandler)(void);
/**
 * Called beside each native pop event the host sends (tests and the order log): `popStart` with its source (`gesture`,
 * `key`, `button`) and `gestureCancel` (source nil), with the leaving screen's route key.
 */
@property (nonatomic, copy, nullable) void (^popEventHandler)(NSString *name, NSString *routeKey, NSString *_Nullable source);
@end

NS_ASSUME_NONNULL_END
