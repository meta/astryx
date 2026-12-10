// Copyright (c) Meta Platforms, Inc. and affiliates.

// XCTest of the navigation hosts' icon loader (navigation/AstryxNavigationIcon.mm), the one path the stack's bar items
// and the tabs' buttons take: every image source, for a Preview project's runtime namespace and for the app's. A project
// draws a data: image and files its namespace may read — never an app file, never a remote image (no request is made);
// the app draws every source, and its remote images load through the icon cache's own ephemeral session (not the
// shared session, so no app cookies).
#import <XCTest/XCTest.h>

#include <vector>
#import <UIKit/UIKit.h>

#import "AstryxIconCache.h"
#import "AstryxNavigationIcon.h"
#import "AstryxProjectNetworking.h"
#import "AstryxVectorImage.h"
#import "AstryxPlatformRegistry.h"

static NSString *const kProject = @"preview-0123456789abcdef";

/** A 40×40 PNG (larger than the 28 pt bar side, so fitting shows). */
static NSData *AstryxTestPNG(void)
{
  UIGraphicsImageRendererFormat *format = [UIGraphicsImageRendererFormat preferredFormat];
  format.scale = 1;
  UIImage *image = [[[UIGraphicsImageRenderer alloc] initWithSize:CGSizeMake(40, 40) format:format] imageWithActions:^(UIGraphicsImageRendererContext *context) {
    [UIColor.redColor setFill];
    UIRectFill(CGRectMake(0, 0, 40, 40));
  }];
  return UIImagePNGRepresentation(image);
}

static NSString *AstryxTestWrite(NSURL *directory, NSString *name)
{
  [NSFileManager.defaultManager createDirectoryAtURL:directory withIntermediateDirectories:YES attributes:nil error:nil];
  NSURL *file = [directory URLByAppendingPathComponent:name];
  [AstryxTestPNG() writeToURL:file atomically:YES];
  return file.path;
}

/** Whether any pixel of the image has alpha above half (a drawing happened). */
static BOOL AstryxImageHasOpaquePixel(UIImage *image)
{
  CGImageRef cg = image.CGImage;
  if (cg == NULL) return NO;
  size_t width = CGImageGetWidth(cg), height = CGImageGetHeight(cg);
  std::vector<uint8_t> alpha(width * height);
  CGContextRef ctx = CGBitmapContextCreate(alpha.data(), width, height, 8, width, NULL, kCGImageAlphaOnly);
  if (ctx == NULL) return NO;
  CGContextDrawImage(ctx, CGRectMake(0, 0, width, height), cg);
  CGContextRelease(ctx);
  for (uint8_t a : alpha) if (a > 127) return YES;
  return NO;
}

@interface AstryxNavigationIconSecurityTests : XCTestCase
@end

@implementation AstryxNavigationIconSecurityTests {
  NSString *_projectFile;
  NSString *_appFile;
}

- (void)setUp
{
  NSURL *caches = [NSFileManager.defaultManager URLsForDirectory:NSCachesDirectory inDomains:NSUserDomainMask].firstObject;
  // The project's own files (its AstryxFiles cache) and a file of the app's (outside every project's namespace).
  _projectFile = AstryxTestWrite([[caches URLByAppendingPathComponent:@"AstryxFiles"] URLByAppendingPathComponent:kProject], @"tab-icon.png");
  _appFile = AstryxTestWrite([NSURL fileURLWithPath:NSTemporaryDirectory()], [NSString stringWithFormat:@"app-tab-icon-%@.png", NSUUID.UUID.UUIDString]);
}

- (void)tearDown
{
  [NSFileManager.defaultManager removeItemAtPath:_projectFile error:nil];
  [NSFileManager.defaultManager removeItemAtPath:_appFile error:nil];
}

- (UIImage *)iconFor:(NSString *)uri ns:(NSString *)ns remote:(void (^)(UIImage *))remote
{
  return AstryxNavigationIconImage(nil, nil, uri, nil, 28, 0, ns, remote);
}

- (void)testAProjectDrawsDataAndItsOwnFilesFittedToTheBar
{
  NSString *data = [@"data:image/png;base64," stringByAppendingString:[AstryxTestPNG() base64EncodedStringWithOptions:0]];
  for (NSString *uri in @[ data, _projectFile, [NSURL fileURLWithPath:_projectFile].absoluteString ]) {
    UIImage *image = [self iconFor:uri ns:kProject remote:nil];
    XCTAssertNotNil(image, @"%@", uri);
    XCTAssertLessThanOrEqual(MAX(image.size.width, image.size.height), 28, @"%@", uri);
  }
}

