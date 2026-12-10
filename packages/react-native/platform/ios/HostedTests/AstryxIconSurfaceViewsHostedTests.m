// Copyright (c) Meta Platforms, Inc. and affiliates.

// The engine-neutral icon, symbol and vector views (AstryxIconSurfaceView, AstryxSymbolSurfaceView,
// AstryxVectorSurfaceView), driven the way any engine drives them: through their public headers and the generated seam
// only. This file is plain Objective-C and imports nothing but UIKit, XCTest and those headers, so it also proves the
// headers compile without React Native's (or any C++) headers. Hosted: the vector view's Large Content image needs a
// window. Simulator evidence only.
#import <UIKit/UIKit.h>
#import <XCTest/XCTest.h>

#import <AstryxPlatform/AstryxIconSurfaceView.h>
#import <AstryxPlatform/AstryxSymbolSurfaceView.h>
#import <AstryxPlatform/AstryxVectorSurfaceView.h>

static NSString *const kPlayScene = @"{\"version\":1,\"viewBox\":[0,0,24,24],\"fit\":\"meet\",\"alignX\":0.5,\"alignY\":0.5,\"shapes\":[{\"path\":[0,6,3,1,6,21,1,20,12,4],\"fill\":\"#000000ff\"}]}";

/** An engine's event sink: records each report. */
@interface AstryxVectorSurfaceRecordingSink : NSObject <AstryxVectorViewEvents>
@property (nonatomic, readonly) NSMutableArray<NSString *> *reasons;
@end

@implementation AstryxVectorSurfaceRecordingSink

- (instancetype)init
{
  if (self = [super init]) _reasons = [NSMutableArray new];
  return self;
}

- (void)onVectorError:(NSString *)reason message:(NSString *)message
{
  [_reasons addObject:reason];
}

@end

/** The first UIImageView under `view`, depth first. */
static UIImageView *AstryxFirstImageView(UIView *view)
{
  for (UIView *child in view.subviews) {
    if ([child isKindOfClass:UIImageView.class]) return (UIImageView *)child;
    UIImageView *found = AstryxFirstImageView(child);
    if (found != nil) return found;
  }
  return nil;
}

/** A 4×4 opaque PNG as a data: URI (a mask the icon cache reads synchronously). */
static NSString *AstryxMaskDataURI(void)
{
  UIGraphicsImageRendererFormat *format = [UIGraphicsImageRendererFormat preferredFormat];
  format.scale = 1;
  UIImage *image = [[[UIGraphicsImageRenderer alloc] initWithSize:CGSizeMake(4, 4) format:format] imageWithActions:^(UIGraphicsImageRendererContext *context) {
    [UIColor.blackColor setFill];
    UIRectFill(CGRectMake(0, 0, 4, 4));
  }];
  return [@"data:image/png;base64," stringByAppendingString:[UIImagePNGRepresentation(image) base64EncodedStringWithOptions:0]];
}

@interface AstryxIconSurfaceViewsHostedTests : XCTestCase
@end

@implementation AstryxIconSurfaceViewsHostedTests {
  UIWindow *_window;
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
}

- (void)tearDown
{
  _window.hidden = YES;
  _window = nil;
  [super tearDown];
}

- (void)testEachViewAdoptsItsSeamAndTakesNoTouches
{
  NSArray<UIView *> *views = @[
    [[AstryxIconSurfaceView alloc] initWithFrame:CGRectMake(0, 0, 24, 24)],
    [[AstryxSymbolSurfaceView alloc] initWithFrame:CGRectMake(0, 0, 24, 24)],
    [[AstryxVectorSurfaceView alloc] initWithFrame:CGRectMake(0, 0, 24, 24)],
  ];
  XCTAssertTrue([views[0] conformsToProtocol:@protocol(AstryxIconViewHost)]);
  XCTAssertTrue([views[1] conformsToProtocol:@protocol(AstryxSymbolViewHost)]);
  XCTAssertTrue([views[2] conformsToProtocol:@protocol(AstryxVectorViewHost)]);
  for (UIView *view in views) {
    XCTAssertFalse(view.userInteractionEnabled, @"%@ is a glyph: touches go to the views around it", view.class);
    XCTAssertFalse(view.isAccessibilityElement, @"%@: the engine's props name a labelled icon", view.class);
  }
}

