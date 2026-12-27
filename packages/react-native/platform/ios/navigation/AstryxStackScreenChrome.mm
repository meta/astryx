// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxStackScreenChrome: the system navigation bar of one stack screen.
// The screen's props drive its controller's navigationItem; UIKit draws everything (Liquid Glass on iOS 26).
//
// Bar items (`headerLeftItems`/`headerRightItems`: data with a stable `id`, both in visual order, leading → trailing):
// real UIBarButtonItems — `kind` button (press → onBarItemPress {id}), menu (a UIMenu from the shared AstryxMenuBuilder;
// a row → onMenuSelect {barItemId, menuItemId}), spacer (a fixed space: on iOS 26 it separates glass groups) and flexibleSpacer. An
// item shows its icon (SF Symbol, Astryx glyph or image URI through core's icon cache and its project boundary,
// AstryxNavigationIcon), else its title; `accessibilityLabel` names an icon-only item (the option type requires it for an
// item without a label, and the router warns in development when one arrives without either). iOS 26: `prominent` (the prominent style), `badge` (a count when it
// is all digits, else text) or `badgeIndicator` (a dot), `sharesBackground` (UIKit's default is YES; the router sends
// it) and `hidesSharedBackground`. iOS 16: `hidden`. Below a floor the attribute is left out (plain items, no badge);
// a hidden item below iOS 16 is removed. `badgeLabel` is the item's accessibilityValue (below iOS 26 the badge's
// text is, when no `badgeLabel` is given, so VoiceOver still reads it). `selected`, `disabled`. Items are kept by id:
// an unchanged item keeps its UIBarButtonItem (no flicker on setOptions), a changed one is updated in place — its menu
// only when the menu changed (an open menu is not replaced by a badge change). `leftItemsSupplementBackButton`: left
// items sit beside the back button. iOS 15 under prevent-remove: the screen's back-styled substitute stays first on the
// leading side, before the slot's and the data items.
//
// Header slots (React `headerTitle`/`headerLeft`/`headerRight`): the title slot's content view is the item's titleView;
// the left/right slots' are custom-view bar items at the outer edge (leading-most / trailing-most). A string `title`
// shows when there is no title slot.
//
// Appearance: none set = the system's (`standardAppearance` etc. stay nil). Any of `headerTransparent`, `headerStyle`
// (`backgroundColor`), `headerShadowVisible: false`, `headerTitleStyle`, `headerLargeTitleStyle` → the item's standard,
// compact and scroll edge appearances, each a copy of the bar's own (the system's, Liquid Glass on iOS 26) with only the
// set attributes changed: `headerTransparent` → transparent background (it wins over `headerStyle`); `headerStyle.
// backgroundColor` → an opaque background in that colour (replacing Liquid Glass on iOS 26); no shadow line when hidden;
// title and large title fonts from the style (family/weight through the engine's font resolver, else UIKit's), scaled with Dynamic Type
// through UIFontMetrics — the inline title keeps its size (it does not grow, as the system's title in a bar of fixed
// height; the Large Content Viewer shows it larger), the large title scales with the largeTitle style — rebuilt when the
// content size category changes; `color`. Built from the bar when the screen is in a
// navigation controller, else from new appearances, then rebuilt as the screen appears. `headerTintColor`: the items'
// tint and, while this screen is on top, the bar's (the back button); a bar this chrome tinted returns to the system tint
// for a screen without one (a tint the app set on the bar itself is left alone).
//
// Subtitles (iOS 26): `headerSubtitle` → subtitle, `headerLargeSubtitle` → largeSubtitle (below 26: none).
//
// Title menu (iOS 16): `headerTitleMenu` (AstryxMenuSpec JSON) → titleMenuProvider; a row → onMenuSelect {itemId: '',
// id}. Below 16: none.
//
// Search: `headerSearchBarOptions.enabled` → a UISearchController of the screen's own (made once, kept while enabled;
// the controller defines the presentation context so the search presents inside the stack): placement automatic /
// integrated (iOS 26: in the bar; 16–25: inline) / stacked via preferredSearchBarPlacement (16+), placeholder,
// autocapitalization, hidesWhenScrolling (hidesSearchBarWhenScrolling) and obscuresBackground (the router sends React
// Navigation's defaults, true), the cancel button's title, and `text`: applied when the prop changes (a controlled
// field: JavaScript writes, typing never fights a stale prop). Events: onSearchChange {text} (only when it changed),
// onSearchFocus / onSearchBlur (editing began / ended), onSearchCancel.
//
// Toolbar: `toolbarItems` (the same item data, visual order) → the controller's toolbarItems; `toolbarShown` → the
// navigation controller's toolbar visibility while this screen is on top (set as the screen appears, alongside the
// transition; and when the prop changes on top). On iOS 26 the toolbar is Liquid Glass. `toolbarHidesOnScroll` (revision
// 11): while on top, a drag that scrolls the content down past AstryxToolbarScrollSlop hides the toolbar and one that
// scrolls it up past the slop shows it again, as does reaching the top or the end of the content (Safari's toolbar);
// a programmatic scroll never hides it; no animation under Reduce Motion.
// Bar item kind `status` (revision 11): non-interactive centred text (title + optional subtitle), Mail's toolbar status.
//
// Vertical bars (iOS 27.1: iPhone Duo and other windows that resize while the app runs present nav items, toolbar items
// and the tab bar together in one vertical bar below the status bar): UIKit moves the data items there by itself; an
// item's `axis` (`horizontalOnly` | `verticalPreferred`) and `visibilityPriority` (`low` | `high`, iOS 27) steer it,
// and the screen's `verticalBarCompression` says what compresses first when the tab bar shares the vertical bar. UIKit
// never shows a custom view (the React header slots) or a title-only item vertically. The screen's
// `verticalBarBehavior: 'disabled'` keeps its bars horizontal (AstryxStackScreenView's controller answers UIKit).
//
// Scroll edge effects (iOS 26): `scrollEdgeEffects.top`/`.bottom` on the screen's content scroll view (the scroll target):
// automatic / soft / hard → topEdgeEffect/bottomEdgeEffect.style; hidden → isHidden. Re-applied when the content scroll
// view changes. Below 26: none.
//
// Simulator evidence only; not a device, accessibility or support claim.
#import "AstryxStackScreenChrome.h"
#import "AstryxNavigationIcon.h"
#import "AstryxScreenLayoutRule.h"
#import "AstryxLargeTitleBand.h"
#import "AstryxNavigationWarmUp.h"

#import <AstryxPlatform/AstryxMenuBuilder.h>
#import <AstryxPlatform/AstryxPlatformRegistry.h>
#import <objc/runtime.h>


/** A bar image's longest side (points): a bar symbol is about 22–28 pt. */
static const CGFloat AstryxBarImageMaxSide = 28;

static NSString *AstryxChromeString(NSString *_Nullable value)
{
  return value ?: @"";
}

/** One item's data as a dictionary. */
static NSDictionary *AstryxBarItemFields(AstryxStackScreenSeamStackBarItem *item)
{
  return @{
    @"id": AstryxChromeString(item.idField),
    @"kind": AstryxChromeString(item.kind),
    @"title": AstryxChromeString(item.title),
    @"subtitle": AstryxChromeString(item.subtitle),
    @"sf": AstryxChromeString(item.icon.sf),
    @"glyph": AstryxChromeString(item.icon.glyph),
    @"image": AstryxChromeString(item.icon.image),
    @"accessibilityLabel": AstryxChromeString(item.accessibilityLabel),
    @"accessibilityHint": AstryxChromeString(item.accessibilityHint),
    @"prominent": @((bool)item.prominent),
    @"badge": AstryxChromeString(item.badge),
    @"badgeIndicator": @((bool)item.badgeIndicator),
    @"badgeLabel": AstryxChromeString(item.badgeLabel),
    @"selected": @((bool)item.selected),
    @"disabled": @((bool)item.disabled),
    @"hidden": @((bool)item.hidden),
    @"sharesBackground": @((bool)item.sharesBackground),
    @"hidesSharedBackground": @((bool)item.hidesSharedBackground),
    @"menu": AstryxChromeString(item.menu),
    @"axis": AstryxChromeString(item.axis),
    @"visibilityPriority": AstryxChromeString(item.visibilityPriority),
  };
}

static NSArray<NSDictionary *> *AstryxBarItemList(NSArray<AstryxStackScreenSeamStackBarItem *> *_Nullable items)
{
  NSMutableArray<NSDictionary *> *list = [NSMutableArray arrayWithCapacity:items.count];
  for (AstryxStackScreenSeamStackBarItem *item in items) [list addObject:AstryxBarItemFields(item)];
  return list;
}

/** A title style as a dictionary (nil when nothing is set); `color` is the style's colour as a UIKit colour. */
static NSDictionary *AstryxTitleStyleFields(AstryxStackScreenSeamStackTitleStyle *_Nullable style, UIColor *_Nullable color)
{
  if (style.fontFamily.length == 0 && style.fontSize <= 0 && style.fontWeight.length == 0 && color == nil) return nil;
  return @{
    @"fontFamily": AstryxChromeString(style.fontFamily),
    @"fontSize": @((float)style.fontSize),
    @"fontWeight": AstryxChromeString(style.fontWeight),
    @"color": color ?: [NSNull null],
  };
}

/** A weight name ('normal', 'bold', '100'…'900') as UIKit's weight; NO when it names none. */
static BOOL AstryxTitleFontWeight(NSString *name, UIFontWeight *weight)
{
  static NSDictionary<NSString *, NSNumber *> *weights;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    weights = @{
      @"normal": @(UIFontWeightRegular), @"bold": @(UIFontWeightBold), @"100": @(UIFontWeightUltraLight),
      @"200": @(UIFontWeightThin), @"300": @(UIFontWeightLight), @"400": @(UIFontWeightRegular),
      @"500": @(UIFontWeightMedium), @"600": @(UIFontWeightSemibold), @"700": @(UIFontWeightBold),
      @"800": @(UIFontWeightHeavy), @"900": @(UIFontWeightBlack),
    };
  });
  NSNumber *value = name != nil ? weights[name] : nil;
  if (value == nil) return NO;
  *weight = (UIFontWeight)value.doubleValue;
  return YES;
}

