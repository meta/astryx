// Copyright (c) Meta Platforms, Inc. and affiliates.

// The PDF view's find (ios/pdf/AstryxPdfDocumentView.mm, spec revision 2) on a fixture document with known text, in a real
// window: the count (every match, no limit), the current match's page, the match highlighted and selected on that page,
// next and previous wrapping, case sensitivity, a newer find superseding one still searching, clearFind, and iOS 16+'s
// system find bar. Hosted (PDFView lays out and selects only in a window). Simulator evidence only.
#import <PDFKit/PDFKit.h>
#import <XCTest/XCTest.h>

#import "../../AstryxPdfView.h"

@interface AstryxPdfFindHostedTests : XCTestCase
@end

@implementation AstryxPdfFindHostedTests {
  UIWindow *_window;
  AstryxPdfView *_view;
  NSURL *_fixture;
  NSMutableArray<NSDictionary *> *_answers;
  XCTestExpectation *_waiting;
  NSUInteger _awaitedCount;
}

/** A US Letter PDF whose pages carry `texts`, drawn as text (PDFKit reads it back). */
+ (NSURL *)fixtureWithPages:(NSArray<NSString *> *)texts name:(NSString *)name
{
  UIGraphicsPDFRenderer *renderer = [[UIGraphicsPDFRenderer alloc] initWithBounds:CGRectMake(0, 0, 612, 792)];
  NSData *data = [renderer PDFDataWithActions:^(UIGraphicsPDFRendererContext *context) {
    for (NSString *text in texts) {
      [context beginPage];
      [text drawInRect:CGRectMake(48, 48, 516, 696) withAttributes:@{NSFontAttributeName : [UIFont systemFontOfSize:12]}];
    }
  }];
  NSURL *url = [NSURL fileURLWithPath:[NSTemporaryDirectory() stringByAppendingPathComponent:name]];
  [data writeToURL:url atomically:YES];
  return url;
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
  _view = [[AstryxPdfView alloc] initWithFrame:_window.bounds];
  [_window.rootViewController.view addSubview:_view];
  _answers = [NSMutableArray array];
  __weak AstryxPdfFindHostedTests *weakSelf = self;
  [AstryxPdfDocumentView setFindObserverForTesting:^(AstryxPdfDocumentView *view, NSDictionary *answer) {
    AstryxPdfFindHostedTests *strongSelf = weakSelf;
    if (strongSelf == nil || view != strongSelf->_view.documentView) return;
    [strongSelf->_answers addObject:answer];
    if (strongSelf->_waiting != nil && strongSelf->_answers.count >= strongSelf->_awaitedCount) [strongSelf->_waiting fulfill];
  }];
  // Page 0 has no match; page 1 two ("Astryx" twice); page 2 one ("astryx", lower case).
  _fixture = [AstryxPdfFindHostedTests fixtureWithPages:@[ @"Cover page", @"Astryx find test. Astryx again.", @"the last astryx" ] name:@"astryx-pdf-find-fixture.pdf"];
  [_view.documentView showSourceForTesting:_fixture.absoluteString];
  [_view layoutIfNeeded];
  XCTAssertEqual(_view.documentView.pdfViewForTesting.document.pageCount, 3u);
}

- (void)tearDown
{
  [AstryxPdfDocumentView setFindObserverForTesting:nil];
  [_view removeFromSuperview];
  _window.hidden = YES;
  _window = nil;
  [NSFileManager.defaultManager removeItemAtURL:_fixture error:nil];
  [super tearDown];
}

/** Runs `send`, then waits until `count` answers have arrived in all; returns the last. */
- (NSDictionary *)answerAfter:(void (^)(void))send count:(NSUInteger)count
{
  _awaitedCount = count;
  _waiting = [self expectationWithDescription:@"find answer"];
  if (_answers.count >= count) [_waiting fulfill];
  send();
  [self waitForExpectations:@[ _waiting ] timeout:20];
  _waiting = nil;
  return _answers.lastObject;
}

