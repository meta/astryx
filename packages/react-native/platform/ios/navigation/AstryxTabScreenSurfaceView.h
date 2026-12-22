// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxTabScreenSurfaceView: one tab of the iOS tabs host, free of any engine (AstryxTabScreenSurfaceView.mm describes
// the behaviour). It adopts the generated AstryxTabScreenHost: an engine sets the changed props, then calls didUpdateProps
// once per update; the insets go to `eventSink`.
//
// The tab's view controller is its container (which holds this view), or the navigation controller of a stack the tab
// adopts. The engine places this view (its layout of the tab: normally (0, 0) at the size `layoutHandler` reports),
// mounts the tab's content inside it and answers what that content is (`layoutHandler`'s content summary: the tab adopts
// a stack only when the stack is alone but for presentation hosts); the tabs host (AstryxTabsHostSurfaceView
// -insertScreen:atChildIndex:) puts the controller in its tab bar controller.
#import <UIKit/UIKit.h>

#import <AstryxPlatform/AstryxTabScreenHost.h>

NS_ASSUME_NONNULL_BEGIN

@class AstryxStackHostSurfaceView;
@class AstryxTabScreenSurfaceView;
@class AstryxTabsHostSurfaceView;

/** What the tab asks of its engine beyond the seam's events. */
@protocol AstryxTabScreenLayoutHandler <NSObject>
/** The tab's controller laid out: the tab's content lays out at `size` (positive). */
- (void)tabScreen:(AstryxTabScreenSurfaceView *)screen layoutAtSize:(CGSize)size;
/** Before the controller's first layout: the content lays out at the tabs host's `size` (positive). */
- (void)tabScreen:(AstryxTabScreenSurfaceView *)screen seedSize:(CGSize)size;
/**
 * The tab's content now, by kind: the number of stack hosts (the last one in `stack`), of presentation hosts (they
 * present modally and lay out nothing in place) and of other views.
 */
- (void)tabScreen:(AstryxTabScreenSurfaceView *)screen
    contentStacks:(NSUInteger *)stacks
            stack:(AstryxStackHostSurfaceView *_Nullable __autoreleasing *_Nonnull)stack
    presentations:(NSUInteger *)presentations
           others:(NSUInteger *)others;
@end

@interface AstryxTabScreenSurfaceView : UIView <AstryxTabScreenHost>
@property (nonatomic, weak, nullable) AstryxTabsHostSurfaceView *host;
@property (nonatomic, weak, nullable) id<AstryxTabScreenLayoutHandler> layoutHandler;

/** The engine's UIKit colours for the badge, set after the seam's (they may be dynamic); a seam colour replaces them. */
- (void)setBadgeUIColor:(nullable UIColor *)badgeColor textUIColor:(nullable UIColor *)textColor;

/** The tab's view controller: the adopted stack's navigation controller, else the container holding this view. Nil after
 *  `releaseController`. */
@property (nonatomic, readonly, nullable) UIViewController *tabViewController;
/** The stack whose navigation controller is the tab's view controller, if any. */
@property (nonatomic, readonly, nullable) AstryxStackHostSurfaceView *adoptedStack;
/** The tab button's title (`tabBarLabel`, else `title`), image, badge ('' = none: nil), accessibility label and identifier. */
@property (nonatomic, readonly, copy) NSString *buttonTitle;
@property (nonatomic, readonly, nullable) UIImage *buttonImage;
@property (nonatomic, readonly, copy, nullable) NSString *badgeValue;
/** Revision 7: the badge's fill and words (`tabBarBadgeColor`, `tabBarBadgeTextColor`); nil: UIKit's systemRed and white. */
@property (nonatomic, readonly, nullable) UIColor *badgeColor;
@property (nonatomic, readonly, nullable) UIColor *badgeTextColor;
@property (nonatomic, readonly, copy, nullable) NSString *buttonAccessibilityLabel;
@property (nonatomic, readonly, copy, nullable) NSString *buttonTestID;
/** `tabBarRole: 'search'`. */
@property (nonatomic, readonly) BOOL isSearchTab;
@property (nonatomic, readonly) BOOL selectionEnabled;
/** `tabBarRepeatedPressBehavior` is not `none`. */
@property (nonatomic, readonly) BOOL reselectScrollsToTop;

/** The engine is mounting `stack` as the tab's first content view: it is adopted before it reaches a window (it would
 *  attach to the container first); the full decision runs at -contentDidChange. */
- (void)contentWillMountFirstStack:(AstryxStackHostSurfaceView *)stack;
/** The engine is unmounting `stack` from the tab's content. */
- (void)contentWillUnmountStack:(AstryxStackHostSurfaceView *)stack;
/** After each batch of the engine's view-tree changes: the content may have changed kind (a stack arrived or left) or
 *  gained a scroll view. */
- (void)contentDidChange;
/** Until its controller is laid out, the screen lays out at the tabs host's size. */
- (void)seedWithHostSize:(CGSize)size;
/** The engine's layout of the tab changed: size and insets are read again. */
- (void)tabControllerDidLayout;
/** The tab's scroll view for re-select to top and minimize: the top screen's (stack) or the scroll target's (stack-less). */
- (nullable UIScrollView *)scrollViewForTop;
/** The number of screens in the tab's stack (adopted or waiting to be; 0: no stack). */
- (NSUInteger)stackDepth;
/** The adopted stack, else a stack held in the container (it arrived after UIKit took the container). */
@property (nonatomic, readonly, nullable) AstryxStackHostSurfaceView *tabStack;
/** After a selection change: a stack held in the container is adopted if UIKit no longer holds the container. */
- (void)adoptDeferredStackIfHidden;
/** Called when the adopted stack settles a transition (its top screen, so its scroll view, may have changed). */
@property (nonatomic, copy, nullable) void (^stackDidShowHandler)(void);
/** Loads the icon again when the runtime namespace it was loaded for changed, or a load waited for the tab to be on screen
 *  (the tabs host calls it when it moves into a window). */
- (void)reloadImageIfNamespaceChanged;
/** Breaks the screen ↔ container cycle, gives an adopted stack back and lets go of the engine's content. */
- (void)releaseController;
@end

NS_ASSUME_NONNULL_END
