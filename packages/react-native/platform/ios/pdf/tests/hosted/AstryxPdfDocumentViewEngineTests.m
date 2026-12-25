// Copyright (c) Meta Platforms, Inc. and affiliates.

// The PDF view's engine-neutral half (AstryxPdfDocumentView) driven as an engine other than React Native drives it:
// this file is plain Objective-C (no C++), imports only UIKit, XCTest and the view's own header — so it also proves that
// header builds without React Native's — and goes through AstryxPdfViewHost alone: props set, didUpdateProps (the
// document loads at its end), events to its own sink, the page commands. Real PDFView in the test host's window.
#import <UIKit/UIKit.h>
#import <XCTest/XCTest.h>

#import "AstryxPdfDocumentView.h"

/** An engine's event sink: records the loads, page changes and errors, in order. */
@interface AstryxPdfEngineTestSink : NSObject <AstryxPdfViewEvents>
@property (nonatomic, readonly) NSMutableArray<NSNumber *> *loads;
@property (nonatomic, readonly) NSMutableArray<NSNumber *> *pages;
@property (nonatomic, readonly) NSMutableArray<NSString *> *errors;
@end

@implementation AstryxPdfEngineTestSink

- (instancetype)init
{
  if ((self = [super init])) {
    _loads = [NSMutableArray array];
    _pages = [NSMutableArray array];
    _errors = [NSMutableArray array];
  }
  return self;
}

- (void)onPdfLoad:(int32_t)pageCount { [_loads addObject:@(pageCount)]; }
- (void)onPdfPageChange:(int32_t)page pageCount:(int32_t)pageCount { [_pages addObject:@(page)]; }
- (void)onPdfScaleChange:(double)scale {}
- (void)onPdfError:(NSString *)reason message:(NSString *)message { [_errors addObject:reason]; }
- (void)onPdfFindResult:(int32_t)requestId status:(NSString *)status reason:(NSString *)reason message:(NSString *)message query:(NSString *)query count:(int32_t)count index:(int32_t)index pageIndex:(int32_t)pageIndex {}

@end

@interface AstryxPdfDocumentViewEngineTests : XCTestCase
@end

@implementation AstryxPdfDocumentViewEngineTests {
  UIWindow *_window;
  AstryxPdfDocumentView *_view;
  AstryxPdfEngineTestSink *_sink;
  NSURL *_fixture;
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
  _sink = [AstryxPdfEngineTestSink new];
  // Six pages, each its own text.
  UIGraphicsPDFRenderer *renderer = [[UIGraphicsPDFRenderer alloc] initWithBounds:CGRectMake(0, 0, 612, 792)];
  NSData *data = [renderer PDFDataWithActions:^(UIGraphicsPDFRendererContext *context) {
    for (NSInteger page = 1; page <= 6; page++) {
      [context beginPage];
      NSString *text = [NSString stringWithFormat:@"Page %ld", (long)page];
      [text drawInRect:CGRectMake(48, 48, 516, 696) withAttributes:@{NSFontAttributeName : [UIFont systemFontOfSize:24]}];
    }
  }];
  _fixture = [NSURL fileURLWithPath:[NSTemporaryDirectory() stringByAppendingPathComponent:@"astryx-pdf-engine-fixture.pdf"]];
  [data writeToURL:_fixture atomically:YES];
}

- (void)tearDown
{
  [_view removeFromSuperview];
  _view = nil;
  _window.hidden = YES;
  _window = nil;
  [NSFileManager.defaultManager removeItemAtURL:_fixture error:nil];
  [super tearDown];
}

- (BOOL)waitFor:(BOOL (^)(void))condition timeout:(NSTimeInterval)timeout
{
  NSDate *end = [NSDate dateWithTimeIntervalSinceNow:timeout];
  while (!condition() && [end timeIntervalSinceNow] > 0) {
    [NSRunLoop.mainRunLoop runMode:NSDefaultRunLoopMode beforeDate:[NSDate dateWithTimeIntervalSinceNow:0.02]];
  }
  return condition();
}

- (void)testAnEngineDrivesTheViewThroughTheHostAlone
{
  _view = [[AstryxPdfDocumentView alloc] initWithFrame:_window.bounds];
  [_window.rootViewController.view addSubview:_view];
  id<AstryxPdfViewHost> host = _view;
  host.eventSink = _sink;
  host.source = _fixture.absoluteString;
  host.initialPage = 2;
  [host didUpdateProps];
  // The document loads at the end of the update (no hold set): the load at once, the initial page on the next turn.
  XCTAssertEqualObjects(_sink.loads, (@[ @6 ]));
  AstryxPdfEngineTestSink *sink = _sink;
  XCTAssertTrue([self waitFor:^BOOL {
    return [sink.pages.lastObject isEqual:@2];
  } timeout:10], @"the initial page is shown and reported");
  [host goToPage:4 animated:NO];
  XCTAssertTrue([self waitFor:^BOOL {
    return [sink.pages.lastObject isEqual:@4];
  } timeout:10], @"goToPage moves and the page change reaches the sink");
  [host goToPage:0 animated:NO];
  XCTAssertTrue([self waitFor:^BOOL {
    return [sink.pages.lastObject isEqual:@0];
  } timeout:10]);
  XCTAssertEqual(sink.errors.count, 0u);
}

- (void)testAHeldLoadWaitsForLoadPendingDocument
{
  _view = [[AstryxPdfDocumentView alloc] initWithFrame:_window.bounds];
  [_window.rootViewController.view addSubview:_view];
  _view.eventSink = _sink;
  _view.holdsDocumentLoad = YES;
  _view.source = _fixture.absoluteString;
  [_view didUpdateProps];
  _view.holdsDocumentLoad = NO;
  XCTAssertEqual(_sink.loads.count, 0u, @"held: nothing loads in the update");
  [_view loadPendingDocument];
  XCTAssertEqualObjects(_sink.loads, (@[ @6 ]));
  [_view loadPendingDocument];
  XCTAssertEqual(_sink.loads.count, 1u, @"nothing pending, nothing loads");
}

- (void)testAMissingFileIsReported
{
  _view = [[AstryxPdfDocumentView alloc] initWithFrame:_window.bounds];
  [_window.rootViewController.view addSubview:_view];
  _view.eventSink = _sink;
  _view.source = [_fixture URLByAppendingPathExtension:@"gone"].absoluteString;
  [_view didUpdateProps];
  XCTAssertEqualObjects(_sink.errors, (@[ @"missing-file" ]));
}

@end