/** UIKit's own reading of a font style, for an engine without a font resolver of its own. */
static UIFont *AstryxTitleFontFromUIKit(UIFont *base, NSString *_Nullable family, CGFloat size, NSString *_Nullable weightName)
{
  UIFontWeight weight = UIFontWeightRegular;
  BOOL hasWeight = AstryxTitleFontWeight(weightName, &weight);
  if (family == nil) return hasWeight ? [UIFont systemFontOfSize:size weight:weight] : [base fontWithSize:size];
  UIFontDescriptor *descriptor = [UIFontDescriptor fontDescriptorWithFontAttributes:@{UIFontDescriptorFamilyAttribute: family}];
  if (hasWeight) {
    descriptor = [descriptor fontDescriptorByAddingAttributes:@{UIFontDescriptorTraitsAttribute: @{UIFontWeightTrait: @(weight)}}];
  }
  UIFont *font = [UIFont fontWithDescriptor:descriptor size:size];
  return [font.familyName isEqualToString:family] ? font : [base fontWithSize:size];
}

/** The style's font (nil: the system's), at its size for the default content size, then scaled with Dynamic Type. */
static UIFont *AstryxTitleFont(NSDictionary *style, UIFontTextStyle textStyle, UITraitCollection *traits, AstryxStackTitleFontResolver resolver)
{
  NSString *family = style[@"fontFamily"];
  NSString *weight = style[@"fontWeight"];
  CGFloat size = [style[@"fontSize"] doubleValue];
  if (family.length == 0 && weight.length == 0 && size <= 0) return nil;
  UITraitCollection *standard = [UITraitCollection traitCollectionWithPreferredContentSizeCategory:UIContentSizeCategoryLarge];
  UIFont *base = [UIFont preferredFontForTextStyle:textStyle compatibleWithTraitCollection:standard];
  NSString *familyOrNil = family.length > 0 ? family : nil;
  NSString *weightOrNil = weight.length > 0 ? weight : nil;
  CGFloat pointSize = size > 0 ? size : base.pointSize;
  UIFont *font = resolver != nil ? resolver(base, familyOrNil, pointSize, weightOrNil) : AstryxTitleFontFromUIKit(base, familyOrNil, pointSize, weightOrNil);
  // The inline title sits in a bar of fixed height and keeps its size, as the system's does; the large title scales.
  if (![textStyle isEqualToString:UIFontTextStyleLargeTitle]) return font;
  return [[UIFontMetrics metricsForTextStyle:textStyle] scaledFontForFont:font compatibleWithTraitCollection:traits];
}

static NSDictionary<NSAttributedStringKey, id> *AstryxTitleAttributes(NSDictionary *style, UIFontTextStyle textStyle, UITraitCollection *traits, AstryxStackTitleFontResolver resolver)
{
  if (style == nil) return nil;
  NSMutableDictionary<NSAttributedStringKey, id> *attributes = [NSMutableDictionary dictionary];
  UIFont *font = AstryxTitleFont(style, textStyle, traits, resolver);
  if (font != nil) attributes[NSFontAttributeName] = font;
  id color = style[@"color"];
  if ([color isKindOfClass:UIColor.class]) attributes[NSForegroundColorAttributeName] = color;
  return attributes;
}

/** A navigation bar whose tint a chrome set (so a screen without a tint returns it to the system's, never an app's own). */
static char AstryxChromeTintedBarKey;

#pragma mark - Items

/** A data item's UIBarButtonItem: it knows its id and the data it was last configured with. */
@interface AstryxBarButtonItem : UIBarButtonItem
@property (nonatomic, copy) NSString *itemId;
@property (nonatomic, copy, nullable) NSDictionary *fields;
@end

@implementation AstryxBarButtonItem
@end

/** A status bar item's view (kind `status`): one or two centred lines, secondary colour, static text for VoiceOver. */
@interface AstryxBarStatusView : UIView
- (void)setTitle:(NSString *)title subtitle:(NSString *)subtitle;
@end

@implementation AstryxBarStatusView {
  UILabel *_title;
  UILabel *_subtitle;
  UIStackView *_stack;
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if ((self = [super initWithFrame:frame])) {
    _title = [UILabel new];
    _title.font = [UIFont preferredFontForTextStyle:UIFontTextStyleFootnote];
    _subtitle = [UILabel new];
    _subtitle.font = [UIFont preferredFontForTextStyle:UIFontTextStyleCaption2];
    for (UILabel *label in @[ _title, _subtitle ]) {
      label.textColor = UIColor.secondaryLabelColor;
      label.textAlignment = NSTextAlignmentCenter;
      label.adjustsFontForContentSizeCategory = YES;
      label.numberOfLines = 1;
      label.lineBreakMode = NSLineBreakByTruncatingTail;
      // The bar's Large Content Viewer shows the text; the labels themselves are not separate elements.
      label.isAccessibilityElement = NO;
    }
    _stack = [[UIStackView alloc] initWithArrangedSubviews:@[ _title, _subtitle ]];
    _stack.axis = UILayoutConstraintAxisVertical;
    _stack.alignment = UIStackViewAlignmentCenter;
    _stack.spacing = 0;
    _stack.translatesAutoresizingMaskIntoConstraints = NO;
    [self addSubview:_stack];
    [NSLayoutConstraint activateConstraints:@[
      [_stack.topAnchor constraintEqualToAnchor:self.topAnchor],
      [_stack.bottomAnchor constraintEqualToAnchor:self.bottomAnchor],
      [_stack.leadingAnchor constraintEqualToAnchor:self.leadingAnchor],
      [_stack.trailingAnchor constraintEqualToAnchor:self.trailingAnchor],
    ]];
    self.isAccessibilityElement = YES;
    self.accessibilityTraits = UIAccessibilityTraitStaticText;
    self.userInteractionEnabled = NO;
  }
  return self;
}

- (void)setTitle:(NSString *)title subtitle:(NSString *)subtitle
{
  _title.text = title;
  _subtitle.text = subtitle;
  _subtitle.hidden = subtitle.length == 0;
  self.accessibilityLabel = subtitle.length > 0 ? [NSString stringWithFormat:@"%@, %@", title, subtitle] : title;
  [self invalidateIntrinsicContentSize];
  [self setNeedsLayout];
}

@end

/**
 * Revision 16: the dim of a search with `obscuresBackground` — ours, not UIKit's (UIKit keeps its dim for the whole search,
 * even over a results controller). Shown over the screen (under the bar) while the search is active and the field is
 * empty; a tap ends the search; gone once there is text, so the screen — filtered in place — is visible and tappable.
 */
@interface AstryxSearchDimView : UIView
@property (nonatomic, copy, nullable) void (^onDismiss)(void);
@end
@implementation AstryxSearchDimView
- (instancetype)initWithFrame:(CGRect)frame
{
  if ((self = [super initWithFrame:frame])) {
    self.backgroundColor = [UIColor colorWithWhite:0 alpha:0.2];
    self.alpha = 0;
    self.hidden = YES;
    self.isAccessibilityElement = YES;
    self.accessibilityTraits = UIAccessibilityTraitButton;
    self.accessibilityLabel = NSLocalizedString(@"Cancel search", nil);
    [self addGestureRecognizer:[[UITapGestureRecognizer alloc] initWithTarget:self action:@selector(tapped)]];
  }
  return self;
}
- (void)tapped
{
  if (self.onDismiss) self.onDismiss();
}
- (BOOL)accessibilityActivate
{
  [self tapped];
  return YES;
}
@end

@interface AstryxStackScreenChrome () <UISearchResultsUpdating, UISearchBarDelegate, UISearchControllerDelegate>
@end

@implementation AstryxStackScreenChrome {
  __weak UIViewController *_controller;
  __weak UIView *_view;
  /** The appearance was built without a navigation bar to copy (rebuilt from the bar as the screen appears). */
  BOOL _appearanceWithoutBar;
  __weak id<AstryxStackScreenChromeDelegate> _delegate;
  /** Data items by side ("left"/"right") and id: reused while their id stays. */
  NSMutableDictionary<NSString *, NSMutableDictionary<NSString *, UIBarButtonItem *> *> *_items;
  /** Spacers keep their kind with their id (a system item cannot change kind). */
  NSMutableDictionary<NSString *, NSString *> *_spacerKinds;
  NSArray<NSDictionary *> *_leftFields;
  NSArray<NSDictionary *> *_rightFields;
  NSHashTable<AstryxHeaderSlotSurfaceView *> *_slots;
  NSMapTable<AstryxHeaderSlotSurfaceView *, UIBarButtonItem *> *_slotItems;
  /** The chrome set left items (it clears only its own: the screen's iOS 15 prevented-back item is the screen's). */
  BOOL _wroteLeft;
  UIColor *_tint;
  NSString *_title;
  /** What the appearance was built from (rebuilt when it changes or Dynamic Type does). */
  NSDictionary *_appearanceInputs;
  /** Titles without a colour of their own take the label colour of this screen's own style. */
  BOOL _resolvesTitleColors;
  NSArray<NSDictionary *> *_toolbarFields;
  BOOL _toolbarShown;
  /** toolbarHidesOnScroll (revision 11): on, the toolbar hidden by a drag, and the offset the current drag measures from. */
  BOOL _toolbarHidesOnScroll;
  BOOL _toolbarScrollHidden;
  CGFloat _toolbarScrollAnchor;
  __weak UIScrollView *_toolbarScrollView;
  NSString *_titleMenuJSON;
  UISearchController *_search;
  /** The field's colours (`headerSearchBarOptions` textColor/placeholderColor/tintColor/fieldColor; nil: UIKit's own). */
  UIColor *_searchTextColor;
  UIColor *_searchPlaceholderColor;
  UIColor *_searchTintColor;
  UIColor *_searchFieldColor;
  /** What applySearchColors last wrote (the colours and the placeholder), so an unchanged field is not written again. */
  NSArray *_searchColorsApplied;
  /** UIKit's own colours (text, placeholder, magnifier, fill), kept from before the first override so clearing the
   *  colours restores them (the tint goes back to inheriting). */
  UIColor *_searchDefaultTextColor;
  UIColor *_searchDefaultPlaceholderColor;
  UIColor *_searchDefaultGlyphTint;
  BOOL _searchDefaultsKept;
  /** The `text` prop last applied (the field is written only when the prop changes). */
  NSString *_searchTextProp;
  /** The textRevision last seen (nil: none yet; the first value never forces a write). */
  NSNumber *_searchTextRevisionApplied;
  /** The text last reported (onSearchChange only on a change). */
  NSString *_searchTextReported;
  /** autoFocus ran (once per screen). */
  BOOL _searchAutoFocused;
  /** hidesWhenScrolling as asked; whether the field has had its reveal at rest; whether the screen has appeared once. */
  BOOL _searchHidesWhenScrolling;
  BOOL _searchRevealed;
  BOOL _screenAppeared;
  /** Revision 16: `obscuresBackground` as our own dim while the field is empty (AstryxSearchDimView). */
  BOOL _searchDims;
  AstryxSearchDimView *_searchDim;
  /** The cancel title last written (cancelButtonText; iOS 16–25). */
  NSString *_searchCancelApplied;
  /** The selected scope as last applied from the prop (−1: none yet). */
  NSInteger _searchScopeProp;
  __weak UIScrollView *_scrollView;
  /** The band's colour while the expanded bar is transparent over an opaque colour (nil: no band), and where it is. */
  UIColor *_bandColor;
  __weak UIView *_bandHost;
  NSString *_edgeTop;
  NSString *_edgeBottom;
}

