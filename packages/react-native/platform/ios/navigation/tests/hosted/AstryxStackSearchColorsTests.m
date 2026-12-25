// Copyright (c) Meta Platforms, Inc. and affiliates.

// The native search field in the theme's chrome: a screen whose own appearance is dark on a light host (a dark-page
// theme in light appearance: the router sends the theme's chrome appearance) draws its search field in the dark trait,
// and the field takes the colours the seam sends — typed text, placeholder and magnifier, tint, fill — whatever trait
// UIKit would draw; cleared, the field is UIKit's own again. Plain Objective-C through the engine-neutral seam.
#import <UIKit/UIKit.h>
#import <XCTest/XCTest.h>

#import <AstryxPlatform/AstryxStackHostSurfaceView.h>
#import <AstryxPlatform/AstryxStackScreenSurfaceView.h>
#import <AstryxPlatform/AstryxSeamColor.h>

@interface AstryxStackSearchColorsTests : XCTestCase
@end

@implementation AstryxStackSearchColorsTests {
  UIWindow *_window;
  UIViewController *_root;
}

- (void)setUp
{
  [super setUp];
  UIWindowScene *scene = nil;
  for (UIScene *candidate in UIApplication.sharedApplication.connectedScenes) {
    if ([candidate isKindOfClass:UIWindowScene.class]) scene = (UIWindowScene *)candidate;
  }
  _window = scene != nil ? [[UIWindow alloc] initWithWindowScene:scene] : [[UIWindow alloc] initWithFrame:UIScreen.mainScreen.bounds];
  _window.overrideUserInterfaceStyle = UIUserInterfaceStyleLight;
  _root = [UIViewController new];
  _window.rootViewController = _root;
  [_window makeKeyAndVisible];
}

- (void)tearDown
{
  _window.hidden = YES;
  _window = nil;
  _root = nil;
  [super tearDown];
}

- (BOOL)spinUntil:(BOOL (^)(void))condition timeout:(NSTimeInterval)timeout
{
  NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:timeout];
  while (!condition() && deadline.timeIntervalSinceNow > 0) {
    [NSRunLoop.mainRunLoop runMode:NSDefaultRunLoopMode beforeDate:[NSDate dateWithTimeIntervalSinceNow:0.02]];
  }
  return condition();
}

static AstryxStackScreenSeamHeaderSearchBarOptions *SearchOptions(AstryxSeamOptionalColor text, AstryxSeamOptionalColor placeholder,
                                                                  AstryxSeamOptionalColor tint, AstryxSeamOptionalColor field)
{
  return [[AstryxStackScreenSeamHeaderSearchBarOptions alloc] initWithEnabled:YES
                                                                    placement:AstryxStackScreenSeamHeaderSearchBarOptionsPlacementStacked
                                                           integratedAsButton:NO
                                                                  placeholder:@"Search components"
                                                               autoCapitalize:AstryxStackScreenSeamHeaderSearchBarOptionsAutoCapitalizeSentences
                                                           hidesWhenScrolling:NO
                                                           obscuresBackground:NO
                                                                         text:nil
                                                             cancelButtonText:nil
                                                                    autoFocus:NO
                                                                  scopeTitles:@[]
                                                           selectedScopeIndex:0
                                                                 textRevision:0
                                                                    textColor:text
                                                             placeholderColor:placeholder
                                                                    tintColor:tint
                                                                   fieldColor:field];
}

/** `color` resolved for `traits` as 0xRRGGBBAA (0 for nil). */
static uint32_t RGBA(UIColor *color, UITraitCollection *traits)
{
  if (color == nil) return 0;
  return AstryxSeamRGBAFromUIColor(color, traits);
}

