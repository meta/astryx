// Copyright (c) Meta Platforms, Inc. and affiliates.

// The native Button applies only what changed (controls/AstryxNativeButton.mm): a props update that leaves the
// configuration's inputs alone builds no new UIButtonConfiguration, equal content is measured once per process, and
// the UIButton a run of updates leaves behind is the same as one built from the last props alone (what the button did
// before, when every update re-applied everything): configuration, colours, enabled, accessibility and pixels.
#import <XCTest/XCTest.h>
#include <functional>
#include <vector>
#import <UIKit/UIKit.h>

#import "AstryxNativeButton.h"
#import "AstryxPixelRounding.h"
#import <react/renderer/components/AstryxPlatformSpec/Props.h>

using namespace facebook::react;

@interface AstryxNativeButton (PropsTesting)
- (CGSize)fittingSize;
@end

// The UIKit work lives in the component's engine-neutral view (`_host`); these reach into it.
@implementation AstryxNativeButton (PropsTesting)
- (CGSize)fittingSize
{
  return [[self valueForKey:@"_host"] fittingSize];
}
@end

using ButtonProps = std::shared_ptr<AstryxNativeButtonProps>;

static ButtonProps BaseProps(NSString *title)
{
  auto props = std::make_shared<AstryxNativeButtonProps>();
  props->title = std::string(title.UTF8String);
  props->variant = AstryxNativeButtonVariant::Primary;
  props->size = AstryxNativeButtonSize::Md;
  props->appearance.colorScheme = "light";
  props->appearance.accent = colorFromComponents({0.1f, 0.4f, 0.9f, 1.0f});
  props->appearance.radius = 10;
  props->tintForeground = colorFromComponents({1.0f, 1.0f, 1.0f, 1.0f});
  props->pressSlop = 10;
  props->axLabel = std::string(title.UTF8String);
  return props;
}

static ButtonProps Clone(const ButtonProps &props)
{
  return std::make_shared<AstryxNativeButtonProps>(*props);
}

@interface AstryxNativeButtonPropsTests : XCTestCase
@end

@implementation AstryxNativeButtonPropsTests {
  UIWindow *_window;
}

- (void)setUp
{
  UIWindowScene *scene = nil;
  for (UIScene *candidate in UIApplication.sharedApplication.connectedScenes) {
    if ([candidate isKindOfClass:UIWindowScene.class]) scene = (UIWindowScene *)candidate;
  }
  _window = scene != nil ? [[UIWindow alloc] initWithWindowScene:scene] : [[UIWindow alloc] initWithFrame:CGRectMake(0, 0, 400, 400)];
  _window.frame = CGRectMake(0, 0, 400, 400);
  _window.hidden = NO;
}

- (void)tearDown
{
  _window.hidden = YES;
  _window = nil;
}

- (AstryxNativeButton *)mount
{
  AstryxNativeButton *view = [[AstryxNativeButton alloc] initWithFrame:CGRectMake(20, 20, 200, 44)];
  [_window addSubview:view];
  return view;
}

- (UIButton *)buttonOf:(AstryxNativeButton *)view
{
  return [[view valueForKey:@"_host"] valueForKey:@"_button"];
}

- (int)buildsOf:(AstryxNativeButton *)view
{
  return [[[view valueForKey:@"_host"] valueForKey:@"_configurationBuilds"] intValue];
}

- (int)measuresOf:(AstryxNativeButton *)view
{
  return [[[view valueForKey:@"_host"] valueForKey:@"_sizeMeasures"] intValue];
}

- (void)apply:(const ButtonProps &)props to:(AstryxNativeButton *)view previous:(ButtonProps &)previous
{
  [view updateProps:props oldProps:previous];
  previous = props;
}