- (void)dealloc
{
  [self tearDownSearchDim];
  AstryxRemoveLargeTitleBand(_bandHost);
  // A gesture recognizer does not retain its targets, and Fabric recycles the scroll view.
  [_toolbarScrollView.panGestureRecognizer removeTarget:self action:@selector(toolbarScrollPanned:)];
}

- (instancetype)initWithController:(UIViewController *)controller view:(UIView *)view delegate:(id<AstryxStackScreenChromeDelegate>)delegate
{
  if ((self = [super init])) {
    _controller = controller;
    _view = view;
    _delegate = delegate;
    _items = [@{@"left": [NSMutableDictionary new], @"right": [NSMutableDictionary new]} mutableCopy];
    _searchScopeProp = -1;
    _spacerKinds = [NSMutableDictionary new];
    _leftFields = @[];
    _rightFields = @[];
    _toolbarFields = @[];
    _items[@"toolbar"] = [NSMutableDictionary new];
    _titleMenuJSON = @"";
    _edgeTop = @"";
    _edgeBottom = @"";
    _slots = [NSHashTable weakObjectsHashTable];
    _slotItems = [NSMapTable weakToStrongObjectsMapTable];
    _title = @"";
  }
  return self;
}

#pragma mark Props

- (void)applyProps:(id<AstryxStackScreenHost>)props
              tint:(UIColor *)tint
        background:(UIColor *)background
        titleColor:(UIColor *)titleColor
   largeTitleColor:(UIColor *)largeTitleColor
{
  UINavigationItem *item = _controller.navigationItem;
  if (item == nil) return;
  item.leftItemsSupplementBackButton = YES;

  BOOL tintChanged = tint != _tint && ![tint isEqual:_tint];
  _tint = tint;

  NSArray<NSDictionary *> *left = AstryxBarItemList(props.headerLeftItems);
  NSArray<NSDictionary *> *right = AstryxBarItemList(props.headerRightItems);
  if (tintChanged || ![left isEqualToArray:_leftFields] || ![right isEqualToArray:_rightFields]) {
    _leftFields = left;
    _rightFields = right;
    [self rebuildItemsForceConfigure:tintChanged];
  }
  NSArray<NSDictionary *> *toolbar = AstryxBarItemList(props.toolbarItems);
  if (tintChanged || ![toolbar isEqualToArray:_toolbarFields]) {
    _toolbarFields = toolbar;
    NSArray<UIBarButtonItem *> *items = [self itemsFor:toolbar side:@"toolbar" force:tintChanged];
    if (![_controller.toolbarItems isEqualToArray:items] && !(_controller.toolbarItems.count == 0 && items.count == 0)) {
      [_controller setToolbarItems:items.count > 0 ? items : nil animated:_controller.viewIfLoaded.window != nil];
    }
  }
  if (_toolbarShown != props.toolbarShown || _toolbarHidesOnScroll != props.toolbarHidesOnScroll) {
    _toolbarShown = props.toolbarShown;
    _toolbarHidesOnScroll = props.toolbarHidesOnScroll;
    if (!_toolbarHidesOnScroll) _toolbarScrollHidden = NO;
    [self watchToolbarScroll];
    [self applyToolbarVisibility];
  }

  [self applySubtitles:props];
  [self applyTitleMenu:AstryxChromeString(props.headerTitleMenu)];
  [self applyVerticalBarCompression:props.verticalBarCompression];
  [self applySearch:props];
  NSString *edgeTop = AstryxChromeString(props.scrollEdgeEffects.top);
  NSString *edgeBottom = AstryxChromeString(props.scrollEdgeEffects.bottom);
  if (![edgeTop isEqualToString:_edgeTop] || ![edgeBottom isEqualToString:_edgeBottom]) {
    _edgeTop = edgeTop;
    _edgeBottom = edgeBottom;
    [self applyScrollEdgeEffects];
  }
  if (tintChanged && [self isOnTop]) [self applyTintTo:_controller.navigationController.navigationBar];

  _title = AstryxChromeString(props.title);
  [self applyTitleView];

  NSMutableDictionary *inputs = [NSMutableDictionary dictionary];
  if (props.headerTransparent) inputs[@"transparent"] = @YES;
  if (background != nil) inputs[@"background"] = background;
  if (!props.headerShadowVisible) inputs[@"noShadow"] = @YES;
  // With a background colour, whether the large title and the header show decide the expanded bar's transparency.
  if (background != nil) {
    inputs[@"large"] = @(props.headerLargeTitleEnabled);
    inputs[@"shown"] = @(props.headerShown);
  }
  NSDictionary *titleStyle = AstryxTitleStyleFields(props.headerTitleStyle, titleColor);
  NSDictionary *largeTitleStyle = AstryxTitleStyleFields(props.headerLargeTitleStyle, largeTitleColor);
  if (titleStyle) inputs[@"title"] = titleStyle;
  if (largeTitleStyle) inputs[@"largeTitle"] = largeTitleStyle;
  if (![inputs isEqualToDictionary:_appearanceInputs ?: @{}] || _appearanceInputs == nil) {
    _appearanceInputs = [inputs copy];
    [self applyAppearance];
  }
}

- (BOOL)isOnTop
{
  UINavigationController *navigation = _controller.navigationController;
  return navigation != nil && navigation.topViewController == _controller;
}

#pragma mark Bar items

- (void)rebuildItemsForceConfigure:(BOOL)force
{
  UINavigationItem *item = _controller.navigationItem;
  BOOL animated = _controller.viewIfLoaded.window != nil;

  NSMutableArray<UIBarButtonItem *> *leftItems = [NSMutableArray array];
  UIBarButtonItem *backSubstitute = [_delegate chromeLeadingBackItem];
  if (backSubstitute) [leftItems addObject:backSubstitute];
  UIBarButtonItem *leftSlot = [self slotItemOfKind:AstryxHeaderSlotKindLeft];
  if (leftSlot) [leftItems addObject:leftSlot];
  [leftItems addObjectsFromArray:[self itemsFor:_leftFields side:@"left" force:force]];

  // UIKit lists right items trailing first; the data is in visual order (leading → trailing).
  NSMutableArray<UIBarButtonItem *> *rightItems = [NSMutableArray array];
  UIBarButtonItem *rightSlot = [self slotItemOfKind:AstryxHeaderSlotKindRight];
  if (rightSlot) [rightItems addObject:rightSlot];
  [rightItems addObjectsFromArray:[[[self itemsFor:_rightFields side:@"right" force:force] reverseObjectEnumerator] allObjects]];

  if (leftItems.count > 0 || _wroteLeft) {
    if (![item.leftBarButtonItems isEqualToArray:leftItems] && !(item.leftBarButtonItems == nil && leftItems.count == 0)) {
      [item setLeftBarButtonItems:leftItems.count > 0 ? leftItems : nil animated:animated];
    }
    _wroteLeft = leftItems.count > 0;
  }
  if (![item.rightBarButtonItems isEqualToArray:rightItems] && !(item.rightBarButtonItems == nil && rightItems.count == 0)) {
    [item setRightBarButtonItems:rightItems.count > 0 ? rightItems : nil animated:animated];
  }
  [_delegate chromeBarContentDidChange];
}