- (void)testTheFieldTakesTheChromeAppearanceAndTheThemeColours
{
  AstryxStackHostSurfaceView *host = [[AstryxStackHostSurfaceView alloc] initWithFrame:_root.view.bounds];
  AstryxStackHostHostSetNavigatorKey(host, @"search");
  AstryxStackHostHostSetColorScheme(host, AstryxStackHostSeamColorSchemeLight);
  [host didUpdateProps];
  [_root.view addSubview:host];

  // Gothic in light appearance: the page fill is dark, so the router sends the screen the dark chrome appearance.
  AstryxStackScreenSurfaceView *screen = [[AstryxStackScreenSurfaceView alloc] initWithFrame:CGRectZero];
  [screen addSubview:[UIView new]];
  AstryxStackScreenHostSetRouteKey(screen, @"home");
  AstryxStackScreenHostSetTitle(screen, @"Components");
  AstryxStackScreenHostSetAppearance(screen, AstryxStackScreenSeamAppearanceDark);
  const uint32_t text = 0xE8F1F6FF, placeholder = 0x96A0ABFF, tint = 0xE8F1F6FF, field = 0x24292DFF;
  AstryxStackScreenHostSetHeaderSearchBarOptions(
      screen, SearchOptions(AstryxSeamColorMake(text), AstryxSeamColorMake(placeholder), AstryxSeamColorMake(tint), AstryxSeamColorMake(field)));
  [screen didUpdateProps];
  [host insertScreen:screen atIndex:0];
  [host contentDidChange];

  UISearchController *search = screen.controller.navigationItem.searchController;
  XCTAssertNotNil(search, @"the screen builds its native search field");
  UISearchBar *bar = search.searchBar;
  UISearchTextField *textField = bar.searchTextField;
  XCTAssertTrue([self spinUntil:^BOOL { return bar.window != nil; } timeout:3], @"the field is in the bar");
  // UIKit restyles the field as it joins the bar; after the screen's next layout the theme's colours hold.
  [screen.controller.view setNeedsLayout];
  [screen.controller.view layoutIfNeeded];
  XCTAssertEqual(screen.controller.overrideUserInterfaceStyle, UIUserInterfaceStyleDark);
  XCTAssertEqual(textField.traitCollection.userInterfaceStyle, UIUserInterfaceStyleDark,
                 @"the field draws in the screen's chrome appearance, not the light host's");
  UITraitCollection *traits = textField.traitCollection;
  XCTAssertEqual(RGBA(textField.textColor, traits), text);
  UIColor *placeholderColor = [textField.attributedPlaceholder attribute:NSForegroundColorAttributeName atIndex:0 effectiveRange:NULL];
  XCTAssertEqual(RGBA(placeholderColor, traits), placeholder);
  XCTAssertEqualObjects(textField.attributedPlaceholder.string, @"Search components");
  XCTAssertEqual(RGBA(textField.leftView.tintColor, traits), placeholder, @"the magnifier takes the placeholder colour");
  XCTAssertEqual(RGBA(bar.tintColor, traits), tint);
  XCTAssertEqual(RGBA(textField.backgroundColor, traits), field);

  // A new placeholder keeps the colour.
  AstryxStackScreenSeamHeaderSearchBarOptions *options = SearchOptions(AstryxSeamColorMake(text), AstryxSeamColorMake(placeholder),
                                                                       AstryxSeamColorMake(tint), AstryxSeamColorMake(field));
  AstryxStackScreenHostSetHeaderSearchBarOptions(
      screen, [[AstryxStackScreenSeamHeaderSearchBarOptions alloc] initWithEnabled:YES
                                                                         placement:options.placement
                                                                integratedAsButton:NO
                                                                       placeholder:@"Find"
                                                                    autoCapitalize:options.autoCapitalize
                                                                hidesWhenScrolling:NO
                                                                obscuresBackground:NO
                                                                              text:nil
                                                                  cancelButtonText:nil
                                                                         autoFocus:NO
                                                                       scopeTitles:@[]
                                                                selectedScopeIndex:0
                                                                      textRevision:0
                                                                         textColor:options.textColor
                                                                  placeholderColor:options.placeholderColor
                                                                         tintColor:options.tintColor
                                                                        fieldColor:options.fieldColor]);
  [screen didUpdateProps];
  XCTAssertEqualObjects(textField.attributedPlaceholder.string, @"Find");
  placeholderColor = [textField.attributedPlaceholder attribute:NSForegroundColorAttributeName atIndex:0 effectiveRange:NULL];
  XCTAssertEqual(RGBA(placeholderColor, textField.traitCollection), placeholder);

  // Cleared (a theme that asks for the system's field): UIKit's own colours again.
  AstryxStackScreenHostSetHeaderSearchBarOptions(screen, SearchOptions(AstryxSeamColorUnset(), AstryxSeamColorUnset(), AstryxSeamColorUnset(), AstryxSeamColorUnset()));
  [screen didUpdateProps];
  XCTAssertNotEqual(RGBA(textField.backgroundColor, textField.traitCollection), field, @"the field's own fill is back (UIKit's, or none: UIKit draws its capsule)");
  XCTAssertNotEqual(RGBA(bar.tintColor, textField.traitCollection), tint, @"the bar's own tint is back");
  XCTAssertNotEqual(RGBA(textField.textColor, textField.traitCollection), text, @"the field's own text colour is back");
  placeholderColor = [textField.attributedPlaceholder attribute:NSForegroundColorAttributeName atIndex:0 effectiveRange:NULL];
  XCTAssertNotEqual(RGBA(placeholderColor, textField.traitCollection), placeholder, @"the field's own placeholder colour is back");
  XCTAssertEqualObjects(textField.attributedPlaceholder.string, @"Search components");
  [host tearDown];
}