- (void)testAnUpdateThatLeavesTheContentAloneBuildsNoConfiguration
{
  AstryxNativeButton *view = [self mount];
  ButtonProps previous;
  ButtonProps props = BaseProps(@"Done");
  [self apply:props to:view previous:previous];
  XCTAssertEqual([self buildsOf:view], 1);
  UIButtonConfiguration *first = [self buttonOf:view].configuration;

  // A re-render that changes nothing (a new props object with equal values).
  [self apply:Clone(props) to:view previous:previous];
  XCTAssertEqual([self buildsOf:view], 1, @"equal props: no rebuild");

  // Unrelated props: accessibility, press slop, enabled, colours.
  ButtonProps unrelated = Clone(previous);
  unrelated->axHint = "Marks the row";
  unrelated->axSelected = true;
  unrelated->pressSlop = 24;
  unrelated->enabled = false;
  unrelated->appearance.accent = colorFromComponents({0.9f, 0.2f, 0.1f, 1.0f});
  [self apply:unrelated to:view previous:previous];
  XCTAssertEqual([self buildsOf:view], 1, @"accessibility/slop/enabled/accent: no rebuild");
  XCTAssertEqualObjects([self buttonOf:view].accessibilityHint, @"Marks the row");
  XCTAssertTrue(([self buttonOf:view].accessibilityTraits & UIAccessibilityTraitSelected) != 0);
  XCTAssertFalse([self buttonOf:view].enabled);
  XCTAssertEqual(((NSNumber *)[[self buttonOf:view] valueForKey:@"pressSlop"]).doubleValue, 24.0);

  // The content: a new title rebuilds once.
  ButtonProps retitled = Clone(previous);
  retitled->title = "Undo";
  retitled->axLabel = "Undo";
  [self apply:retitled to:view previous:previous];
  XCTAssertEqual([self buildsOf:view], 2, @"a new title: one rebuild");
  XCTAssertEqualObjects([self buttonOf:view].configuration.title, @"Undo");
  XCTAssertEqualObjects([self buttonOf:view].accessibilityLabel, @"Undo");
  XCTAssertNotEqualObjects(first.title, [self buttonOf:view].configuration.title);
}

- (void)testEqualContentIsMeasuredOncePerProcess
{
  // A title no other test uses, so the shared cache starts without it.
  NSString *title = [NSString stringWithFormat:@"Measure %@", NSUUID.UUID.UUIDString];
  AstryxNativeButton *one = [self mount];
  AstryxNativeButton *two = [self mount];
  ButtonProps previousOne, previousTwo;
  [self apply:BaseProps(title) to:one previous:previousOne];
  [self apply:BaseProps(title) to:two previous:previousTwo];
  CGSize first = [one fittingSize];
  XCTAssertEqual([self measuresOf:one], 1);
  CGSize second = [two fittingSize];
  XCTAssertEqual([self measuresOf:two], 0, @"the second button with equal content measures nothing");
  XCTAssertTrue(CGSizeEqualToSize(first, second));
  CGSize fresh = [[self buttonOf:two] sizeThatFits:CGSizeMake(CGFLOAT_MAX, CGFLOAT_MAX)];
  // Rounded up to the device pixel, not to whole points (AstryxPixelRounding.h): the same scale the view reads.
  UIView *host = [self buttonOf:two];
  CGFloat scale = host.traitCollection.displayScale > 0 ? host.traitCollection.displayScale : host.window.windowScene.screen.scale;
  if (scale <= 0) scale = 1;
  XCTAssertTrue(CGSizeEqualToSize(second, CGSizeMake(AstryxCeilToPixel(fresh.width, scale), AstryxCeilToPixel(fresh.height, scale))),
                @"the cached size is the measured size, on the device pixel");
  XCTAssertEqualWithAccuracy(second.height * scale, round(second.height * scale), 1e-6, @"a whole number of pixels");

  // Different content (a symbol, loading, another size) is its own entry.
  ButtonProps withIcon = Clone(previousTwo);
  withIcon->systemImage = "checkmark";
  [self apply:withIcon to:two previous:previousTwo];
  CGSize iconSize = [two fittingSize];
  XCTAssertEqual([self measuresOf:two], 1);
  XCTAssertGreaterThan(iconSize.width, first.width);
}