- (void)testAProjectNeverDrawsAnAppFile
{
  for (NSString *uri in @[ _appFile, [NSURL fileURLWithPath:_appFile].absoluteString, @"FILE:///etc/hosts", @"/etc/hosts", @"../Info.plist" ]) {
    XCTAssertNil([self iconFor:uri ns:kProject remote:nil], @"%@", uri);
  }
}

// A file: icon string that does not parse as a URL ([NSURL URLWithString:] answers nil) reads nothing in a project: the
// file rule refuses a nil URL, so the icon loader never falls back to the raw string.
- (void)testAMalformedFileIconReadsNothingInAProject
{
  XCTAssertFalse(AstryxNamespaceMayReadFile(kProject, nil));
  for (NSString *uri in @[ @"file://[", @"file:", @"FILE://[::1", @"file://%%" ]) {
    XCTAssertFalse([AstryxIconCache mayLoadURI:uri inNamespace:kProject], @"%@", uri);
    XCTAssertNil([self iconFor:uri ns:kProject remote:nil], @"%@", uri);
  }
}

- (void)testAProjectNeverRequestsARemoteIcon
{
  __block BOOL called = NO;
  for (NSString *uri in @[ @"https://cdn.example.com/tab.png", @"HTTP://10.0.2.2:8081/assets/tab.png", @"ftp://example.com/tab.png", @"custom://tab" ]) {
    XCTAssertNil([self iconFor:uri ns:kProject remote:^(UIImage *loaded) { called = YES; }], @"%@", uri);
    XCTAssertFalse([AstryxIconCache mayLoadURI:uri inNamespace:kProject], @"%@", uri);
  }
  [[NSRunLoop mainRunLoop] runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.3]];
  XCTAssertFalse(called, @"a project's remote icon completion never runs");
}

- (void)testTheAppDrawsEverySource
{
  NSString *data = [@"data:image/png;base64," stringByAppendingString:[AstryxTestPNG() base64EncodedStringWithOptions:0]];
  for (NSString *ns in @[ [NSNull null], @"app" ]) {
    NSString *runtime = [ns isKindOfClass:NSString.class] ? (NSString *)ns : nil;
    for (NSString *uri in @[ data, _appFile, [NSURL fileURLWithPath:_appFile].absoluteString, _projectFile ]) {
      XCTAssertNotNil([self iconFor:uri ns:runtime remote:nil], @"%@ (%@)", uri, runtime);
    }
    // A remote icon is the app's to load: allowed, and deferred to the cache's loader (nothing synchronous).
    XCTAssertTrue([AstryxIconCache mayLoadURI:@"https://cdn.example.com/tab.png" inNamespace:runtime]);
    XCTAssertNil([self iconFor:@"https://127.0.0.1:9/tab.png" ns:runtime remote:nil]);
  }
}

- (void)testRemoteIconsUseTheCachesEphemeralSessionNotTheSharedOne
{
  NSURLSession *session = [AstryxIconCache.shared valueForKey:@"session"];
  XCTAssertNotNil(session);
  XCTAssertNotEqual(session, NSURLSession.sharedSession);
  XCTAssertNotEqual(session.configuration.HTTPCookieStorage, NSHTTPCookieStorage.sharedHTTPCookieStorage, @"no app cookies");
  XCTAssertNotEqual(session.configuration.URLCache, NSURLCache.sharedURLCache);
}

- (void)testAnSFSymbolWinsAndAGlyphNameDrawsNoLetters
{
  XCTAssertNotNil(AstryxNavigationIconImage(@"house", nil, _appFile, nil, 28, 0, kProject, nil));
  XCTAssertNil(AstryxNavigationIconImage(nil, @"not-a-symbol-name", nil, nil, 28, 0, kProject, nil), @"a long glyph name draws nothing");
  XCTAssertNotNil(AstryxNavigationIconImage(nil, @"A", nil, nil, 28, 0, kProject, nil), @"one character draws as a template");
}

static NSString *const kSearchScene = @"{\"version\":1,\"viewBox\":[0,0,24,24],\"fit\":\"meet\",\"alignX\":0.5,\"alignY\":0.5,\"shapes\":[{\"path\":[0,11,11,1,21,21],\"stroke\":\"#000000ff\",\"strokeWidth\":2,\"strokeCap\":\"round\",\"strokeJoin\":\"round\"}]}";