/** Colours without a fill (the theme's fill would not show on its page): UIKit's own fill stays on the field. */
- (void)testColoursWithoutAFillLeaveUIKitsFill
{
  AstryxStackHostSurfaceView *host = [[AstryxStackHostSurfaceView alloc] initWithFrame:_root.view.bounds];
  AstryxStackHostHostSetNavigatorKey(host, @"search");
  AstryxStackHostHostSetColorScheme(host, AstryxStackHostSeamColorSchemeLight);
  [host didUpdateProps];
  [_root.view addSubview:host];
  AstryxStackScreenSurfaceView *screen = [[AstryxStackScreenSurfaceView alloc] initWithFrame:CGRectZero];
  [screen addSubview:[UIView new]];
  AstryxStackScreenHostSetRouteKey(screen, @"home");
  AstryxStackScreenHostSetTitle(screen, @"Components");
  AstryxStackScreenHostSetHeaderSearchBarOptions(screen, SearchOptions(AstryxSeamColorUnset(), AstryxSeamColorUnset(), AstryxSeamColorUnset(), AstryxSeamColorUnset()));
  [screen didUpdateProps];
  [host insertScreen:screen atIndex:0];
  [host contentDidChange];
  UISearchController *search = screen.controller.navigationItem.searchController;
  XCTAssertNotNil(search);
  UISearchTextField *textField = search.searchBar.searchTextField;
  XCTAssertTrue([self spinUntil:^BOOL { return search.searchBar.window != nil; } timeout:3]);
  [screen.controller.view setNeedsLayout];
  [screen.controller.view layoutIfNeeded];
  UIColor *own = textField.backgroundColor;
  UITraitCollection *traits = textField.traitCollection;
  const uint32_t placeholder = 0x474747FF;
  AstryxStackScreenHostSetHeaderSearchBarOptions(
      screen, SearchOptions(AstryxSeamColorMake(0x000000FF), AstryxSeamColorMake(placeholder), AstryxSeamColorMake(0x1B1B1BFF), AstryxSeamColorUnset()));
  [screen didUpdateProps];
  [screen.controller.view setNeedsLayout];
  [screen.controller.view layoutIfNeeded];
  XCTAssertEqual(RGBA(textField.backgroundColor, traits), RGBA(own, traits), @"UIKit's own fill is left as it is");
  UIColor *placeholderColor = [textField.attributedPlaceholder attribute:NSForegroundColorAttributeName atIndex:0 effectiveRange:NULL];
  XCTAssertEqual(RGBA(placeholderColor, traits), placeholder, @"the other colours still apply");
  [host tearDown];
}