- (NSArray<UIBarButtonItem *> *)itemsFor:(NSArray<NSDictionary *> *)list side:(NSString *)side force:(BOOL)force
{
  NSMutableDictionary<NSString *, UIBarButtonItem *> *cache = _items[side];
  NSMutableDictionary<NSString *, UIBarButtonItem *> *kept = [NSMutableDictionary dictionary];
  NSMutableArray<UIBarButtonItem *> *result = [NSMutableArray arrayWithCapacity:list.count];
  for (NSDictionary *fields in list) {
    NSString *identifier = fields[@"id"];
    NSString *kind = fields[@"kind"];
    NSString *key = [NSString stringWithFormat:@"%@\u0000%@", side, identifier];
    if (kept[identifier] != nil) continue; // a duplicate id: the first wins (ids route presses)
    if ([fields[@"hidden"] boolValue]) {
      if (@available(iOS 16.0, *)) {
      } else {
        continue; // no UIBarButtonItem.hidden below iOS 16: the item is left out
      }
    }
    UIBarButtonItem *barItem = cache[identifier];
    if ([kind isEqualToString:@"status"]) {
      // Non-interactive centred text (revision 11): a custom view, never a button; no glass of its own on iOS 26.
      AstryxBarStatusView *view = [barItem.customView isKindOfClass:AstryxBarStatusView.class] ? (AstryxBarStatusView *)barItem.customView : nil;
      if (view == nil) {
        view = [AstryxBarStatusView new];
        barItem = [[UIBarButtonItem alloc] initWithCustomView:view];
        _spacerKinds[key] = kind;
      }
      [view setTitle:fields[@"title"] subtitle:fields[@"subtitle"]];
#if defined(__IPHONE_26_0) && __IPHONE_OS_VERSION_MAX_ALLOWED >= __IPHONE_26_0
      if (@available(iOS 26.0, *)) {
        barItem.sharesBackground = NO;
        barItem.hidesSharedBackground = YES;
      }
#endif
      if (@available(iOS 16.0, *)) barItem.hidden = [fields[@"hidden"] boolValue];
    } else if ([kind isEqualToString:@"spacer"] || [kind isEqualToString:@"flexibleSpacer"]) {
      if (barItem == nil || ![_spacerKinds[key] isEqualToString:kind]) {
        barItem = [kind isEqualToString:@"spacer"] ? [UIBarButtonItem fixedSpaceItemOfWidth:0] : [UIBarButtonItem flexibleSpaceItem];
        _spacerKinds[key] = kind;
      }
      if (@available(iOS 16.0, *)) barItem.hidden = [fields[@"hidden"] boolValue];
    } else {
      AstryxBarButtonItem *dataItem = [barItem isKindOfClass:AstryxBarButtonItem.class] ? (AstryxBarButtonItem *)barItem : nil;
      if (dataItem == nil) {
        dataItem = [AstryxBarButtonItem new];
        dataItem.itemId = identifier;
        [_spacerKinds removeObjectForKey:key];
      }
      if (force || ![dataItem.fields isEqualToDictionary:fields]) [self configure:dataItem with:fields];
      barItem = dataItem;
    }
    kept[identifier] = barItem;
    [result addObject:barItem];
  }
  [cache removeAllObjects];
  [cache addEntriesFromDictionary:kept];
  return result;
}

- (void)configure:(AstryxBarButtonItem *)item with:(NSDictionary *)fields
{
  NSDictionary *previous = item.fields;
  item.fields = fields;
  NSString *identifier = fields[@"id"];
  NSString *title = fields[@"title"];
  NSString *label = fields[@"accessibilityLabel"];

  BOOL iconChanged = previous == nil || ![previous[@"sf"] isEqual:fields[@"sf"]] || ![previous[@"glyph"] isEqual:fields[@"glyph"]] ||
      ![previous[@"image"] isEqual:fields[@"image"]] || ![previous[@"scene"] isEqual:fields[@"scene"]];
  if (iconChanged) {
    NSString *uri = fields[@"image"];
    __weak AstryxBarButtonItem *weakItem = item;
    item.image = AstryxNavigationIconImage(fields[@"sf"], fields[@"glyph"], uri, fields[@"scene"], AstryxBarImageMaxSide, _view.traitCollection.displayScale, [self runtimeNamespace], ^(UIImage *loaded) {
      AstryxBarButtonItem *current = weakItem;
      // Still the same image and no SF Symbol took over.
      if (current == nil || ![current.fields[@"image"] isEqualToString:uri] || [current.fields[@"sf"] length] > 0) return;
      current.image = loaded;
    });
  }
  // The title shows when there is no image; an item with neither shows its accessibility label as its title.
  if (title.length > 0) item.title = title;
  else if (item.image == nil && label.length > 0) item.title = label;
  else item.title = nil;
  item.accessibilityLabel = label.length > 0 ? label : nil;
  NSString *hint = fields[@"accessibilityHint"];
  item.accessibilityHint = hint.length > 0 ? hint : nil;
  item.enabled = ![fields[@"disabled"] boolValue];
  item.selected = [fields[@"selected"] boolValue];
  if (@available(iOS 16.0, *)) item.hidden = [fields[@"hidden"] boolValue];
  if (item.tintColor != _tint && ![item.tintColor isEqual:_tint]) item.tintColor = _tint;

  NSString *badge = fields[@"badge"];
  NSString *badgeLabel = fields[@"badgeLabel"];
  item.accessibilityValue = badgeLabel.length > 0 ? badgeLabel : nil;
  item.style = UIBarButtonItemStylePlain;
#if defined(__IPHONE_26_0) && __IPHONE_OS_VERSION_MAX_ALLOWED >= __IPHONE_26_0
  if (@available(iOS 26.0, *)) {
    if ([fields[@"prominent"] boolValue]) item.style = UIBarButtonItemStyleProminent;
    // A prominent item's fill is the tint; its title stays white as UIKit draws it with the system tint (a custom tint
    // otherwise drew a pale tint-derived title: #94ffff on #0087fd, 3.06:1, iOS 26.2). A plain item keeps the bar's.
    NSDictionary *prominentTitle = [fields[@"prominent"] boolValue] && _tint != nil ? @{NSForegroundColorAttributeName : UIColor.whiteColor} : nil;
    if (prominentTitle != nil || [item titleTextAttributesForState:UIControlStateNormal] != nil) {
      [item setTitleTextAttributes:prominentTitle forState:UIControlStateNormal];
      [item setTitleTextAttributes:prominentTitle forState:UIControlStateHighlighted];
    }
    item.sharesBackground = [fields[@"sharesBackground"] boolValue];
    item.hidesSharedBackground = [fields[@"hidesSharedBackground"] boolValue];
    if ([fields[@"badgeIndicator"] boolValue]) {
      item.badge = [UIBarButtonItemBadge indicatorBadge];
    } else if (badge.length > 0) {
      NSCharacterSet *nonDigits = NSCharacterSet.decimalDigitCharacterSet.invertedSet;
      BOOL count = [badge rangeOfCharacterFromSet:nonDigits].location == NSNotFound && badge.length < 10;
      item.badge = count ? [UIBarButtonItemBadge badgeWithCount:(NSUInteger)badge.longLongValue] : [UIBarButtonItemBadge badgeWithString:badge];
    } else {
      item.badge = nil;
    }
  } else {
    if (badgeLabel.length == 0 && badge.length > 0) item.accessibilityValue = badge;
  }
#else
  if (badgeLabel.length == 0 && badge.length > 0) item.accessibilityValue = badge;
#endif

  // Vertical bars (iOS 27.1, iPhone Duo and other resizable windows): `axis` says whether the item may join the vertical
  // bar (`horizontalOnly`: not shown when no horizontal bar exists; `verticalPreferred`; else UIKit infers it from the
  // item's content — an item with a title and no icon, or a custom view, never goes vertical); `visibilityPriority`
  // (iOS 27) orders what overflows into the menu first. Below the floors the attribute is left out.
#if defined(__IPHONE_27_0) && __IPHONE_OS_VERSION_MAX_ALLOWED >= __IPHONE_27_0
  if (@available(iOS 27.0, *)) {
    NSString *priority = fields[@"visibilityPriority"];
    item.visibilityPriority = [priority isEqualToString:@"low"] ? UIBarButtonItemVisibilityPriorityLow
        : [priority isEqualToString:@"high"]                   ? UIBarButtonItemVisibilityPriorityHigh
                                                               : UIBarButtonItemVisibilityPriorityStandard;
  }
#endif
#if defined(__IPHONE_27_1) && __IPHONE_OS_VERSION_MAX_ALLOWED >= __IPHONE_27_1
  if (@available(iOS 27.1, *)) {
    NSString *axis = fields[@"axis"];
    item.axisBehavior = [axis isEqualToString:@"horizontalOnly"] ? UIBarButtonItemAxisBehaviorHorizontalOnly
        : [axis isEqualToString:@"verticalPreferred"]            ? UIBarButtonItemAxisBehaviorVerticalPreferred
                                                                  : UIBarButtonItemAxisBehaviorAutomatic;
  }
#endif

  // The menu and the press route change only with the kind or the menu: an open menu is not replaced by, say, a badge.
  BOOL isMenu = [fields[@"kind"] isEqualToString:@"menu"];
  BOOL kindChanged = previous == nil || ![previous[@"kind"] isEqual:fields[@"kind"]];
  if (isMenu) {
    if (kindChanged) {
      item.target = nil;
      item.action = NULL;
    }
    if (kindChanged || ![previous[@"menu"] isEqual:fields[@"menu"]]) {
      __weak AstryxStackScreenChrome *weakSelf = self;
      item.menu = AstryxMenuFromJSON(fields[@"menu"], ^(NSString *rowId) {
        AstryxStackScreenChrome *chrome = weakSelf;
        if (chrome == nil) return;
        [chrome->_delegate chromeMenuRowChosen:rowId itemId:identifier];
      });
    }
  } else if (kindChanged) {
    item.menu = nil;
    item.target = self;
    item.action = @selector(itemPressed:);
  }
}

/** The screen's runtime namespace (a namespaced runtime's), or nil for the app's. */
- (NSString *)runtimeNamespace
{
  return AstryxNavigationRuntimeNamespace(_view);
}

- (void)itemPressed:(AstryxBarButtonItem *)item
{
  if (![item isKindOfClass:AstryxBarButtonItem.class]) return;
  [_delegate chromeBarItemPressed:item.itemId];
}

#pragma mark Header slots

- (void)addSlot:(AstryxHeaderSlotSurfaceView *)slot
{
  slot.owner = self;
  [_slots addObject:slot];
  [self slotsDidChange];
}

- (void)removeSlot:(AstryxHeaderSlotSurfaceView *)slot
{
  if (slot.owner == self) slot.owner = nil;
  [_slots removeObject:slot];
  [_slotItems removeObjectForKey:slot];
  [slot removeFromSuperview];
  [self slotsDidChange];
}

