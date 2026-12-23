// Copyright (c) Meta Platforms, Inc. and affiliates.

// The bar chrome of one stack screen: its navigation item's bar items, menus, badges,
// title view and appearance, built from the screen's props. See AstryxStackScreenChrome.mm.
#import <UIKit/UIKit.h>

#import "AstryxHeaderSlotSurfaceView.h"
#import "AstryxStackScreenSurfaceView.h"
#import "AstryxStackScreenHost.h"

NS_ASSUME_NONNULL_BEGIN

/** What the chrome reports (the screen emits it). */
@protocol AstryxStackScreenChromeDelegate <NSObject>
/** A button item was pressed (onBarItemPress). */
- (void)chromeBarItemPressed:(NSString *)itemId;
/** A menu row was chosen: a bar item's menu, or the title menu when `itemId` is '' (onMenuSelect). */
- (void)chromeMenuRowChosen:(NSString *)rowId itemId:(NSString *)itemId;
/** The search field's text changed / it gained or lost focus / its cancel button was pressed (onSearch*). */
- (void)chromeSearchTextChanged:(NSString *)text;
- (void)chromeSearchFocused;
- (void)chromeSearchBlurred;
- (void)chromeSearchCancelled;
/** The keyboard's Search key (onSearchButtonPress). */
- (void)chromeSearchButtonPressed:(NSString *)text;
/** The person picked a scope (onScopeChange, revision 13). */
- (void)chromeSearchScopeChanged:(NSInteger)index;
/** iOS 15 under prevent-remove: the screen's back-styled item that reports onBackPrevented, put first on the leading side
 *  (nil when none). */
- (nullable UIBarButtonItem *)chromeLeadingBackItem;
/** The bar's items or title view changed (the screen re-applies its large-title mode). */
- (void)chromeBarContentDidChange;
@end

@interface AstryxStackScreenChrome : NSObject <AstryxHeaderSlotOwner>

/** `view`: the screen, whose runtime namespace (the project boundary) image URIs are checked against. */
- (instancetype)initWithController:(UIViewController *)controller
                              view:(UIView *)view
                          delegate:(id<AstryxStackScreenChromeDelegate>)delegate NS_DESIGNATED_INITIALIZER;
- (instancetype)init NS_UNAVAILABLE;

/**
 * The screen's props changed: bar items, appearance and title update in place (unchanged items keep their identity).
 * `props` is the screen's seam (AstryxStackScreenHost); the colours come as UIKit colours (the tint, the header
 * background, the title and large title colours), so React Native's dynamic colours keep following light and dark.
 */
- (void)applyProps:(id<AstryxStackScreenHost>)props
              tint:(nullable UIColor *)tint
        background:(nullable UIColor *)background
        titleColor:(nullable UIColor *)titleColor
   largeTitleColor:(nullable UIColor *)largeTitleColor;

/**
 * The native search field's colours (`headerSearchBarOptions` textColor, placeholderColor, tintColor, fieldColor) as
 * UIKit colours; nil = UIKit's own. Set before applyProps, which writes them to the field.
 */
- (void)setSearchTextColor:(nullable UIColor *)text
          placeholderColor:(nullable UIColor *)placeholder
                 tintColor:(nullable UIColor *)tint
                fieldColor:(nullable UIColor *)field;

/** A header slot joined or left the screen (its engine mounted or unmounted it). */
- (void)addSlot:(AstryxHeaderSlotSurfaceView *)slot;
- (void)removeSlot:(AstryxHeaderSlotSurfaceView *)slot;

/** The screen's leading back substitute appeared or went (iOS 15 prevent-remove): the leading items are rebuilt. */
- (void)leadingBackItemDidChange;

/** The screen laid out: the header slots report where the bar shows them (press regions). */
- (void)screenDidLayout;

/** How a title style's family and weight become a font (nil: UIKit's own reading); set before the first props. */
@property (nonatomic, copy, nullable) AstryxStackTitleFontResolver titleFontResolver;

/** Dynamic Type changed: title fonts are scaled again. */
- (void)contentSizeCategoryDidChange;

/**
 * While its stack has a screen with its own `appearance`: titles without a colour of their
 * own take the label colour resolved in this screen's own style (the shared bar follows the top screen's).
 */
@property (nonatomic) BOOL resolvesTitleColors;

/** The screen's interface style changed: titles resolved in it are built again. */
- (void)traitsDidChange;

/** The screen is about to show on top: the shared bar takes its tint, the shared toolbar its visibility. */
- (void)screenWillAppearInNavigationController:(UINavigationController *)navigation animated:(BOOL)animated;
/** The screen finished appearing (a native search field set to hide on scroll is revealed once, then tucks as usual). */
- (void)screenDidAppear;
/** The screen left the screen (covered or popped): a later reveal waits for its next appearance. */
- (void)screenDidDisappear;

/** The screen's content scroll view (its scroll edge effects, iOS 26). */
- (void)contentScrollViewDidChange:(nullable UIScrollView *)scrollView;
/** The content scroll view's offset changed (any cause): a decelerating fling that lands at the top or the end shows a
 *  toolbar a drag hid (`toolbarHidesOnScroll`). */
- (void)contentScrollViewDidScroll;

@end

NS_ASSUME_NONNULL_END