/**
 * Themes switched quickly, with no settle between them (the screen starts as a theme with colours but no fill, as
 * Neutral does): the field's fill is the current theme's after every switch — the theme's own fill, else UIKit's
 * tertiarySystemFill, never none — and still after the next layout.
 */
- (void)testQuickThemeSwitchesKeepTheCurrentThemesFill
{
  AstryxStackHostSurfaceView *host = [[AstryxStackHostSurfaceView alloc] initWithFrame:_root.view.bounds];
  AstryxStackHostHostSetNavigatorKey(host, @"search");
  AstryxStackHostHostSetColorScheme(host, AstryxStackHostSeamColorSchemeLight);
  [host didUpdateProps];
  [_root.view addSubview:host];
  AstryxStackScreenSurfaceView *screen = [[AstryxStackScreenSurfaceView alloc] initWithFrame:CGRectZero];
  [screen addSubview:[UIView new]];
  AstryxStackScreenHostSetRouteKey(screen, @"home");
  AstryxStackScreenHostSetTitle(screen, @"Components");
  AstryxStackScreenSeamHeaderSearchBarOptions *noFill = SearchOptions(
      AstryxSeamColorMake(0x3E481DFF), AstryxSeamColorMake(0x546427FF), AstryxSeamColorMake(0x3E481DFF), AstryxSeamColorUnset());
  AstryxStackScreenSeamHeaderSearchBarOptions *ownFill = SearchOptions(
      AstryxSeamColorMake(0x25252AFF), AstryxSeamColorMake(0x5F5F64FF), AstryxSeamColorMake(0x25252AFF), AstryxSeamColorMake(0xE2E2E8FF));
  AstryxStackScreenSeamHeaderSearchBarOptions *noColours =
      SearchOptions(AstryxSeamColorUnset(), AstryxSeamColorUnset(), AstryxSeamColorUnset(), AstryxSeamColorUnset());
  AstryxStackScreenHostSetHeaderSearchBarOptions(screen, noFill);
  [screen didUpdateProps];
  [host insertScreen:screen atIndex:0];
  [host contentDidChange];
  UISearchController *search = screen.controller.navigationItem.searchController;
  XCTAssertNotNil(search);
  UISearchTextField *textField = search.searchBar.searchTextField;
  XCTAssertTrue([self spinUntil:^BOOL { return search.searchBar.window != nil; } timeout:3]);
  NSArray<AstryxStackScreenSeamHeaderSearchBarOptions *> *steps = @[ ownFill, noFill, ownFill, noFill, ownFill, noColours ];
  NSArray<NSString *> *names = @[ @"own fill", @"no fill", @"own fill again", @"no fill again", @"own fill a third time", @"no colours" ];
  for (NSUInteger i = 0; i < steps.count; i++) {
    AstryxStackScreenHostSetHeaderSearchBarOptions(screen, steps[i]);
    [screen didUpdateProps];
    UITraitCollection *traits = textField.traitCollection;
    uint32_t expected = steps[i] == ownFill ? 0xE2E2E8FFu : RGBA(UIColor.tertiarySystemFillColor, traits);
    XCTAssertNotEqual(expected & 0xFFu, 0u);
    XCTAssertEqual(RGBA(textField.backgroundColor, traits), expected, @"%@: the current theme's fill at once", names[i]);
    [screen.controller.view setNeedsLayout];
    [screen.controller.view layoutIfNeeded];
    XCTAssertEqual(RGBA(textField.backgroundColor, traits), expected, @"%@: the current theme's fill after a layout", names[i]);
  }
  [host tearDown];
}

@end