- (void)headerSlotDidChange:(AstryxHeaderSlotSurfaceView *)slot
{
  [self slotsDidChange];
  // A new size: the bar lays its title view and custom views out again (their intrinsic size changed).
  [_controller.navigationController.navigationBar setNeedsLayout];
}

- (void)screenDidLayout
{
  if (_searchDim != nil && !_searchDim.hidden) _searchDim.frame = [self searchDimFrame];
  // Re-asserted on layout: the band's order (a refresh control re-added above it), size, and its scroll view still here.
  if (_bandColor != nil || _bandHost != nil) [self applyBand];
  for (AstryxHeaderSlotSurfaceView *slot in _slots) [slot setNeedsContentOffset];
  [self reassertSearchColors];
}

/**
 * UIKit restyles the search field when it joins a bar or a window (its text colour goes back to the system's): the
 * theme's colours are written again where the field no longer has them. Reads only; writes nothing when they hold.
 */
- (void)reassertSearchColors
{
  if (_search == nil) return;
  [self applySearchFill];
  if (_searchColorsApplied == nil) return;
  UISearchTextField *field = _search.searchBar.searchTextField;
  BOOL text = _searchTextColor != nil && ![field.textColor isEqual:_searchTextColor];
  BOOL glyph = _searchPlaceholderColor != nil && ![field.leftView.tintColor isEqual:_searchPlaceholderColor];
  if (!text && !glyph) return;
  _searchColorsApplied = nil;
  [self applySearchColors];
}

- (void)leadingBackItemDidChange
{
  [self rebuildItemsForceConfigure:NO];
}

- (void)slotsDidChange
{
  [self applyTitleView];
  [self rebuildItemsForceConfigure:NO];
}

- (AstryxHeaderSlotSurfaceView *)slotOfKind:(AstryxHeaderSlotKind)kind
{
  for (AstryxHeaderSlotSurfaceView *slot in _slots) {
    if (slot.kind == kind) return slot;
  }
  return nil;
}

- (UIBarButtonItem *)slotItemOfKind:(AstryxHeaderSlotKind)kind
{
  AstryxHeaderSlotSurfaceView *slot = [self slotOfKind:kind];
  if (slot == nil) return nil;
  UIBarButtonItem *item = [_slotItems objectForKey:slot];
  if (item == nil || item.customView != slot) {
    item = [[UIBarButtonItem alloc] initWithCustomView:slot];
    [_slotItems setObject:item forKey:slot];
  }
  return item;
}

- (void)applyTitleView
{
  UINavigationItem *item = _controller.navigationItem;
  AstryxHeaderSlotSurfaceView *titleSlot = [self slotOfKind:AstryxHeaderSlotKindTitle];
  UIView *titleView = titleSlot;
  if (item.titleView != titleView) {
    item.titleView = titleView;
    [_delegate chromeBarContentDidChange];
  }
  if (![item.title isEqualToString:_title]) item.title = _title;
}

#pragma mark Appearance

- (void)applyAppearance
{
  UINavigationItem *item = _controller.navigationItem;
  NSDictionary *inputs = _appearanceInputs ?: @{};
  if (inputs.count == 0 && !_resolvesTitleColors) {
    _bandColor = nil;
    [self applyBand];
    _appearanceWithoutBar = NO;
    item.standardAppearance = nil;
    item.compactAppearance = nil;
    item.scrollEdgeAppearance = nil;
    item.compactScrollEdgeAppearance = nil;
    return;
  }
  UINavigationBar *bar = _controller.navigationController.navigationBar;
  _appearanceWithoutBar = bar == nil;
  UITraitCollection *traits = _controller.traitCollection ?: UITraitCollection.currentTraitCollection;
  NSDictionary *title = AstryxTitleAttributes(inputs[@"title"], UIFontTextStyleHeadline, traits, _titleFontResolver);
  NSDictionary *largeTitle = AstryxTitleAttributes(inputs[@"largeTitle"], UIFontTextStyleLargeTitle, traits, _titleFontResolver);
  if (_resolvesTitleColors) {
    // The bar is shared and follows the top screen's style, so a title left to the bar's traits would show
    // in the OTHER screen's style while the two cross in a push or pop: resolved here, in this screen's own traits.
    UIColor *label = [UIColor.labelColor resolvedColorWithTraitCollection:traits];
    if (title[NSForegroundColorAttributeName] == nil) {
      NSMutableDictionary *withColor = [title mutableCopy] ?: [NSMutableDictionary dictionary];
      withColor[NSForegroundColorAttributeName] = label;
      title = withColor;
    }
    if (largeTitle[NSForegroundColorAttributeName] == nil) {
      NSMutableDictionary *withColor = [largeTitle mutableCopy] ?: [NSMutableDictionary dictionary];
      withColor[NSForegroundColorAttributeName] = label;
      largeTitle = withColor;
    }
  }
  BOOL transparent = [inputs[@"transparent"] boolValue];
  UIColor *background = [inputs[@"background"] isKindOfClass:UIColor.class] ? inputs[@"background"] : nil;
  BOOL noShadow = [inputs[@"noShadow"] boolValue];
  // Each appearance starts from the bar's own (the system's, unless the app set the bar's) and changes only what is set.
  // A large title on an opaque coloured bar: the expanded bar is transparent (AstryxExpandedBarIsTransparent).
  // Opaque = fully opaque once resolved for the controller's traits (the same input as AstryxScreenExtendsUnderBar).
  BOOL opaque = background != nil && CGColorGetAlpha([background resolvedColorWithTraitCollection:traits].CGColor) >= 1.0;
  BOOL expandedTransparent = AstryxExpandedBarIsTransparent([inputs[@"shown"] boolValue], transparent, opaque, [inputs[@"large"] boolValue]);
  _bandColor = expandedTransparent ? background : nil;
  [self applyBand];
  UINavigationBarAppearance * (^derive)(UINavigationBarAppearance *, BOOL) = ^UINavigationBarAppearance *(UINavigationBarAppearance *source, BOOL expanded) {
    UINavigationBarAppearance *appearance = source != nil ? [source copy] : [UINavigationBarAppearance new];
    if (transparent || (expanded && expandedTransparent)) {
      [appearance configureWithTransparentBackground];
    } else if (background != nil) {
      [appearance configureWithOpaqueBackground];
      appearance.backgroundColor = background;
    }
    if (noShadow) {
      appearance.shadowColor = UIColor.clearColor;
      appearance.shadowImage = nil;
    }
    if (title.count > 0) {
      NSMutableDictionary *attributes = [appearance.titleTextAttributes mutableCopy] ?: [NSMutableDictionary dictionary];
      [attributes addEntriesFromDictionary:title];
      appearance.titleTextAttributes = attributes;
    }
    if (largeTitle.count > 0) {
      NSMutableDictionary *attributes = [appearance.largeTitleTextAttributes mutableCopy] ?: [NSMutableDictionary dictionary];
      [attributes addEntriesFromDictionary:largeTitle];
      appearance.largeTitleTextAttributes = attributes;
    }
    return appearance;
  };
  item.standardAppearance = derive(bar.standardAppearance, NO);
  item.compactAppearance = derive(bar.compactAppearance ?: bar.standardAppearance, NO);
  // The bar's scroll edge appearance is nil by default (UIKit then uses the standard one with a transparent background);
  // that stays unless an opaque background or a transparent bar was asked for.
  UINavigationBarAppearance *edgeSource = bar.scrollEdgeAppearance;
  if (edgeSource == nil) {
    edgeSource = bar.standardAppearance != nil ? [bar.standardAppearance copy] : [UINavigationBarAppearance new];
    [edgeSource configureWithTransparentBackground];
  }
  item.scrollEdgeAppearance = derive(edgeSource, YES);
  item.compactScrollEdgeAppearance = derive(bar.compactScrollEdgeAppearance ?: edgeSource, YES);
}

- (void)contentSizeCategoryDidChange
{
  if (_appearanceInputs.count > 0 || _resolvesTitleColors) [self applyAppearance];
}

- (void)setResolvesTitleColors:(BOOL)resolves
{
  if (_resolvesTitleColors == resolves) return;
  _resolvesTitleColors = resolves;
  [self applyAppearance];
}

- (BOOL)resolvesTitleColors
{
  return _resolvesTitleColors;
}

- (void)traitsDidChange
{
  if (_resolvesTitleColors) [self applyAppearance];
  // UIKit restyles the search field for the new traits: the theme's colours are written again.
  _searchColorsApplied = nil;
  [self applySearchColors];
}

#pragma mark Subtitles, title menu, vertical bar

/** `verticalBarCompression` (iOS 27.1): when the tab bar and this screen's items share the vertical bar and space is
 *  short, which compresses first. Below 27.1: nothing. */
- (void)applyVerticalBarCompression:(AstryxStackScreenSeamVerticalBarCompression)compression
{
#if defined(__IPHONE_27_1) && __IPHONE_OS_VERSION_MAX_ALLOWED >= __IPHONE_27_1
  if (@available(iOS 27.1, *)) {
    UIVerticalBarCompressionBehavior behavior = UIVerticalBarCompressionBehaviorAutomatic;
    switch (compression) {
      case AstryxStackScreenSeamVerticalBarCompressionPrefersBarItems: behavior = UIVerticalBarCompressionBehaviorPrefersBarItems; break;
      case AstryxStackScreenSeamVerticalBarCompressionPrefersTabBar: behavior = UIVerticalBarCompressionBehaviorPrefersTabBar; break;
      default: break;
    }
    UINavigationItem *item = _controller.navigationItem;
    if (item.verticalBarCompressionBehavior != behavior) item.verticalBarCompressionBehavior = behavior;
  }
#endif
}