- (NSDictionary *)answerAfter:(void (^)(void))send
{
  return [self answerAfter:send count:_answers.count + 1];
}

- (NSInteger)selectedPage
{
  PDFView *pdf = _view.documentView.pdfViewForTesting;
  PDFPage *page = pdf.currentSelection.pages.firstObject;
  return page != nil ? (NSInteger)[pdf.document indexForPage:page] : -1;
}

- (void)testFindCountsEveryMatchAndSelectsTheFirstOnOrAfterThePageShown
{
  NSDictionary *answer = [self answerAfter:^{
    [self->_view.documentView find:7 query:@"astryx" caseSensitive:NO];
  }];
  XCTAssertEqualObjects(answer[@"requestId"], @7);
  XCTAssertEqualObjects(answer[@"status"], @"ok");
  XCTAssertEqualObjects(answer[@"query"], @"astryx");
  XCTAssertEqualObjects(answer[@"count"], @3);
  XCTAssertEqualObjects(answer[@"index"], @0);
  XCTAssertEqualObjects(answer[@"pageIndex"], @1);
  PDFView *pdf = _view.documentView.pdfViewForTesting;
  XCTAssertEqual(pdf.highlightedSelections.count, 3u, @"every match highlighted");
  XCTAssertEqual([self selectedPage], 1, @"the current match is selected on its page");
  XCTAssertEqualObjects([pdf.currentSelection.string lowercaseString], @"astryx");
  XCTAssertEqual((NSInteger)[pdf.document indexForPage:pdf.currentPage], 1, @"and scrolled to");
}

- (void)testNextAndPreviousMoveThroughTheMatchesAndWrap
{
  [self answerAfter:^{
    [self->_view.documentView find:1 query:@"astryx" caseSensitive:NO];
  }];
  NSDictionary *next = [self answerAfter:^{
    [self->_view.documentView findStep:2 forward:YES];
  }];
  XCTAssertEqualObjects(next[@"index"], @1);
  XCTAssertEqualObjects(next[@"pageIndex"], @1);
  next = [self answerAfter:^{
    [self->_view.documentView findStep:3 forward:YES];
  }];
  XCTAssertEqualObjects(next[@"index"], @2);
  XCTAssertEqualObjects(next[@"pageIndex"], @2);
  XCTAssertEqual([self selectedPage], 2, @"next highlights the match on the right page");
  next = [self answerAfter:^{
    [self->_view.documentView findStep:4 forward:YES];
  }];
  XCTAssertEqualObjects(next[@"index"], @0, @"after the last, the first");
  NSDictionary *previous = [self answerAfter:^{
    [self->_view.documentView findStep:5 forward:NO];
  }];
  XCTAssertEqualObjects(previous[@"index"], @2, @"before the first, the last");
  XCTAssertEqual([self selectedPage], 2);
}

- (void)testCaseSensitiveFindsOnlyTheExactCase
{
  NSDictionary *answer = [self answerAfter:^{
    [self->_view.documentView find:1 query:@"Astryx" caseSensitive:YES];
  }];
  XCTAssertEqualObjects(answer[@"count"], @2);
  answer = [self answerAfter:^{
    [self->_view.documentView find:2 query:@"nowhere" caseSensitive:NO];
  }];
  XCTAssertEqualObjects(answer[@"status"], @"ok");
  XCTAssertEqualObjects(answer[@"count"], @0);
  XCTAssertEqualObjects(answer[@"index"], @-1);
  XCTAssertEqualObjects(answer[@"pageIndex"], @-1);
  XCTAssertEqual(_view.documentView.pdfViewForTesting.highlightedSelections.count, 0u);
}

