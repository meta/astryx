// Copyright (c) Meta Platforms, Inc. and affiliates.

// The system menu builds its UIMenu lazily (menu/AstryxSystemMenu.mm): a `menu` update keeps only the JSON, and the menu
// is built when first needed — so a list of closed menus parses and builds nothing at mount.
#import <XCTest/XCTest.h>
#import <UIKit/UIKit.h>

#import "AstryxSystemMenu.h"
#import "AstryxSystemMenuSurfaceView.h"
#import <react/renderer/components/AstryxPlatformSpec/Props.h>

using namespace facebook::react;

@interface AstryxSystemMenuSurfaceView (LazyBuildTesting) <UIContextMenuInteractionDelegate>
- (BOOL)prepareButtonMenu;
- (void)presentMenu;
@end

/** The menu's UIKit half (AstryxSystemMenuSurfaceView), where its menu state, interaction and recognizers live. */
static AstryxSystemMenuSurfaceView *SurfaceOf(AstryxSystemMenu *menu)
{
  return [menu valueForKey:@"_surface"];
}

static NSString *MenuJSON(NSUInteger rows)
{
  NSMutableArray *children = [NSMutableArray array];
  for (NSUInteger index = 0; index < rows; index++) {
    [children addObject:@{@"t" : @"action", @"id" : [NSString stringWithFormat:@"row-%lu", (unsigned long)index], @"title" : @"Row"}];
  }
  NSData *data = [NSJSONSerialization dataWithJSONObject:@{@"children" : children} options:0 error:nil];
  return [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding];
}

@interface AstryxSystemMenuLazyBuildTests : XCTestCase
@end

@implementation AstryxSystemMenuLazyBuildTests {
  Props::Shared _previous;
}

- (void)update:(AstryxSystemMenu *)view rows:(NSUInteger)rows trigger:(AstryxSystemMenuTrigger)trigger disabled:(BOOL)disabled
{
  auto props = std::make_shared<AstryxSystemMenuProps>();
  props->menu = std::string(MenuJSON(rows).UTF8String);
  props->trigger = trigger;
  props->menuDisabled = disabled;
  [view updateProps:props oldProps:_previous];
  _previous = props;
}

- (UIButton *)buttonOf:(AstryxSystemMenu *)view
{
  return [SurfaceOf(view) valueForKey:@"_button"];
}

- (void)testATapMenuBuildsNothingAtMountAndBuildsOnItsPrimaryAction
{
  AstryxSystemMenu *view = [[AstryxSystemMenu alloc] initWithFrame:CGRectMake(0, 0, 100, 44)];
  [self update:view rows:2 trigger:AstryxSystemMenuTrigger::Tap disabled:NO];
  XCTAssertNil([SurfaceOf(view) valueForKey:@"_menu"], @"nothing built at mount");
  XCTAssertNotNil([self buttonOf:view].menu, @"the placeholder keeps the button a pull-down");
  XCTAssertEqual([self buttonOf:view].menu.children.count, 0u);
  XCTAssertTrue([SurfaceOf(view) prepareButtonMenu]);
  XCTAssertEqual([self buttonOf:view].menu.children.count, 2u, @"built when the button's menu is first needed");
  XCTAssertTrue([SurfaceOf(view) prepareButtonMenu], @"already built: kept");
  XCTAssertEqual([self buttonOf:view].menu.children.count, 2u);
  // A new menu while closed: back to the placeholder; the hit test that gives the next touch to the button rebuilds it.
  [self update:view rows:3 trigger:AstryxSystemMenuTrigger::Tap disabled:NO];
  XCTAssertNil([SurfaceOf(view) valueForKey:@"_menu"]);
  XCTAssertEqual([self buttonOf:view].menu.children.count, 0u);
  XCTAssertEqual([view hitTest:CGPointMake(10, 10) withEvent:nil], [self buttonOf:view]);
  XCTAssertEqual([self buttonOf:view].menu.children.count, 3u, @"built at the hit test, before UIKit sees the touch");
}

- (void)testPresentingANeverOpenedTapMenuInstallsTheBuiltMenuFirst
{
  if (@available(iOS 17.4, *)) {
    UIWindow *window = [[UIWindow alloc] initWithFrame:CGRectMake(0, 0, 200, 200)];
    AstryxSystemMenu *view = [[AstryxSystemMenu alloc] initWithFrame:CGRectMake(0, 0, 100, 44)];
    [window addSubview:view];
    [self update:view rows:2 trigger:AstryxSystemMenuTrigger::Tap disabled:NO];
    XCTAssertEqual([self buttonOf:view].menu.children.count, 0u, @"the placeholder until first need");
    [SurfaceOf(view) presentMenu];
    XCTAssertEqual([self buttonOf:view].menu.children.count, 2u, @"performPrimaryAction never hit-tests: built before it");
  }
}

- (void)testADisabledTapMenuCarriesNoMenu
{
  AstryxSystemMenu *view = [[AstryxSystemMenu alloc] initWithFrame:CGRectMake(0, 0, 100, 44)];
  [self update:view rows:2 trigger:AstryxSystemMenuTrigger::Tap disabled:YES];
  XCTAssertNil([self buttonOf:view].menu);
}

- (void)testALongPressMenuBuildsWhenUIKitAsksForItsConfiguration
{
  AstryxSystemMenu *view = [[AstryxSystemMenu alloc] initWithFrame:CGRectMake(0, 0, 100, 44)];
  [self update:view rows:2 trigger:AstryxSystemMenuTrigger::LongPress disabled:NO];
  XCTAssertNil([SurfaceOf(view) valueForKey:@"_menu"], @"nothing built at mount");
  XCTAssertNil([self buttonOf:view].menu, @"a long-press menu's button carries none");
  UIContextMenuInteraction *interaction = [SurfaceOf(view) valueForKey:@"_contextInteraction"];
  XCTAssertNotNil(interaction);
  XCTAssertNotNil([SurfaceOf(view) contextMenuInteraction:interaction configurationForMenuAtLocation:CGPointZero]);
  XCTAssertEqual(((UIMenu *)[SurfaceOf(view) valueForKey:@"_menu"]).children.count, 2u, @"built for the configuration");
}

- (void)testALongPressMenuWithNoRowsOpensNothing
{
  AstryxSystemMenu *view = [[AstryxSystemMenu alloc] initWithFrame:CGRectMake(0, 0, 100, 44)];
  [self update:view rows:0 trigger:AstryxSystemMenuTrigger::LongPress disabled:NO];
  UIContextMenuInteraction *interaction = [SurfaceOf(view) valueForKey:@"_contextInteraction"];
  XCTAssertNil([SurfaceOf(view) contextMenuInteraction:interaction configurationForMenuAtLocation:CGPointZero], @"no bare lift");
}

@end
