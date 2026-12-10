// Copyright (c) Meta Platforms, Inc. and affiliates.

// The vector view's Large Content Viewer image (AstryxVectorView revision 2, `isLargeContentImage`): in a real window,
// a glyph under a press that shows the viewer (React Native's accessibilityShowsLargeContentViewer, set here directly)
// puts its scene on that press as `largeContentImage` — a template image the HUD tints, `scalesLargeContentImage` YES,
// larger than any bar glyph — through a native host's own view in between (a glass effect's content view), replaces
// it when the scene changes (play to pause), and takes it off when the prop goes, when the view leaves, and never where
// another glyph has taken the press since. The walk stops at a surface's root view. Hosted (didMoveToWindow needs a
// window). Simulator evidence only.
#import <XCTest/XCTest.h>

#import <AstryxPlatform/AstryxVectorImage.h>
#import <AstryxPlatform/AstryxVectorView.h>
#import <React/RCTRootComponentView.h>
#import <React/RCTViewComponentView.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>

using namespace facebook::react;

static NSString *const kPlayScene = @"{\"version\":1,\"viewBox\":[0,0,24,24],\"fit\":\"meet\",\"alignX\":0.5,\"alignY\":0.5,\"shapes\":[{\"path\":[0,6,3,1,6,21,1,20,12,4],\"fill\":\"#000000ff\"}]}";
static NSString *const kPauseScene = @"{\"version\":1,\"viewBox\":[0,0,24,24],\"fit\":\"meet\",\"alignX\":0.5,\"alignY\":0.5,\"shapes\":[{\"path\":[0,6,4,1,10,4,1,10,20,1,6,20,4],\"fill\":\"#000000ff\"},{\"path\":[0,14,4,1,18,4,1,18,20,1,14,20,4],\"fill\":\"#000000ff\"}]}";

@interface AstryxVectorLargeContentTests : XCTestCase
@end

@implementation AstryxVectorLargeContentTests {
  UIWindow *_window;
  Props::Shared _previous;
}

- (void)setUp
{
  [super setUp];
  UIWindowScene *scene = nil;
  for (UIScene *candidate in UIApplication.sharedApplication.connectedScenes) {
    if ([candidate isKindOfClass:UIWindowScene.class]) scene = (UIWindowScene *)candidate;
  }
  _window = scene != nil ? [[UIWindow alloc] initWithWindowScene:scene] : [[UIWindow alloc] initWithFrame:UIScreen.mainScreen.bounds];
  _window.rootViewController = [UIViewController new];
  [_window makeKeyAndVisible];
  _previous = nullptr;
}

- (void)tearDown
{
  _window.hidden = YES;
  _window = nil;
  [super tearDown];
}

- (void)update:(AstryxVectorView *)view scene:(NSString *)scene image:(BOOL)isImage
{
  auto props = std::make_shared<AstryxVectorViewProps>();
  props->scene = std::string(scene.UTF8String);
  props->isLargeContentImage = isImage;
  [view updateProps:props oldProps:(_previous != nullptr ? _previous : view.props)];
  _previous = props;
}

/** A press showing the viewer (as React Native sets it), with a plain view between it and the glyph (a host's own view). */
- (RCTViewComponentView *)pressHolding:(AstryxVectorView *)glyph in:(UIView *)parent
{
  RCTViewComponentView *press = [[RCTViewComponentView alloc] initWithFrame:CGRectMake(20, 80, 44, 44)];
  press.showsLargeContentViewer = YES;
  press.largeContentTitle = @"Play";
  UIView *between = [[UIView alloc] initWithFrame:press.bounds];
  [press addSubview:between];
  [between addSubview:glyph];
  [parent addSubview:press];
  return press;
}

- (NSData *)pixelsOf:(UIImage *)image
{
  return UIImagePNGRepresentation(image);
}