- (void)testEveryMatchIsCountedWithNoLimit
{
  NSMutableString *many = [NSMutableString string];
  for (int i = 0; i < 1500; i++) [many appendString:@"zq "];
  NSURL *dense = [AstryxPdfFindHostedTests fixtureWithPages:@[ many, many ] name:@"astryx-pdf-find-dense.pdf"];
  [_view.documentView showSourceForTesting:dense.absoluteString];
  [_view layoutIfNeeded];
  NSDictionary *answer = [self answerAfter:^{
    [self->_view.documentView find:1 query:@"zq" caseSensitive:NO];
  }];
  // What fits on a page is the drawing's business; both pages carry the same text, so the count is twice one page's.
  NSInteger count = [answer[@"count"] integerValue];
  XCTAssertGreaterThan(count, 200);
  XCTAssertEqual(count % 2, 0);
  XCTAssertEqual(_view.documentView.pdfViewForTesting.highlightedSelections.count, (NSUInteger)count);
  [NSFileManager.defaultManager removeItemAtURL:dense error:nil];
}

- (void)testANewerFindSupersedesOneStillSearchingAndAStepWaitsForIt
{
  NSUInteger before = _answers.count;
  [self answerAfter:^{
    [self->_view.documentView find:1 query:@"astryx" caseSensitive:NO];
    [self->_view.documentView find:2 query:@"Astryx" caseSensitive:YES];
    [self->_view.documentView findStep:3 forward:YES];
  } count:before + 3];
  NSArray<NSDictionary *> *answers = [_answers subarrayWithRange:NSMakeRange(before, 3)];
  XCTAssertEqualObjects(answers[0][@"requestId"], @1);
  XCTAssertEqualObjects(answers[0][@"reason"], @"superseded");
  XCTAssertEqualObjects(answers[1][@"requestId"], @2);
  XCTAssertEqualObjects(answers[1][@"count"], @2);
  XCTAssertEqualObjects(answers[2][@"requestId"], @3, @"the step asked during the search is answered after it");
  XCTAssertEqualObjects(answers[2][@"index"], @1);
}

/** A search on a long document superseded mid-way stops (cancelFindString) and leaves no answer of its own after `superseded`. */
- (void)testASupersededSearchOnALongDocumentStops
{
  NSMutableString *many = [NSMutableString string];
  for (int i = 0; i < 1500; i++) [many appendString:@"zq "];
  NSMutableArray<NSString *> *pages = [NSMutableArray array];
  for (int i = 0; i < 150; i++) [pages addObject:many];
  NSURL *dense = [AstryxPdfFindHostedTests fixtureWithPages:pages name:@"astryx-pdf-find-long.pdf"];
  [_view.documentView showSourceForTesting:dense.absoluteString];
  [_view layoutIfNeeded];
  NSUInteger cancelledBefore = [AstryxPdfDocumentView findSearchesCancelledForTesting];
  NSUInteger before = _answers.count;
  [self->_view.documentView find:1 query:@"zq" caseSensitive:NO];
  // Replace it as soon as PDFKit's search is under way (it finds every "zq" on 150 dense pages: longer than this takes).
  NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:10];
  while (!_view.documentView.findSearchRunningForTesting && _answers.count == before && deadline.timeIntervalSinceNow > 0) {
    [NSRunLoop.mainRunLoop runMode:NSDefaultRunLoopMode beforeDate:[NSDate dateWithTimeIntervalSinceNow:0.001]];
  }
  XCTAssertTrue(_view.documentView.findSearchRunningForTesting, @"the first search is under way before it is replaced (answers %@)", _answers);
  [self answerAfter:^{
    [self->_view.documentView find:2 query:@"nothing-here" caseSensitive:NO];
  } count:before + 2];
  NSArray<NSDictionary *> *answers = [_answers subarrayWithRange:NSMakeRange(before, 2)];
  XCTAssertEqualObjects(answers[0][@"requestId"], @1);
  XCTAssertEqualObjects(answers[0][@"reason"], @"superseded");
  XCTAssertEqualObjects(answers[1][@"requestId"], @2);
  XCTAssertEqualObjects(answers[1][@"count"], @0);
  XCTAssertEqual([AstryxPdfDocumentView findSearchesCancelledForTesting], cancelledBefore + 1, @"PDFKit's search was stopped mid-way (cancelFindString)");
  // Nothing more arrives from the stopped search.
  [NSRunLoop.mainRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:1.0]];
  XCTAssertEqual(_answers.count, before + 2, @"%@", _answers);
  [NSFileManager.defaultManager removeItemAtURL:dense error:nil];
}

