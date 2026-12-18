// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxStackScreenSurfaceView: one screen of the iOS stack, free of any engine (AstryxStackScreenSurfaceView.mm
// describes the behaviour). It adopts the generated AstryxStackScreenHost: an engine sets the changed props, then calls
// didUpdateProps once per update; the events go to `eventSink`.
//
// The screen owns its view controller (AstryxScreenController) and sits in that controller's view; the stack host
// (AstryxStackHostSurfaceView -insertScreen:atIndex:) puts the controller in its navigation controller. The engine:
// - places this view in the controller's view at its layout of the screen (normally (0, 0) at the controller view's
//   size, which `layoutHandler` reports) and mounts the screen's content inside it;
// - hands it its header slots (-addHeaderSlot: / -removeHeaderSlot:, kept hidden in the content: the bar shows them);
// - calls -contentDidChange after each batch of view-tree changes (a scroll view may have arrived);
// - calls -engineDidDeleteScreen when it deletes the screen (the controller is released once it is out of any stack).
#import <UIKit/UIKit.h>

#import <AstryxPlatform/AstryxStackScreenHost.h>

NS_ASSUME_NONNULL_BEGIN

@class AstryxHeaderSlotSurfaceView;
@class AstryxStackHostSurfaceView;
@class AstryxStackScreenSurfaceView;

/** How a title style's family and weight become a font: `base` is the text style's font at the default content size. */
typedef UIFont *_Nonnull (^AstryxStackTitleFontResolver)(UIFont *base, NSString *_Nullable family, CGFloat size, NSString *_Nullable weight);

/** What the screen tells its engine beyond the seam's events: the layout the engine gives the screen's content. */
@protocol AstryxStackScreenLayoutHandler <NSObject>
/**
 * The controller's view laid out: the screen's content lays out at `size` (positive), padded by `insets` (zero unless
 * `safeAreaEdges` asks for them). `windowOrigin` is where the screen is in its window when `originKnown` (NO while a
 * transition moves it or it is off the window: the engine keeps the origin it had). NO: the engine has no layout of
 * the screen yet (nothing to apply it to).
 */
- (BOOL)stackScreen:(AstryxStackScreenSurfaceView *)screen
       layoutAtSize:(CGSize)size
             insets:(UIEdgeInsets)insets
       windowOrigin:(CGPoint)windowOrigin
        originKnown:(BOOL)originKnown;
/** Before the controller's first layout: the content lays out at the host's `size` (positive). */
- (void)stackScreen:(AstryxStackScreenSurfaceView *)screen seedSize:(CGSize)size;
/** Before a push into a navigation controller in a window: where the screen will be once the push settles. */
- (void)stackScreen:(AstryxStackScreenSurfaceView *)screen predictedWindowOrigin:(CGPoint)windowOrigin;
/** A frame-by-frame follow of the bar's edge ended at an edge already sent (`onBarEdge`): an engine whose animation
 *  driver may have attached after it was sent sends it there again. */
- (void)stackScreen:(AstryxStackScreenSurfaceView *)screen barEdgeRestsAt:(double)barBottom;
@end

@interface AstryxStackScreenSurfaceView : UIView <AstryxStackScreenHost>

/** The controller whose view holds this screen: made with the screen, released (`releaseController`) once the engine
 *  deleted the screen and the controller is out of any stack; nil after that. */
@property (nonatomic, readonly, nullable) UIViewController *controller;
@property (nonatomic, weak, nullable) AstryxStackHostSurfaceView *host;
@property (nonatomic, weak, nullable) id<AstryxStackScreenLayoutHandler> layoutHandler;
/** How the bar's title styles become fonts (nil: UIKit's own reading of family and weight). */
@property (nonatomic, copy, nullable) AstryxStackTitleFontResolver titleFontResolver;

/** The engine's UIKit colours for the colour props, each set after its record (they may be dynamic: a platform colour
 *  that follows light and dark). Writing a seam colour (or its record) replaces the matching one. */