/** Every piece of UIKit state the button sets, for comparing two buttons. */
- (void)assertButton:(AstryxNativeButton *)a matches:(AstryxNativeButton *)b step:(NSString *)step
{
  UIButton *x = [self buttonOf:a];
  UIButton *y = [self buttonOf:b];
  UIButtonConfiguration *cx = x.configuration;
  UIButtonConfiguration *cy = y.configuration;
  XCTAssertEqualObjects(cx.title, cy.title, @"%@", step);
  XCTAssertEqual(cx.buttonSize, cy.buttonSize, @"%@", step);
  XCTAssertEqualObjects(cx.image, cy.image, @"%@", step);
  XCTAssertEqual(cx.imagePadding, cy.imagePadding, @"%@", step);
  XCTAssertEqual(cx.showsActivityIndicator, cy.showsActivityIndicator, @"%@", step);
  XCTAssertEqualObjects(cx.baseForegroundColor, cy.baseForegroundColor, @"%@", step);
  XCTAssertEqualObjects(cx.baseBackgroundColor, cy.baseBackgroundColor, @"%@", step);
  XCTAssertEqual(cx.cornerStyle, cy.cornerStyle, @"%@", step);
  XCTAssertEqual(cx.background.cornerRadius, cy.background.cornerRadius, @"%@", step);
  XCTAssertEqual(cx.titleLineBreakMode, cy.titleLineBreakMode, @"%@", step);
  XCTAssertTrue(NSDirectionalEdgeInsetsEqualToDirectionalEdgeInsets(cx.contentInsets, cy.contentInsets), @"%@", step);
  XCTAssertEqualObjects(x.tintColor, y.tintColor, @"%@", step);
  XCTAssertEqual(x.role, y.role, @"%@", step);
  XCTAssertEqual(x.enabled, y.enabled, @"%@", step);
  XCTAssertEqual(a.overrideUserInterfaceStyle, b.overrideUserInterfaceStyle, @"%@", step);
  XCTAssertEqual(x.isAccessibilityElement, y.isAccessibilityElement, @"%@", step);
  XCTAssertEqualObjects(x.accessibilityLabel, y.accessibilityLabel, @"%@", step);
  XCTAssertEqualObjects(x.accessibilityHint, y.accessibilityHint, @"%@", step);
  XCTAssertEqual(x.accessibilityTraits, y.accessibilityTraits, @"%@", step);
  XCTAssertEqualObjects(x.accessibilityValue, y.accessibilityValue, @"%@", step);
  XCTAssertEqualObjects(x.accessibilityLanguage, y.accessibilityLanguage, @"%@", step);
  XCTAssertTrue(CGSizeEqualToSize([a fittingSize], [b fittingSize]), @"%@", step);
  XCTAssertEqualObjects([self pixelsOf:a], [self pixelsOf:b], @"%@: pixels", step);
}

- (NSData *)pixelsOf:(AstryxNativeButton *)view
{
  [view layoutIfNeeded];
  UIGraphicsImageRendererFormat *format = [UIGraphicsImageRendererFormat formatForTraitCollection:view.traitCollection];
  format.scale = 2;
  UIGraphicsImageRenderer *renderer = [[UIGraphicsImageRenderer alloc] initWithBounds:view.bounds format:format];
  UIImage *image = [renderer imageWithActions:^(UIGraphicsImageRendererContext *context) {
    [view.layer renderInContext:context.CGContext];
  }];
  return UIImagePNGRepresentation(image);
}