- (void)applySubtitles:(id<AstryxStackScreenHost>)props
{
#if defined(__IPHONE_26_0) && __IPHONE_OS_VERSION_MAX_ALLOWED >= __IPHONE_26_0
  if (@available(iOS 26.0, *)) {
    UINavigationItem *item = _controller.navigationItem;
    NSString *subtitle = AstryxChromeString(props.headerSubtitle);
    NSString *largeSubtitle = AstryxChromeString(props.headerLargeSubtitle);
    NSString *nextSubtitle = subtitle.length > 0 ? subtitle : nil;
    NSString *nextLarge = largeSubtitle.length > 0 ? largeSubtitle : nil;
    if (item.subtitle != nextSubtitle && ![item.subtitle isEqualToString:nextSubtitle]) item.subtitle = nextSubtitle;
    if (item.largeSubtitle != nextLarge && ![item.largeSubtitle isEqualToString:nextLarge]) item.largeSubtitle = nextLarge;
  }
#endif
}

- (void)applyTitleMenu:(NSString *)json
{
  if ([json isEqualToString:_titleMenuJSON]) return;
  _titleMenuJSON = json;
  if (@available(iOS 16.0, *)) {
    UINavigationItem *item = _controller.navigationItem;
    if (json.length == 0) {
      item.titleMenuProvider = nil;
      return;
    }
    __weak AstryxStackScreenChrome *weakSelf = self;
    UIMenu *menu = AstryxMenuFromJSON(json, ^(NSString *rowId) {
      AstryxStackScreenChrome *chrome = weakSelf;
      if (chrome == nil) return;
      [chrome->_delegate chromeMenuRowChosen:rowId itemId:@""];
    });
    // The menu is ours alone (UIKit's suggested rename/move/duplicate actions are document-app actions).
    if (menu == nil) {
      item.titleMenuProvider = nil;
    } else {
      item.titleMenuProvider = ^UIMenu *(NSArray<UIMenuElement *> *suggested) {
        return menu;
      };
    }
  }
}

#pragma mark Search


static UINavigationItemSearchBarPlacement AstryxSearchPlacementIntegrated(void) API_AVAILABLE(ios(16.0));

/** iOS 26's integrated button (a search button in the bar that expands into the top field); the in-bar field before 26. */
static UINavigationItemSearchBarPlacement AstryxSearchPlacementIntegratedButton(void) API_AVAILABLE(ios(16.0))
{
#if defined(__IPHONE_26_0) && __IPHONE_OS_VERSION_MAX_ALLOWED >= __IPHONE_26_0
  if (@available(iOS 26.0, *)) return UINavigationItemSearchBarPlacementIntegratedButton;
#endif
  return AstryxSearchPlacementIntegrated();
}

/** In the bar: `Integrated` on iOS 26, the same value's older name `Inline` on 16–25. */
static UINavigationItemSearchBarPlacement AstryxSearchPlacementIntegrated(void) API_AVAILABLE(ios(16.0))
{
#if defined(__IPHONE_26_0) && __IPHONE_OS_VERSION_MAX_ALLOWED >= __IPHONE_26_0
  if (@available(iOS 26.0, *)) return UINavigationItemSearchBarPlacementIntegrated;
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
  return UINavigationItemSearchBarPlacementInline;
#pragma clang diagnostic pop
#else
  return UINavigationItemSearchBarPlacementInline;
#endif
}

- (void)applySearch:(id<AstryxStackScreenHost>)props
{
  UINavigationItem *item = _controller.navigationItem;
  AstryxStackScreenSeamHeaderSearchBarOptions *options = props.headerSearchBarOptions;
  if (!options.enabled) {
    if (_search != nil && item.searchController == _search) {
      // Disabled while searching: end the search first, or UIKit's search presentation and the keyboard stay behind.
      if (_search.isActive) {
        UISearchController *search = _search;
        if ([self isOnTop]) {
          search.active = NO;
        } else {
          [UIView performWithoutAnimation:^{ search.active = NO; }];
        }
      }
      item.searchController = nil;
      [self tearDownSearchDim];
      // The screen scoped current-context presentations to itself only for the search (a Modal with that style, a
      // popover fallback presented from inside it): back to UIKit's default.
      _controller.definesPresentationContext = NO;
    }
    _searchRevealed = NO;  // enabled again later: revealed at rest again
    return;
  }
  if (_search == nil) {
    // The launch warm-up's controller (its text field already built), else a new one: the same object either way.
    _search = AstryxNavigationTakeWarmSearchController() ?: [[UISearchController alloc] initWithSearchResultsController:nil];
    AstryxNavigationLaunchNote(AstryxNavigationLaunchChromeSearch);
    _search.searchResultsUpdater = self;
    _search.searchBar.delegate = self;
    _search.delegate = self;
  }
  _controller.definesPresentationContext = YES;
  UISearchBar *bar = _search.searchBar;
  NSString *placeholder = AstryxChromeString(options.placeholder);
  if (![bar.placeholder ?: @"" isEqualToString:placeholder]) bar.placeholder = placeholder.length > 0 ? placeholder : nil;
  [self applySearchColors];
  switch (options.autoCapitalize) {
    case AstryxStackScreenSeamHeaderSearchBarOptionsAutoCapitalizeNone:
      bar.autocapitalizationType = UITextAutocapitalizationTypeNone;
      break;
    case AstryxStackScreenSeamHeaderSearchBarOptionsAutoCapitalizeWords:
      bar.autocapitalizationType = UITextAutocapitalizationTypeWords;
      break;
    case AstryxStackScreenSeamHeaderSearchBarOptionsAutoCapitalizeCharacters:
      bar.autocapitalizationType = UITextAutocapitalizationTypeAllCharacters;
      break;
    case AstryxStackScreenSeamHeaderSearchBarOptionsAutoCapitalizeSentences:
      bar.autocapitalizationType = UITextAutocapitalizationTypeSentences;
      break;
  }
  // Revision 16: never UIKit's dim (it stays for the whole search); `obscuresBackground` is our dim while the field is empty.
  _search.obscuresBackgroundDuringPresentation = NO;
  _searchDims = options.obscuresBackground;
  [self updateSearchDim];
  // Hide on scroll, revealed at rest (Settings, Files): UIKit starts a hide-on-scroll field tucked when the content sits
  // at its resting offset, so the field shows pinned until the screen has appeared (or for one turn when it arrives on
  // a shown screen), then hides on scroll as asked.
  _searchHidesWhenScrolling = options.hidesWhenScrolling;
  if (options.hidesWhenScrolling && !_searchRevealed) {
    item.hidesSearchBarWhenScrolling = NO;
    if (_screenAppeared) [self finishSearchReveal];  // arriving on a shown screen: after this turn's layout
  } else {
    item.hidesSearchBarWhenScrolling = options.hidesWhenScrolling;
  }
  NSString *cancel = AstryxChromeString(options.cancelButtonText);
  BOOL titledCancel = YES;
  if (@available(iOS 26.0, *)) titledCancel = NO;  // iOS 26's field closes with a glyph button: no title to set
  if (titledCancel && cancel.length > 0 && ![cancel isEqualToString:_searchCancelApplied ?: @""]) {
    // Best effort, iOS 16–25: UISearchBar has no public setter for its cancel button's title; the key is the one React
    // Native screens sets. Applied only on a change (each write may lay the bar out again).
    _searchCancelApplied = cancel;
    @try {
      [bar setValue:cancel forKey:@"cancelButtonText"];
    } @catch (NSException *exception) {
    }
  }
  if (@available(iOS 16.0, *)) {
    switch (options.placement) {
      case AstryxStackScreenSeamHeaderSearchBarOptionsPlacementIntegrated:
        // Revision 15 `integratedAsButton`: iOS 26's search button in the bar, expanding into the field at the top.
        item.preferredSearchBarPlacement = options.integratedAsButton ? AstryxSearchPlacementIntegratedButton() : AstryxSearchPlacementIntegrated();
        break;
      case AstryxStackScreenSeamHeaderSearchBarOptionsPlacementStacked:
        item.preferredSearchBarPlacement = UINavigationItemSearchBarPlacementStacked;
        break;
      case AstryxStackScreenSeamHeaderSearchBarOptionsPlacementAutomatic:
        item.preferredSearchBarPlacement = UINavigationItemSearchBarPlacementAutomatic;
        break;
    }
  }
  // Scopes (revision 13): the scope bar shows while editing (UISearchController's automatic scope bar).
  NSMutableArray<NSString *> *scopes = [NSMutableArray arrayWithCapacity:options.scopeTitles.count];
  for (NSString *title in options.scopeTitles) [scopes addObject:AstryxChromeString(title)];
  if (![bar.scopeButtonTitles ?: @[] isEqualToArray:scopes]) bar.scopeButtonTitles = scopes.count > 0 ? scopes : nil;
  if (scopes.count > 0 && options.selectedScopeIndex != _searchScopeProp) {
    _searchScopeProp = options.selectedScopeIndex;
    NSInteger index = MAX(0, MIN((NSInteger)options.selectedScopeIndex, (NSInteger)scopes.count - 1));
    if (bar.selectedScopeButtonIndex != index) bar.selectedScopeButtonIndex = index;
  }
  // iOS 26 iPhone: `automatic` may move the field into the bottom toolbar; `stacked` keeps it under the title in the
  // navigation bar (UIKit's toolbar integration off), collapsing with the large title.
#if defined(__IPHONE_26_0) && __IPHONE_OS_VERSION_MAX_ALLOWED >= __IPHONE_26_0
  if (@available(iOS 26.0, *)) {
    // A stacked field and the integrated button stay in the navigation bar (never the iPhone's bottom toolbar).
    BOOL inBar = options.placement == AstryxStackScreenSeamHeaderSearchBarOptionsPlacementStacked ||
        (options.placement == AstryxStackScreenSeamHeaderSearchBarOptionsPlacementIntegrated && options.integratedAsButton);
    if (item.searchBarPlacementAllowsToolbarIntegration == inBar) item.searchBarPlacementAllowsToolbarIntegration = !inBar;
  }
#endif
  // Controlled text: written when the prop changes, or when `textRevision` changes (revision 14: re-applies `text` even
  // when it equals the last value sent — the person may have typed since; a repeated link with the same query).
  NSString *text = AstryxChromeString(options.text);
  BOOL revisionChanged = _searchTextRevisionApplied != nil && options.textRevision != _searchTextRevisionApplied.intValue;
  if (_searchTextProp == nil || ![text isEqualToString:_searchTextProp] || revisionChanged) {
    BOOL first = _searchTextProp == nil;
    _searchTextProp = text;
    if (!(first && text.length == 0) && ![bar.text ?: @"" isEqualToString:text]) {
      // Recorded BEFORE the write: UISearchController asks its results updater synchronously inside the text setter
      // while the field is editing, and that report must see this value as already sent (no onSearchChange echo).
      _searchTextReported = text;
      bar.text = text;
    }
  }
  _searchTextRevisionApplied = @(options.textRevision);
  if (item.searchController != _search) item.searchController = _search;
  // autoFocus: first responder once, after the screen's first appearance (a field in a moving bar does not take focus).
  if (options.autoFocus && !_searchAutoFocused) {
    _searchAutoFocused = YES;
    __weak UISearchController *search = _search;
    __weak UIViewController *screen = _controller;
    dispatch_async(dispatch_get_main_queue(), ^{
      UISearchController *controller = search;
      if (controller == nil) return;
      id<UIViewControllerTransitionCoordinator> coordinator = screen.navigationController.transitionCoordinator;
      void (^focus)(void) = ^{ [controller.searchBar becomeFirstResponder]; };
      if (coordinator == nil || ![coordinator animateAlongsideTransition:nil completion:^(id<UIViewControllerTransitionCoordinatorContext> c) { focus(); }]) focus();
    });
  }
}