- (void)testTheGlyphIsItsPresssTemplateImageScaledAndFollowsTheScene
{
  AstryxVectorView *glyph = [[AstryxVectorView alloc] initWithFrame:CGRectMake(12, 12, 20, 20)];
  [self update:glyph scene:kPlayScene image:YES];
  RCTViewComponentView *press = [self pressHolding:glyph in:_window.rootViewController.view];
  UIImage *play = press.largeContentImage;
  XCTAssertNotNil(play, @"the glyph's scene is the press's large content image");
  XCTAssertEqual(play.renderingMode, UIImageRenderingModeAlwaysTemplate, @"the HUD tints it");
  XCTAssertTrue(press.scalesLargeContentImage);
  XCTAssertEqualWithAccuracy(MAX(play.size.width, play.size.height), AstryxLargeContentImageSide, 0.5, @"drawn larger than the bar glyph, not its 20 pt");
  XCTAssertEqualObjects(press.largeContentTitle, @"Play", @"the title is left alone");

  [self update:glyph scene:kPauseScene image:YES];
  UIImage *pause = press.largeContentImage;
  XCTAssertNotNil(pause);
  XCTAssertNotEqual(pause, play, @"a new scene replaces the image");
  XCTAssertNotEqualObjects([self pixelsOf:pause], [self pixelsOf:play], @"the pause glyph, not the play glyph");
  XCTAssertEqual(pause.renderingMode, UIImageRenderingModeAlwaysTemplate);
  XCTAssertTrue(press.scalesLargeContentImage);

  [self update:glyph scene:kPauseScene image:NO];
  XCTAssertNil(press.largeContentImage, @"the prop off takes the image off");
  XCTAssertFalse(press.scalesLargeContentImage);
}

- (void)testLeavingTheWindowClearsOnlyItsOwnImage
{
  AstryxVectorView *glyph = [[AstryxVectorView alloc] initWithFrame:CGRectMake(12, 12, 20, 20)];
  [self update:glyph scene:kPlayScene image:YES];
  RCTViewComponentView *press = [self pressHolding:glyph in:_window.rootViewController.view];
  XCTAssertNotNil(press.largeContentImage);
  [glyph removeFromSuperview];
  XCTAssertNil(press.largeContentImage, @"gone with the glyph");

  // Another glyph took the press since: leaving does not clear the other's image.
  AstryxVectorView *first = [[AstryxVectorView alloc] initWithFrame:CGRectMake(0, 0, 20, 20)];
  [self update:first scene:kPlayScene image:YES];
  RCTViewComponentView *shared = [self pressHolding:first in:_window.rootViewController.view];
  _previous = nullptr;
  AstryxVectorView *second = [[AstryxVectorView alloc] initWithFrame:CGRectMake(0, 0, 20, 20)];
  [self update:second scene:kPauseScene image:YES];
  [shared.subviews.firstObject addSubview:second];
  UIImage *secondImage = shared.largeContentImage;
  XCTAssertNotNil(secondImage);
  [first removeFromSuperview];
  XCTAssertEqual(shared.largeContentImage, secondImage, @"the leaving glyph clears only its own image");
}

- (void)testNoImageWithoutTheProp
{
  AstryxVectorView *glyph = [[AstryxVectorView alloc] initWithFrame:CGRectMake(12, 12, 20, 20)];
  [self update:glyph scene:kPlayScene image:NO];
  RCTViewComponentView *press = [self pressHolding:glyph in:_window.rootViewController.view];
  XCTAssertNil(press.largeContentImage, @"a glyph that is not the image sets nothing (revision 1 behaviour)");
}

- (void)testTheWalkStopsAtTheSurfacesRootView
{
  RCTViewComponentView *outer = [[RCTViewComponentView alloc] initWithFrame:_window.bounds];
  outer.showsLargeContentViewer = YES;
  RCTRootComponentView *surfaceRoot = [[RCTRootComponentView alloc] initWithFrame:_window.bounds];
  [outer addSubview:surfaceRoot];
  AstryxVectorView *glyph = [[AstryxVectorView alloc] initWithFrame:CGRectMake(0, 0, 20, 20)];
  [self update:glyph scene:kPlayScene image:YES];
  [surfaceRoot addSubview:glyph];
  [_window.rootViewController.view addSubview:outer];
  XCTAssertNil(outer.largeContentImage, @"never past the glyph's own surface (a Preview project's runtime cannot reach the app's views)");
}

- (void)testAPlainUIKitAncestorIsNeverWritten
{
  UIView *uikit = [[UIView alloc] initWithFrame:_window.bounds];
  uikit.showsLargeContentViewer = YES;
  AstryxVectorView *glyph = [[AstryxVectorView alloc] initWithFrame:CGRectMake(0, 0, 20, 20)];
  [self update:glyph scene:kPlayScene image:YES];
  [uikit addSubview:glyph];
  [_window.rootViewController.view addSubview:uikit];
  XCTAssertNil(uikit.largeContentImage, @"only React Native's views take the image");
}

@end