- (void)testClearFindDropsTheHighlightsAndReportsTheEmptyState
{
  [self answerAfter:^{
    [self->_view.documentView find:1 query:@"astryx" caseSensitive:NO];
  }];
  NSDictionary *cleared = [self answerAfter:^{
    [self->_view.documentView clearFind:0];
  }];
  XCTAssertEqualObjects(cleared[@"requestId"], @0);
  XCTAssertEqualObjects(cleared[@"query"], @"");
  XCTAssertEqualObjects(cleared[@"count"], @0);
  XCTAssertEqual(_view.documentView.pdfViewForTesting.highlightedSelections.count, 0u);
  XCTAssertNil(_view.documentView.pdfViewForTesting.currentSelection);
  NSDictionary *step = [self answerAfter:^{
    [self->_view.documentView findStep:2 forward:YES];
  }];
  XCTAssertEqualObjects(step[@"count"], @0);
}

- (void)testAnEmptyQueryIsInvalidAndNoDocumentIsNotLoaded
{
  NSDictionary *empty = [self answerAfter:^{
    [self->_view.documentView find:1 query:@"" caseSensitive:NO];
  }];
  XCTAssertEqualObjects(empty[@"reason"], @"invalid-option");
  AstryxPdfView *bare = [[AstryxPdfView alloc] initWithFrame:CGRectMake(0, 0, 200, 200)];
  __block NSDictionary *answer = nil;
  [AstryxPdfDocumentView setFindObserverForTesting:^(AstryxPdfDocumentView *view, NSDictionary *a) {
    answer = a;
  }];
  [bare.documentView find:1 query:@"astryx" caseSensitive:NO];
  XCTAssertEqualObjects(answer[@"reason"], @"not-loaded");
}

- (void)testTheSystemFindBarOpensOnIOS16
{
  if (@available(iOS 16.0, *)) {
    PDFView *pdf = _view.documentView.pdfViewForTesting;
    // On by default, as the Swift viewer has it. PDFView's `findInteractionEnabled` getter reads NO on iOS 26.2 even
    // right after it is set, so the behaviour is the check: the interaction exists and its bar opens.
    XCTAssertNotNil(pdf.findInteraction);
    NSDictionary *answer = [self answerAfter:^{
      [self->_view.documentView presentFindNavigator:1];
    }];
    XCTAssertEqualObjects(answer[@"status"], @"ok");
    NSPredicate *visible = [NSPredicate predicateWithBlock:^BOOL(id object, NSDictionary *bindings) {
      return pdf.findInteraction.isFindNavigatorVisible;
    }];
    [self waitForExpectations:@[ [self expectationForPredicate:visible evaluatedWithObject:pdf handler:nil] ] timeout:10];
    // A frame of the open find bar over the fixture (simulator evidence; exported from the xcresult).
    [self answerAfter:^{
      [self->_view.documentView find:2 query:@"astryx" caseSensitive:NO];
    }];
    XCTAttachment *frame = [XCTAttachment attachmentWithScreenshot:XCUIScreen.mainScreen.screenshot];
    frame.name = @"pdf-find-bar";
    frame.lifetime = XCTAttachmentLifetimeKeepAlways;
    [self addAttachment:frame];
    [pdf.findInteraction dismissFindNavigator];
  }
}

@end