- (void)setSearchTextColor:(UIColor *)text placeholderColor:(UIColor *)placeholder tintColor:(UIColor *)tint fieldColor:(UIColor *)field
{
  _searchTextColor = text;
  _searchPlaceholderColor = placeholder;
  _searchTintColor = tint;
  _searchFieldColor = field;
}

/**
 * The field's colours: the typed text, the placeholder (an attributed placeholder in that colour) and the magnifier
 * glyph, the bar's tint (caret, selection, cancel) and the field's fill. Without them (nil) UIKit's own colours, which
 * follow the field's interface style. Written when the colours or the placeholder change, and again on a trait change
 * (traitsDidChange: UIKit rebuilds the placeholder's look then).
 */
- (void)applySearchColors
{
  if (_search == nil) return;
  [self applySearchFill];
  UISearchBar *bar = _search.searchBar;
  UISearchTextField *field = bar.searchTextField;
  NSString *placeholder = bar.placeholder ?: @"";
  NSArray *inputs = @[ _searchTextColor ?: NSNull.null, _searchPlaceholderColor ?: NSNull.null, _searchTintColor ?: NSNull.null,
                       _searchFieldColor ?: NSNull.null, placeholder ];
  if ([inputs isEqualToArray:_searchColorsApplied ?: @[]]) return;
  BOOL hadColors = _searchColorsApplied != nil;
  BOOL hasColors = _searchTextColor != nil || _searchPlaceholderColor != nil || _searchTintColor != nil || _searchFieldColor != nil;
  if (!hasColors && !hadColors) return;  // never set: UIKit's field untouched
  if (!_searchDefaultsKept) {
    _searchDefaultsKept = YES;
    _searchDefaultTextColor = field.textColor;
    _searchDefaultGlyphTint = field.leftView.tintColor;
    // UIKit's own placeholder colour (a dynamic system colour), read from its placeholder before the first override.
    NSAttributedString *own = field.attributedPlaceholder;
    UIColor *ownPlaceholder = own.length > 0 ? [own attribute:NSForegroundColorAttributeName atIndex:0 effectiveRange:NULL] : nil;
    _searchDefaultPlaceholderColor = ownPlaceholder ?: UIColor.secondaryLabelColor;
  }
  _searchColorsApplied = hasColors ? inputs : nil;
  field.textColor = _searchTextColor ?: (_searchDefaultTextColor ?: UIColor.labelColor);
  if (placeholder.length > 0) {
    // The theme's colour, or (cleared) UIKit's own again: setting the bar's placeholder alone keeps the last colour.
    NSMutableDictionary *attributes = [NSMutableDictionary dictionary];
    UIFont *font = field.font;
    if (font != nil) attributes[NSFontAttributeName] = font;
    attributes[NSForegroundColorAttributeName] = _searchPlaceholderColor ?: _searchDefaultPlaceholderColor;
    field.attributedPlaceholder = [[NSAttributedString alloc] initWithString:placeholder attributes:attributes];
  }
  field.leftView.tintColor = _searchPlaceholderColor ?: _searchDefaultGlyphTint;
  bar.tintColor = _searchTintColor;  // nil: the tint it inherits again
}

/** Set on a search field once a fill was written to it: from then on its fill is always written (see applySearchFill). */
static char AstryxChromeSearchFillWrittenKey;

/**
 * The field's fill, from the current colours only: the theme's fill when one is sent; else UIKit's own. A field no fill
 * was ever written to keeps UIKit's untouched drawing. A field that had one gets UIKit's tertiarySystemFillColor written,
 * never nil: an explicit nil background draws no capsule at all. That colour is dynamic, so UIKit resolves it for the
 * field's interface style and Increase Contrast itself. The mark sits on the field, so a reused field or controller keeps
 * it. Idempotent; called when the theme's colours change, when the interface style changes (traitsDidChange), and on the
 * screen's layout and appearance (reassertSearchColors), so a quick run of theme switches always ends on the current
 * theme's fill.
 */