- (void)testTheIconDrawsALocalMaskInTheSameUpdateTintsAndMirrors
{
  AstryxIconSurfaceView *icon = [[AstryxIconSurfaceView alloc] initWithFrame:CGRectMake(0, 0, 24, 24)];
  AstryxIconViewHostSetUri(icon, AstryxMaskDataURI());
  AstryxIconViewHostSetScale(icon, 1);
  AstryxIconViewHostSetTintColor(icon, (AstryxSeamOptionalColor){.present = YES, .rgba = 0xFF0000FF});
  AstryxIconViewHostSetMirrored(icon, YES);
  [icon didUpdateProps];
  UIImageView *imageView = AstryxFirstImageView(icon);
  XCTAssertNotNil(imageView.image, @"a data: mask is drawn before didUpdateProps returns");
  XCTAssertEqual(imageView.transform.a, -1, @"mirrored flips the mask");
  CGFloat red = 0, green = 0, blue = 0, alpha = 0;
  [imageView.tintColor getRed:&red green:&green blue:&blue alpha:&alpha];
  XCTAssertEqualWithAccuracy(red, 1, 0.01, @"the seam colour tints the mask");
  XCTAssertEqualWithAccuracy(green, 0, 0.01);

  icon.tintUIColor = UIColor.systemBlueColor;
  XCTAssertEqualObjects(imageView.tintColor, UIColor.systemBlueColor, @"an engine's dynamic colour replaces the seam colour");
  icon.tintUIColor = nil;
  XCTAssertEqualObjects(imageView.tintColor, UIColor.labelColor, @"no colour: the label colour");

  [icon prepareForReuse];
  XCTAssertNil(imageView.image, @"reuse clears the mask");
  XCTAssertNil(icon.uri);
}

- (void)testTheIconDrawsNothingWithoutAUriAndLoadsOnlyOnAChange
{
  AstryxIconSurfaceView *icon = [[AstryxIconSurfaceView alloc] initWithFrame:CGRectMake(0, 0, 24, 24)];
  icon.uri = AstryxMaskDataURI();
  [icon didUpdateProps];
  XCTAssertNotNil(AstryxFirstImageView(icon).image);
  icon.uri = nil;
  [icon didUpdateProps];
  XCTAssertNil(AstryxFirstImageView(icon).image, @"no URI draws nothing");
  [icon didUpdateProps];
  XCTAssertNil(AstryxFirstImageView(icon).image, @"an update with no change loads nothing");
}

- (void)testTheSymbolDrawsANamedSymbolAndNothingForAnUnknownName
{
  AstryxSymbolSurfaceView *symbol = [[AstryxSymbolSurfaceView alloc] initWithFrame:CGRectMake(0, 0, 24, 24)];
  AstryxSymbolViewHostSetSystemName(symbol, @"star.fill");
  AstryxSymbolViewHostSetPointSize(symbol, 24);
  AstryxSymbolViewHostSetWeight(symbol, AstryxSymbolViewSeamWeightBold);
  [symbol didUpdateProps];
  [symbol layoutIfNeeded];
  UIImageView *imageView = AstryxFirstImageView(symbol);
  XCTAssertNotNil(imageView.image);
  XCTAssertEqual(imageView.image.renderingMode, UIImageRenderingModeAlwaysTemplate);
  XCTAssertTrue(CGRectEqualToRect(imageView.frame, CGRectInset(symbol.bounds, 2, 2)), @"inset by 1/12 of the side, as the masks' padding");
  symbol.symbolUIColor = UIColor.systemGreenColor;
  XCTAssertEqualObjects(imageView.tintColor, UIColor.systemGreenColor);

  symbol.systemName = @"no.such.symbol.astryx";
  [symbol didUpdateProps];
  XCTAssertNil(imageView.image, @"a name UIKit cannot resolve draws nothing");

  // The trigger's first value after reuse is a baseline: it records, and a later change is what plays (no crash, no image change).
  [symbol prepareForReuse];
  XCTAssertNil(imageView.image);
  symbol.effect = AstryxSymbolViewSeamEffectBounce;
  symbol.effectTrigger = 3;
  [symbol didUpdateProps];
  symbol.effectTrigger = 4;
  [symbol didUpdateProps];
  XCTAssertEqual(symbol.effectTrigger, 4);
}