/** Revision 8 / tabs 3: a built-in glyph's `scene` draws where the glyph has no SF Symbol — a template image at the bar's size, for any runtime (path data, no file). */
- (void)testABuiltInGlyphsSceneDrawsAsATemplateAtTheBarsSizeAfterSFSymbolAndImage
{
  UIImage *drawn = AstryxNavigationIconImage(nil, @"fileTypeCorner", nil, kSearchScene, 28, 0, kProject, nil);
  XCTAssertNotNil(drawn, @"a scene draws for a project runtime too: it is the host's own path data");
  XCTAssertEqual(drawn.renderingMode, UIImageRenderingModeAlwaysTemplate, @"the bar tints it");
  XCTAssertEqualWithAccuracy(drawn.size.width, 28, 0.01);
  XCTAssertEqualWithAccuracy(drawn.size.height, 28, 0.01);
  XCTAssertTrue(drawn.scale >= 1);
  // Something was drawn: the stroke crosses the middle of the square.
  XCTAssertTrue(AstryxImageHasOpaquePixel(drawn), @"the glyph's stroke is in the bitmap");
  // Order: an SF Symbol wins over a scene; an image the runtime may load wins over a scene; a scene wins over the glyph name's letters.
  XCTAssertEqualObjects(AstryxNavigationIconImage(@"house", nil, nil, kSearchScene, 28, 0, kProject, nil), [UIImage systemImageNamed:@"house"]);
  UIImage *fromFile = AstryxNavigationIconImage(nil, nil, _projectFile, kSearchScene, 28, 0, kProject, nil);
  XCTAssertNotNil(fromFile);
  XCTAssertNotEqualObjects(fromFile, drawn, @"the project's own file image wins over the scene");
  UIImage *letter = AstryxNavigationIconImage(nil, @"A", nil, kSearchScene, 28, 0, nil, nil);
  XCTAssertNotNil(letter);
  XCTAssertEqualWithAccuracy(letter.size.width, 28, 0.01, @"the scene drew (a letter image is measured text, not the bar's square)");
  // An unreadable scene falls to the glyph: a long name draws nothing, a short one its letter.
  XCTAssertNil(AstryxNavigationIconImage(nil, @"not-a-symbol-name", nil, @"not json", 28, 0, nil, nil));
  XCTAssertNotNil(AstryxNavigationIconImage(nil, @"A", nil, @"{\"version\":9}", 28, 0, nil, nil));
  // Core's renderer on its own: empty scene, bad size → nil; a readable scene → a template image at the asked scale.
  XCTAssertNil(AstryxVectorImageFromScene(@"", CGSizeMake(24, 24), 2));
  XCTAssertNil(AstryxVectorImageFromScene(@"{\"version\":1,\"shapes\":[]}", CGSizeMake(24, 24), 2), @"nothing to draw");
  XCTAssertNil(AstryxVectorImageFromScene(kSearchScene, CGSizeZero, 2));
  UIImage *three = AstryxVectorImageFromScene(kSearchScene, CGSizeMake(24, 24), 3);
  XCTAssertEqualWithAccuracy(three.scale, 3, 0.01);
  XCTAssertEqualWithAccuracy(three.size.width, 24, 0.01);
  XCTAssertEqual(three.renderingMode, UIImageRenderingModeAlwaysTemplate);
}

- (void)testALookupMissInsideAPreviewHostLoadsAsAProjectNotTheApp
{
  AstryxPlatformRegistry *registry = AstryxPlatformRegistry.shared;
  AstryxNamespaceForView saved = registry.namespaceForView;
  registry.namespaceForView = ^NSString *_Nullable(UIView *view) { return nil; };
  Class previewHost = NSClassFromString(@"AstryxPreviewHostView");
  XCTAssertNotNil(previewHost);
  UIView *boundary = [[previewHost alloc] initWithFrame:CGRectMake(0, 0, 100, 100)];
  UIView *inner = [UIView new];
  UIView *tab = [UIView new];
  [boundary addSubview:inner];
  [inner addSubview:tab];
  UIView *outside = [UIView new];
  XCTAssertEqualObjects(AstryxNavigationRuntimeNamespace(tab), AstryxNavigationUnresolvedProject);
  XCTAssertNil(AstryxNavigationRuntimeNamespace(outside), @"outside every project host: the app's");
  NSString *ns = AstryxNavigationRuntimeNamespace(tab);
  XCTAssertNil(AstryxNavigationIconImage(nil, nil, _appFile, nil, 28, 0, ns, nil), @"an unresolved project reads no app file");
  XCTAssertNil(AstryxNavigationIconImage(nil, nil, _projectFile, nil, 28, 0, ns, nil), @"nor another project's file");
  XCTAssertFalse([AstryxIconCache mayLoadURI:@"https://cdn.example.com/tab.png" inNamespace:ns]);
  NSString *data = [@"data:image/png;base64," stringByAppendingString:[AstryxTestPNG() base64EncodedStringWithOptions:0]];
  XCTAssertNotNil(AstryxNavigationIconImage(nil, nil, data, nil, 28, 0, ns, nil), @"data: still draws");
  // A resolved namespace wins over the boundary rule.
  registry.namespaceForView = ^NSString *_Nullable(UIView *view) { return kProject; };
  XCTAssertEqualObjects(AstryxNavigationRuntimeNamespace(tab), kProject);
  registry.namespaceForView = saved;
}

@end