- (void)applySearchFill
{
  if (_search == nil) return;
  UISearchTextField *field = _search.searchBar.searchTextField;
  UIColor *fill = _searchFieldColor;
  if (fill != nil) {
    objc_setAssociatedObject(field, &AstryxChromeSearchFillWrittenKey, @YES, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
  } else if (objc_getAssociatedObject(field, &AstryxChromeSearchFillWrittenKey) != nil) {
    fill = UIColor.tertiarySystemFillColor;
  } else {
    return;
  }
  if (![field.backgroundColor isEqual:fill]) field.backgroundColor = fill;
}

- (void)screenDidAppear
{
  _screenAppeared = YES;
  [self reassertSearchColors];
  if (_search != nil && _searchHidesWhenScrolling && !_searchRevealed) [self finishSearchReveal];
}

- (void)screenDidDisappear
{
  _screenAppeared = NO;
}

/** The revealed field now hides on scroll (after the current layout pass placed it). */
- (void)finishSearchReveal
{
  _searchRevealed = YES;
  __weak AstryxStackScreenChrome *weakSelf = self;
  dispatch_async(dispatch_get_main_queue(), ^{
    AstryxStackScreenChrome *chrome = weakSelf;
    if (chrome == nil || chrome->_search == nil) return;
    chrome->_controller.navigationItem.hidesSearchBarWhenScrolling = chrome->_searchHidesWhenScrolling;
  });
}

/**
 * Where our dim goes: the content only, as Calendar — below the navigation bar (which holds the active search field
 * when it sits at the top; the status bar above it stays clear) and, when the field sits at the bottom (the iPhone's
 * toolbar placement), above it. In the screen controller's view; re-read on every layout while it shows.
 */
- (CGRect)searchDimFrame
{
  UIView *host = _controller.view;
  CGRect bounds = host.bounds;
  CGFloat top = 0;
  CGFloat bottom = CGRectGetMaxY(bounds);
  UINavigationController *navigation = _controller.navigationController;
  UINavigationBar *bar = navigation.navigationBar;
  if (bar != nil && bar.window != nil && !navigation.navigationBarHidden) {
    top = MAX(top, CGRectGetMaxY([bar convertRect:bar.bounds toView:host]));
  }
  UISearchBar *field = _search.searchBar;
  if (field != nil && field.window != nil && !field.isHidden) {
    CGRect frame = [field convertRect:field.bounds toView:host];
    if (CGRectGetMidY(frame) > CGRectGetMidY(bounds)) {
      bottom = MIN(bottom, CGRectGetMinY(frame));  // a field at the bottom: the dim stops above it
    } else {
      top = MAX(top, CGRectGetMaxY(frame));        // a field below the bar (not inside it): the dim starts under it
    }
  }
  if (bottom <= top) return CGRectMake(0, top, CGRectGetWidth(bounds), 0);
  return CGRectMake(0, top, CGRectGetWidth(bounds), bottom - top);
}

/** Removes our dim now and gives the screen under it back to VoiceOver (search disabled, chrome gone). */
- (void)tearDownSearchDim
{
  if (_searchDim == nil) return;
  for (UIView *sibling in _controller.view.subviews) {
    if (sibling != _searchDim) sibling.accessibilityElementsHidden = NO;
  }
  [_searchDim removeFromSuperview];
  _searchDim = nil;
}

/** Our dim (revision 16): over the screen while the search is active and the field empty, when `obscuresBackground`. */
- (void)updateSearchDim
{
  BOOL show = _searchDims && _search != nil && _search.isActive && (_search.searchBar.text ?: @"").length == 0;
  if (show && _searchDim == nil) {
    _searchDim = [[AstryxSearchDimView alloc] initWithFrame:[self searchDimFrame]];
    __weak AstryxStackScreenChrome *weakSelf = self;
    _searchDim.onDismiss = ^{
      AstryxStackScreenChrome *chrome = weakSelf;
      if (chrome != nil && chrome->_search.isActive) chrome->_search.active = NO;
    };
  }
  if (_searchDim == nil) return;
  if (show && _searchDim.superview != _controller.view) {
    _searchDim.frame = [self searchDimFrame];
    [_controller.view addSubview:_searchDim];
  }
  if (show) {
    [_controller.view bringSubviewToFront:_searchDim];
    _searchDim.frame = [self searchDimFrame];
  }
  BOOL visible = !_searchDim.hidden && _searchDim.alpha > 0;
  if (show == visible) return;
  AstryxSearchDimView *dim = _searchDim;
  if (show) dim.hidden = NO;
  // VoiceOver parity with touch: while the dim shows, the screen under it is out of reach (UIKit's dim does the same).
  for (UIView *sibling in _controller.view.subviews) {
    if (sibling != dim) sibling.accessibilityElementsHidden = show;
  }
  [UIView animateWithDuration:UIAccessibilityIsReduceMotionEnabled() ? 0 : 0.2
      animations:^{ dim.alpha = show ? 1 : 0; }
      completion:^(BOOL finished) {
        if (!show && dim.alpha == 0) dim.hidden = YES;
      }];
  UIAccessibilityPostNotification(UIAccessibilityLayoutChangedNotification, nil);
}

- (void)willPresentSearchController:(UISearchController *)searchController
{
  [self updateSearchDim];
}

- (void)didPresentSearchController:(UISearchController *)searchController
{
  [self updateSearchDim];
}

- (void)willDismissSearchController:(UISearchController *)searchController
{
  __weak AstryxStackScreenChrome *weakSelf = self;
  dispatch_async(dispatch_get_main_queue(), ^{ [weakSelf updateSearchDim]; });
}

- (void)didDismissSearchController:(UISearchController *)searchController
{
  [self updateSearchDim];
}

- (void)updateSearchResultsForSearchController:(UISearchController *)searchController
{
  NSString *text = searchController.searchBar.text ?: @"";
  // A dimming search with text shows the pass-through results: the search's own view must not take the touches meant for
  // the screen under it (an empty field keeps it, so a tap on the dim ends the search as UIKit does).
  [self updateSearchDim];
  if ([text isEqualToString:_searchTextReported ?: @""]) return;
  _searchTextReported = text;
  [_delegate chromeSearchTextChanged:text];
}

- (void)searchBarTextDidBeginEditing:(UISearchBar *)searchBar
{
  [_delegate chromeSearchFocused];
}

- (void)searchBarTextDidEndEditing:(UISearchBar *)searchBar
{
  [_delegate chromeSearchBlurred];
}

- (void)searchBarCancelButtonClicked:(UISearchBar *)searchBar
{
  [_delegate chromeSearchCancelled];
}

- (void)searchBarSearchButtonClicked:(UISearchBar *)searchBar
{
  [_delegate chromeSearchButtonPressed:searchBar.text ?: @""];
}

- (void)searchBar:(UISearchBar *)searchBar selectedScopeButtonIndexDidChange:(NSInteger)selectedScope
{
  [_delegate chromeSearchScopeChanged:selectedScope];
}

#pragma mark Scroll edge effects

- (void)contentScrollViewDidChange:(UIScrollView *)scrollView
{
  if (scrollView == _scrollView) return;
  _scrollView = scrollView;
  [self watchToolbarScroll];
  [self applyScrollEdgeEffects];
  [self applyBand];
}

/**
 * The colour band behind the transparent expanded bar (AstryxLargeTitleBand.h): in the registered content scroll view
 * (scrolls away with the content); none without one (known gap). Removed from its
 * previous place whenever the place changes, the combination ends, or the scroll view left this screen (a recycled or
 * re-keyed scroll view never keeps it).
 */
- (void)applyBand
{
  UIScrollView *scrollView = _scrollView;
  UIView *view = _view;
  if (scrollView != nil && view != nil && ![scrollView isDescendantOfView:view]) scrollView = nil;
  // Only ever in the content scroll view (not a Fabric mounting container); a screen without one gets no band.
  UIView *host = _bandColor == nil ? nil : scrollView;
  UIView *previous = _bandHost;
  if (previous != nil && previous != host) AstryxRemoveLargeTitleBand(previous);
  _bandHost = host;
  if (host == nil) return;
  if (AstryxPlaceScrollingLargeTitleBand(scrollView, _bandColor, view) == nil) _bandHost = nil;
}

- (void)applyScrollEdgeEffects
{
#if defined(__IPHONE_26_0) && __IPHONE_OS_VERSION_MAX_ALLOWED >= __IPHONE_26_0
  if (@available(iOS 26.0, *)) {
    UIScrollView *scrollView = _scrollView;
    if (scrollView == nil) return;
    void (^apply)(UIScrollEdgeEffect *, NSString *) = ^(UIScrollEdgeEffect *effect, NSString *value) {
      effect.hidden = [value isEqualToString:@"hidden"];
      effect.style = [value isEqualToString:@"soft"] ? UIScrollEdgeEffectStyle.softStyle
          : [value isEqualToString:@"hard"]          ? UIScrollEdgeEffectStyle.hardStyle
                                                     : UIScrollEdgeEffectStyle.automaticStyle;
    };
    apply(scrollView.topEdgeEffect, _edgeTop);
    apply(scrollView.bottomEdgeEffect, _edgeBottom);
  }
#endif
}

#pragma mark On top

- (void)applyTintTo:(UINavigationBar *)bar
{
  if (bar == nil) return;
  if (_tint != nil) {
    if (![bar.tintColor isEqual:_tint]) bar.tintColor = _tint;
    objc_setAssociatedObject(bar, &AstryxChromeTintedBarKey, @YES, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
  } else if ([objc_getAssociatedObject(bar, &AstryxChromeTintedBarKey) boolValue]) {
    bar.tintColor = nil;
    objc_setAssociatedObject(bar, &AstryxChromeTintedBarKey, nil, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
  }
}

/** Whether the toolbar shows now: `toolbarShown`, unless a drag hid it (`toolbarHidesOnScroll`). */
- (BOOL)toolbarVisible
{
  return _toolbarShown && !_toolbarScrollHidden;
}

/** The toolbar follows this screen's `toolbarShown` while it is on top; during a transition, alongside it. */
- (void)applyToolbarVisibility
{
  UINavigationController *navigation = _controller.navigationController;
  BOOL visible = [self toolbarVisible];
  if (![self isOnTop] || navigation.toolbarHidden != visible) return;
  id<UIViewControllerTransitionCoordinator> coordinator = navigation.transitionCoordinator;
  if (coordinator == nil) {
    [navigation setToolbarHidden:!visible animated:!UIAccessibilityIsReduceMotionEnabled()];
    return;
  }
  __weak AstryxStackScreenChrome *weakSelf = self;
  BOOL queued = [coordinator animateAlongsideTransition:nil
                                             completion:^(id<UIViewControllerTransitionCoordinatorContext> context) {
                                               AstryxStackScreenChrome *chrome = weakSelf;
                                               if (chrome == nil || context.isCancelled) return;
                                               [chrome applyToolbarVisibility];
                                             }];
  if (!queued) [navigation setToolbarHidden:!visible animated:NO];
}

#pragma mark Toolbar hides on scroll (revision 11)

- (void)contentScrollViewDidScroll
{
  UIScrollView *scrollView = _toolbarScrollView;
  if (!_toolbarScrollHidden || scrollView == nil || scrollView.isTracking) return;
  // A fling decelerating into the top or the end: the rule's "always shown there" (no slop: no drag is running).
  CGFloat offset = scrollView.contentOffset.y;
  CGFloat rest = -scrollView.adjustedContentInset.top;
  CGFloat end = scrollView.contentSize.height - scrollView.bounds.size.height + scrollView.adjustedContentInset.bottom;
  if (AstryxToolbarScrollHides(YES, offset, offset, rest, end)) return;
  _toolbarScrollHidden = NO;
  [self applyToolbarVisibility];
}

/** Follows the content scroll view's pan (a person's drag) while `toolbarHidesOnScroll`; nothing else hides it. */
- (void)watchToolbarScroll
{
  UIScrollView *target = _toolbarHidesOnScroll ? _scrollView : nil;
  UIScrollView *previous = _toolbarScrollView;
  if (previous == target) return;
  [previous.panGestureRecognizer removeTarget:self action:@selector(toolbarScrollPanned:)];
  _toolbarScrollView = target;
  [target.panGestureRecognizer addTarget:self action:@selector(toolbarScrollPanned:)];
}

- (void)toolbarScrollPanned:(UIPanGestureRecognizer *)pan
{
  UIScrollView *scrollView = _toolbarScrollView;
  if (scrollView == nil || !_toolbarHidesOnScroll || !_toolbarShown || ![self isOnTop]) return;
  CGFloat offset = scrollView.contentOffset.y;
  CGFloat rest = -scrollView.adjustedContentInset.top;
  CGFloat end = scrollView.contentSize.height - scrollView.bounds.size.height + scrollView.adjustedContentInset.bottom;
  if (pan.state == UIGestureRecognizerStateBegan) {
    _toolbarScrollAnchor = offset;
    return;
  }
  if (pan.state != UIGestureRecognizerStateChanged && pan.state != UIGestureRecognizerStateEnded) return;
  // The end shows the toolbar only once the drag ends (hiding it lowers the end by the toolbar's height: applied while
  // dragging, the two would flap near the end); the top shows it at once.
  BOOL hidden = AstryxToolbarScrollHides(_toolbarScrollHidden, offset, _toolbarScrollAnchor, rest,
                                         pan.state == UIGestureRecognizerStateEnded ? end : CGFLOAT_MAX);
  if (hidden != _toolbarScrollHidden) {
    _toolbarScrollHidden = hidden;
    _toolbarScrollAnchor = offset;  // the next change measures from here
    [self applyToolbarVisibility];
  }
}

- (void)screenWillAppearInNavigationController:(UINavigationController *)navigation animated:(BOOL)animated
{
  [self applyTintTo:navigation.navigationBar];
  if (_appearanceWithoutBar) [self applyAppearance];
  // Appearing shows the toolbar again (a drag on this screen's last visit may have hidden it).
  _toolbarScrollHidden = NO;
  if (navigation.toolbarHidden == _toolbarShown) [navigation setToolbarHidden:!_toolbarShown animated:animated];
}

@end