- (void)testTheVectorQueuesAReportUntilASinkIsSet
{
  AstryxVectorSurfaceView *vector = [[AstryxVectorSurfaceView alloc] initWithFrame:CGRectMake(0, 0, 24, 24)];
  AstryxVectorViewHostSetScene(vector, @"{not json");
  [vector didUpdateProps];
  AstryxVectorSurfaceRecordingSink *sink = [AstryxVectorSurfaceRecordingSink new];
  vector.eventSink = sink;
  XCTAssertEqualObjects(sink.reasons, @[ @"unreadable" ], @"the report made before a sink arrives once it is set");

  [vector setSceneData:[kPlayScene dataUsingEncoding:NSUTF8StringEncoding]];
  [vector didUpdateProps];
  XCTAssertEqualObjects(sink.reasons, @[ @"unreadable" ], @"a readable scene reports nothing");
  XCTAssertEqualObjects(vector.scene, kPlayScene, @"the bytes read back as the scene");

  const char bytes[] = {(char)0xFF, (char)0xFE, '{'};
  [vector setSceneData:[NSData dataWithBytes:bytes length:sizeof bytes]];
  [vector didUpdateProps];
  XCTAssertEqualObjects(sink.reasons.lastObject, @"unreadable", @"bytes that are not UTF-8 report as unreadable");

  AstryxVectorViewHostSetScene(vector, @"{\"version\":9}");
  [vector didUpdateProps];
  XCTAssertEqualObjects(sink.reasons.lastObject, @"unsupported-version");
}

- (void)testTheLargeContentImageGoesOnlyWhereTheEngineSays
{
  UIView *press = [[UIView alloc] initWithFrame:CGRectMake(20, 80, 44, 44)];
  press.showsLargeContentViewer = YES;
  [_window.rootViewController.view addSubview:press];
  AstryxVectorSurfaceView *glyph = [[AstryxVectorSurfaceView alloc] initWithFrame:CGRectMake(12, 12, 20, 20)];
  glyph.scene = kPlayScene;
  glyph.isLargeContentImage = YES;
  [glyph didUpdateProps];
  [press addSubview:glyph];
  XCTAssertNil(press.largeContentImage, @"no finder: the view writes to no control");

  __block NSUInteger asked = 0;
  glyph.largeContentTargetFinder = ^UIView *_Nullable(UIView *view) {
    asked += 1;
    return view.superview;
  };
  [glyph ancestorsDidChange];
  UIImage *image = press.largeContentImage;
  XCTAssertNotNil(image, @"the engine's control gets the scene");
  XCTAssertTrue(asked > 0, @"the finder is asked");
  XCTAssertEqual(image.renderingMode, UIImageRenderingModeAlwaysTemplate);
  XCTAssertTrue(press.scalesLargeContentImage);
  XCTAssertEqualWithAccuracy(MAX(image.size.width, image.size.height), 72, 0.5);

  // An owner flipped for right-to-left: the image is drawn again, mirrored.
  UIView *owner = [[UIView alloc] initWithFrame:press.bounds];
  glyph.ownerView = owner;
  owner.layer.transform = CATransform3DMakeScale(-1, 1, 1);
  [glyph ownerTransformDidChange];
  XCTAssertNotEqual(press.largeContentImage, image, @"a new mirroring draws the image again");

  glyph.isLargeContentImage = NO;
  [glyph didUpdateProps];
  XCTAssertNil(press.largeContentImage, @"the prop off takes the image off");
  XCTAssertFalse(press.scalesLargeContentImage);

  glyph.isLargeContentImage = YES;
  [glyph didUpdateProps];
  XCTAssertNotNil(press.largeContentImage);
  [glyph removeFromSuperview];
  XCTAssertNil(press.largeContentImage, @"leaving the window takes it off");
}

@end