- (void)testARunOfUpdatesLeavesTheSameButtonAsTheLastPropsAlone
{
  AstryxNativeButton *incremental = [self mount];
  ButtonProps previous;
  [self apply:BaseProps(@"Done") to:incremental previous:previous];

  NSMutableArray<NSString *> *names = [NSMutableArray array];
  std::vector<std::function<void(AstryxNativeButtonProps &)>> steps;
  [names addObject:@"title"];
  steps.push_back([](AstryxNativeButtonProps &p) { p.title = "Undo"; p.axLabel = "Undo"; });
  [names addObject:@"dark mode + accent"];
  steps.push_back([](AstryxNativeButtonProps &p) { p.appearance.colorScheme = "dark"; p.appearance.accent = colorFromComponents({0.9f, 0.8f, 0.2f, 1.0f}); });
  [names addObject:@"secondary, large, icon"];
  steps.push_back([](AstryxNativeButtonProps &p) { p.variant = AstryxNativeButtonVariant::Secondary; p.size = AstryxNativeButtonSize::Lg; p.systemImage = "star"; });
  [names addObject:@"loading + busy value"];
  steps.push_back([](AstryxNativeButtonProps &p) { p.loading = true; p.axValue = "Loading"; });
  [names addObject:@"destructive, disabled"];
  steps.push_back([](AstryxNativeButtonProps &p) { p.variant = AstryxNativeButtonVariant::Destructive; p.enabled = false; p.loading = false; p.axValue = ""; });
  [names addObject:@"system corners, link, selected, hint, language"];
  steps.push_back([](AstryxNativeButtonProps &p) {
    p.appearance.radius = 0;
    p.axLink = true;
    p.axSelected = true;
    p.axHint = "Deletes it";
    p.axLanguage = "fr";
  });
  [names addObject:@"legacy dark/tint (no appearance mode)"];
  steps.push_back([](AstryxNativeButtonProps &p) {
    p.appearance.colorScheme = "";
    p.dark = true;
    p.tint = colorFromComponents({0.2f, 0.7f, 0.3f, 1.0f});
    p.variant = AstryxNativeButtonVariant::Ghost;
  });
  [names addObject:@"glass, small, no icon, empty label"];
  steps.push_back([](AstryxNativeButtonProps &p) {
    p.buttonStyle = AstryxNativeButtonButtonStyle::Glass;
    p.size = AstryxNativeButtonSize::Sm;
    p.systemImage = "";
    p.axLabel = "";
    p.enabled = true;
  });
  [names addObject:@"not an element"];
  steps.push_back([](AstryxNativeButtonProps &p) { p.axAccessible = false; });

  for (size_t index = 0; index < steps.size(); index++) {
    ButtonProps next = Clone(previous);
    steps[index](*next);
    [self apply:next to:incremental previous:previous];
    AstryxNativeButton *fresh = [self mount];
    ButtonProps none;
    [self apply:Clone(previous) to:fresh previous:none];
    [self assertButton:incremental matches:fresh step:names[index]];
    [fresh removeFromSuperview];
  }
}


/** A disabled button says so to accessibility (UIAccessibilityTraitNotEnabled), from the first props and on a change. */
- (void)testADisabledButtonIsNotEnabledToAccessibility
{
  AstryxNativeButton *view = [self mount];
  ButtonProps previous = BaseProps(@"Delete");
  ButtonProps disabled = Clone(previous);
  disabled->variant = AstryxNativeButtonVariant::Destructive;
  disabled->enabled = false;
  disabled->loading = true;
  disabled->axValue = "Deleting";
  [view updateProps:disabled oldProps:BaseProps(@"Delete")];
  previous = disabled;
  UIButton *button = [self buttonOf:view];
  XCTAssertFalse(button.enabled);
  XCTAssertTrue((button.accessibilityTraits & UIAccessibilityTraitNotEnabled) != 0, @"traits %llx", button.accessibilityTraits);
  XCTAssertTrue((button.accessibilityTraits & UIAccessibilityTraitButton) != 0);
  XCTAssertEqualObjects(button.accessibilityValue, @"Deleting");

  ButtonProps enabled = Clone(previous);
  enabled->enabled = true;
  enabled->loading = false;
  enabled->axValue = "";
  [self apply:enabled to:view previous:previous];
  XCTAssertTrue(button.enabled);
  XCTAssertTrue((button.accessibilityTraits & UIAccessibilityTraitNotEnabled) == 0, @"traits %llx", button.accessibilityTraits);

  // Only `enabled` changes: the traits follow it.
  ButtonProps again = Clone(previous);
  again->enabled = false;
  [self apply:again to:view previous:previous];
  XCTAssertTrue((button.accessibilityTraits & UIAccessibilityTraitNotEnabled) != 0, @"traits %llx", button.accessibilityTraits);
  XCTAssertEqualObjects(button.accessibilityLabel, @"Delete");
}

@end