@property (nonatomic, strong, nullable) UIColor *headerTintUIColor;
@property (nonatomic, strong, nullable) UIColor *headerBackgroundUIColor;
@property (nonatomic, strong, nullable) UIColor *titleUIColor;
@property (nonatomic, strong, nullable) UIColor *largeTitleUIColor;
/** The native search field's colours (`headerSearchBarOptions` textColor, placeholderColor, tintColor, fieldColor). */
@property (nonatomic, strong, nullable) UIColor *searchTextUIColor;
@property (nonatomic, strong, nullable) UIColor *searchPlaceholderUIColor;
@property (nonatomic, strong, nullable) UIColor *searchTintUIColor;
@property (nonatomic, strong, nullable) UIColor *searchFieldUIColor;

/** The route is in the router's state (`active`). */
@property (nonatomic, readonly) BOOL isActive;
/** UIKit removed the screen (a back gesture, the back button or its menu) and the host reported it; never pushed again. */
@property (nonatomic) BOOL nativelyPopped;
/** The host reported this inactive screen dismissed (once). */
@property (nonatomic) BOOL dismissReported;
/** The back button's title on this screen (nil = UIKit's default, '' = the chevron only) and its display mode; the host
 *  applies them to the navigation item below this screen, where UIKit reads them. */
@property (nonatomic, readonly, copy, nullable) NSString *backButtonTitle;
/** `animationTypeForReplace: 'pop'`: replacing the top with this screen animates as a pop. */
@property (nonatomic, readonly) BOOL animatesReplaceAsPop;
@property (nonatomic, readonly) UINavigationItemBackButtonDisplayMode backButtonDisplayMode;

/** A header slot joined or left the screen's content. */
- (void)addHeaderSlot:(AstryxHeaderSlotSurfaceView *)slot;
- (void)removeHeaderSlot:(AstryxHeaderSlotSurfaceView *)slot;
/** After each batch of the engine's view-tree changes (content may have arrived: a scroll view to hand to UIKit). */
- (void)contentDidChange;
/** The engine's layout of the screen changed (its size or padding was applied): re-reads size, insets and origin. */
- (void)refreshWindowOrigin;
/**
 * Before this screen is pushed into `navigation`: reports the window origin it will have once the push settles (so a
 * measurement taken during the push already reads it); the settled re-read confirms or corrects it.
 */
- (void)predictWindowOriginIn:(UINavigationController *)navigation;
/** A screen whose controller has not been laid out yet takes the host's size as its layout size. */
- (void)seedWithHostSize:(CGSize)size;
/** The host's pop-ability changed (back button action, long-press menu). */
- (void)hostPopabilityDidChange;
/** Breaks the screen ↔ controller cycle: the view leaves the controller's view and lets go of its content (the engine's
 *  views inside it), and the controller is released. */
- (void)releaseController;
/** The engine deleted the screen. A controller still in a stack (an animated pop of a screen removed at once) keeps its
 *  view, and this view, until it leaves: the host releases it when the stack settles. */
- (void)engineDidDeleteScreen;
/** The screen's own `appearance` as a style (Unspecified: it follows its host). */
@property (nonatomic, readonly) UIUserInterfaceStyle appearanceStyle;
/**
 * The host's style this screen (without an appearance of its own) is pinned to while its navigation controller carries
 * another screen's appearance (Unspecified: none). Its controller's style is its appearance, else this pin.
 */
@property (nonatomic) UIUserInterfaceStyle pinnedStyle;
/** Its stack has a screen with its own appearance: titles resolve their colours in this screen's style. */
@property (nonatomic) BOOL resolvesTitleColors;
@end

/**
 * The height a collapsed large title adds when it expands, when `navigation`'s top screen shows a large title that is
 * collapsed now; else 0 (a tab re-select's scroll to the top goes past the top by it). Measured on the
 * an iPhone 17 Pro, iOS 26.2 only.
 */
FOUNDATION_EXTERN CGFloat AstryxStackCollapsedLargeTitleExtra(UINavigationController *_Nullable navigation);

NS_ASSUME_NONNULL_END
