// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxPdfDocumentView: a local PDF in PDFKit's PDFView (spec src/specs/AstryxPdfViewNativeComponent.ts), free of any
// engine: it adopts AstryxPdfViewHost, and React Native's component view (AstryxPdfView.mm) wraps it.
//
// - `source`: a `file://` URL, opened with PDFDocument. Missing file → onPdfError `missing-file`; not a PDF →
//   `unreadable`; an encrypted document that needs a password → `locked` (no password entry is built).
// - `fit`: `width` sizes a page to the view's width, `page` fits a whole page in the view (the first page's crop box).
//   That scale is the minimum; `maxZoom` times it is the maximum. The fitted scale is applied on load and again on a
//   size change while the reader has not zoomed. Pinch, double tap and scrolling are PDFView's own.
// - `displayMode`: `continuous` is one vertical scroll (kPDFDisplaySinglePageContinuous); `single` is one page at a
//   time in UIKit's page view controller (swiped horizontally, PDFView's `usePageViewController`).
// - `pageGap`: the page break margins (dp) between pages; `colorScheme`: the view's background behind the pages and
//   its user-interface style.
// - Events: onPdfLoad {pageCount}, onPdfPageChange {page, pageCount} (PDFViewPageChangedNotification), onPdfScaleChange
//   {scale} as a multiple of the fitted scale (PDFViewScaleChangedNotification), onPdfError {reason, message}.
// - Commands: goToPage(page, animated), resetZoom(animated).
// - Back swipe: a zoomed page at its leading edge hands a swipe toward the trailing side to iOS 26+'s full-width back
//   swipe (AstryxScrollEdgeRelease on PDFView's scroll view); elsewhere the page pans.
// - Find (revision 2; the Swift viewer's Find in PDF): iOS 16+'s system find bar over the document
//   (`isFindInteractionEnabled`, default on: UIFindInteraction, ⌘F/⌘G; `presentFindNavigator` opens it) and the
//   programmatic find: `find(requestId, query, caseSensitive)` runs PDFKit's asynchronous find (beginFindString) on its
//   own copy of the document, off the main thread (a large PDF can take seconds), every match kept (no limit), highlighted (PDFView's
//   highlightedSelections), the first on or after the page shown selected and scrolled to; `findStep(requestId,
//   forward)` moves through them, wrapping; `clearFind` drops them. Each command is answered once by onPdfFindResult
//   {requestId, status, reason, message, query, count, index, pageIndex}; a newer find answers an older one still
//   searching `superseded` and stops its search where it is (cancelFindString); a step asked during a search is answered when it ends; `clearFind` and a new document send
//   requestId 0 (the state changed).
// Not built: text selection, links, annotations and markup, password entry, remote URLs (download first, e.g. with
// AstryxFiles' cache).
#import <AstryxPlatform/AstryxCapabilityGate.h>
#import <AstryxPlatform/AstryxPlatformRegistry.h>
#import <AstryxPlatform/AstryxProjectNetworking.h>
#import "AstryxPdfDocumentView.h"
#import <AstryxPlatform/AstryxScrollEdgeRelease.h>

#import <PDFKit/PDFKit.h>

/** The Preview project namespace this view belongs to (the Preview package's resolver in core's registry), or nil. */
static NSString *_Nullable AstryxProjectNamespaceOfView(UIView *view)
{
  AstryxNamespaceForView resolve = AstryxPlatformRegistry.shared.namespaceForView;
  return resolve != nil ? resolve(view) : nil;
}


#if ASTRYX_TEST_SEAMS
typedef void (^AstryxPdfViewFindObserver)(AstryxPdfDocumentView *, NSDictionary *);
static AstryxPdfViewFindObserver gAstryxPdfViewFindObserver = nil;
#endif

/**
 * One match of the programmatic find: where it starts (its page and character range there) and, for a match that runs
 * over a page break, the rest of it (`more`: page index, range pairs) — one match, highlighted whole.
 */
@interface AstryxPdfFindMatch : NSObject
@property (nonatomic) NSInteger pageIndex;
@property (nonatomic) NSRange range;
@property (nonatomic, copy) NSArray<NSArray<NSValue *> *> *more;
@end

@implementation AstryxPdfFindMatch
@end

#if ASTRYX_TEST_SEAMS
static NSUInteger gAstryxPdfFindSearchesCancelled = 0;
#endif

/**
 * One programmatic find on its own copy of the file: opened off the main thread (a large document takes a while), then
 * PDFKit's asynchronous find (beginFindString; PDFKit searches on a thread of its own and calls the delegate as it
 * goes), started on the main thread, which also gets the matches. `cancel` (a newer find, clearFind, a new document) stops
 * PDFKit's search where it is (cancelFindString), so a superseded search on a large document stops spending CPU; a
 * cancelled search never calls `completion`.
 */
@interface AstryxPdfFindSearch : NSObject <PDFDocumentDelegate>
- (instancetype)initWithURL:(NSURL *)url query:(NSString *)query options:(NSStringCompareOptions)options completion:(void (^)(NSArray<AstryxPdfFindMatch *> *matches, NSUInteger pageCount))completion;
- (void)start;
/** Main thread. Idempotent. */
- (void)cancel;
/** PDFKit's search is under way (begun, neither finished nor cancelled). Main thread. */
@property (nonatomic, readonly) BOOL running;
@end

@implementation AstryxPdfFindSearch {
  NSURL *_url;
  NSString *_query;
  NSStringCompareOptions _options;
  void (^_completion)(NSArray<AstryxPdfFindMatch *> *, NSUInteger);
  PDFDocument *_copy;
  NSMutableArray<AstryxPdfFindMatch *> *_matches;
  BOOL _cancelled;
  BOOL _finished;
}

- (instancetype)initWithURL:(NSURL *)url query:(NSString *)query options:(NSStringCompareOptions)options completion:(void (^)(NSArray<AstryxPdfFindMatch *> *, NSUInteger))completion
{
  if (self = [super init]) {
    _url = url;
    _query = [query copy];
    _options = options;
    _completion = [completion copy];
    _matches = [NSMutableArray array];
  }
  return self;
}

- (void)start
{
  dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^{
    PDFDocument *copy = [[PDFDocument alloc] initWithURL:self->_url];
    dispatch_async(dispatch_get_main_queue(), ^{
      if (self->_cancelled) return;
      if (copy == nil) {
        [self finishWithPageCount:0];
        return;
      }
      self->_copy = copy;
      copy.delegate = self;
      [copy beginFindString:self->_query withOptions:self->_options];
      self->_running = YES;
    });
  });
}

- (void)cancel
{
  PDFDocument *copy = nil;
  @synchronized(self) {
    if (_cancelled || _finished) return;
    _cancelled = YES;
    copy = _copy;
  }
#if ASTRYX_TEST_SEAMS
  if (_running) gAstryxPdfFindSearchesCancelled++;
#endif
  _running = NO;
  copy.delegate = nil;
  [copy cancelFindString];
  _copy = nil;
  _completion = nil;
}

/** One selection = one match, even when it runs over a page break: its first range is where it is, the rest are highlighted with it. */
- (void)didMatchString:(PDFSelection *)instance
{
  PDFDocument *copy = _copy;
  if (copy == nil) return;
  AstryxPdfFindMatch *match = nil;
  NSMutableArray<NSArray<NSValue *> *> *more = [NSMutableArray array];
  for (PDFPage *page in instance.pages) {
    NSInteger pageIndex = (NSInteger)[copy indexForPage:page];
    NSUInteger ranges = [instance numberOfTextRangesOnPage:page];
    for (NSUInteger i = 0; i < ranges; i++) {
      NSRange range = [instance rangeAtIndex:i onPage:page];
      if (match == nil) {
        match = [AstryxPdfFindMatch new];
        match.pageIndex = pageIndex;
        match.range = range;
      } else {
        [more addObject:@[ @(pageIndex), [NSValue valueWithRange:range] ]];
      }
    }
  }
  if (match == nil) return;
  match.more = more;
  @synchronized(self) {
    if (!_cancelled) [_matches addObject:match];
  }
}

- (void)documentDidEndDocumentFind:(NSNotification *)notification
{
  NSUInteger pageCount = _copy.pageCount;
  dispatch_async(dispatch_get_main_queue(), ^{
    [self finishWithPageCount:pageCount];
  });
}

- (void)finishWithPageCount:(NSUInteger)pageCount
{
  NSArray<AstryxPdfFindMatch *> *matches = nil;
  void (^completion)(NSArray<AstryxPdfFindMatch *> *, NSUInteger) = nil;
  @synchronized(self) {
    if (_cancelled || _finished) return;
    _finished = YES;
    matches = [_matches copy];
    completion = _completion;
  }
  _running = NO;
  _copy.delegate = nil;
  _copy = nil;
  _completion = nil;
  if (completion != nil) completion(matches, pageCount);
}

@end

/** PDFView's own scroll view (its first UIScrollView descendant, breadth first). */
static UIScrollView *AstryxFirstScrollView(UIView *root)
{
  NSMutableArray<UIView *> *queue = [NSMutableArray arrayWithObject:root];
  while (queue.count > 0) {
    UIView *view = queue.firstObject;
    [queue removeObjectAtIndex:0];
    if (view != root && [view isKindOfClass:UIScrollView.class]) return (UIScrollView *)view;
    [queue addObjectsFromArray:view.subviews];
  }
  return nil;
}

@implementation AstryxPdfDocumentView {
  PDFView *_pdfView;
  // A swipe toward the trailing side with a zoomed page at its leading edge goes to iOS 26's full-width back swipe.
  AstryxScrollEdgeRelease *_edgeRelease;
  NSString *_source;
  NSInteger _initialPage;
  // Applied state: `fit` page (else width), `displayMode` single (else continuous).
  BOOL _fitPage;
  BOOL _single;
  CGFloat _maxZoom;
  CGFloat _pageGap;
  CGFloat _fitted;
  CGSize _laidOutSize;
  BOOL _zoomed;
  BOOL _settingScale;
  NSInteger _lastPage;
  BOOL _needsLoad;
  BOOL _needsInitialPage;
  BOOL _appearanceSet;
  BOOL _dark;
  // Find: the matches of `_findQuery` in reading order, the current one, the search in flight (its generation and
  // requestId) and the steps asked while it runs.
  NSString *_findQuery;
  NSArray<AstryxPdfFindMatch *> *_findMatches;
  NSInteger _findIndex;
  NSUInteger _findGeneration;
  AstryxPdfFindSearch *_findSearch;
  NSInteger _searchingRequestId;
  BOOL _searching;
  NSMutableArray<NSArray *> *_queuedSteps;
  BOOL _findInteractionEnabled;
  // The props as set (the contract's types); didUpdateProps compares them with the applied state above.
  NSString *_pSource;
  int32_t _pInitialPage;
  AstryxPdfViewSeamFit _pFit;
  AstryxPdfViewSeamDisplayMode _pDisplayMode;
  double _pMaxZoom;
  double _pPageGap;
  AstryxPdfViewSeamColorScheme _pColorScheme;
  BOOL _pIsFindInteractionEnabled;
}

@synthesize source = _pSource;
@synthesize initialPage = _pInitialPage;
@synthesize fit = _pFit;
@synthesize displayMode = _pDisplayMode;
@synthesize maxZoom = _pMaxZoom;
@synthesize pageGap = _pPageGap;
@synthesize colorScheme = _pColorScheme;
@synthesize isFindInteractionEnabled = _pIsFindInteractionEnabled;
@synthesize eventSink = _eventSink;

- (instancetype)initWithFrame:(CGRect)frame
{
  if ((self = [super initWithFrame:frame])) {
    _maxZoom = 4;
    _pageGap = 8;
    _lastPage = -1;
    _findIndex = -1;
    _queuedSteps = [NSMutableArray array];
    // The contract's defaults.
    _pFit = AstryxPdfViewSeamFitWidth;
    _pDisplayMode = AstryxPdfViewSeamDisplayModeContinuous;
    _pMaxZoom = 4;
    _pPageGap = 8;
    _pColorScheme = AstryxPdfViewSeamColorSchemeLight;
    _pIsFindInteractionEnabled = YES;
    _pdfView = [[PDFView alloc] initWithFrame:self.bounds];
    _pdfView.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    _pdfView.autoScales = NO;
    _pdfView.displayDirection = kPDFDisplayDirectionVertical;
    _pdfView.displayMode = kPDFDisplaySinglePageContinuous;
    _pdfView.displaysPageBreaks = YES;
    [self applyGap];
    [self applyFindInteraction:YES];
    [self addSubview:_pdfView];
    __weak AstryxPdfDocumentView *weakSelf = self;
    _edgeRelease = [[AstryxScrollEdgeRelease alloc] initWithHost:self
                                                       scrollView:^UIScrollView * {
                                                         AstryxPdfDocumentView *strongSelf = weakSelf;
                                                         return strongSelf ? AstryxFirstScrollView(strongSelf->_pdfView) : nil;
                                                       }];
    [NSNotificationCenter.defaultCenter addObserver:self selector:@selector(pageChanged:) name:PDFViewPageChangedNotification object:_pdfView];
    [NSNotificationCenter.defaultCenter addObserver:self selector:@selector(scaleChanged:) name:PDFViewScaleChangedNotification object:_pdfView];
  }
  return self;
}

- (void)dealloc
{
  [NSNotificationCenter.defaultCenter removeObserver:self];
  [_findSearch cancel];
}

- (void)prepareForReuse
{
  _pdfView.document = nil;
  _source = nil;
  _needsLoad = NO;
  _needsInitialPage = NO;
  _zoomed = NO;
  _lastPage = -1;
  _laidOutSize = CGSizeZero;
  _appearanceSet = NO;
  _documentLabel = nil;
  [self resetFindAnswering:NO];
}

- (void)setDocumentLabel:(NSString *)documentLabel
{
  if (documentLabel == _documentLabel || [documentLabel isEqualToString:_documentLabel]) return;
  _documentLabel = [documentLabel copy];
  [self updateAccessibility];
}

/**
 * Applies the props as one step, after every changed prop is set: `fit`, `displayMode`, `maxZoom` and `pageGap` relay
 * the document out together (and refit it unless a new source loads); the look; the find bar; a new `source` loads at
 * the end of the update (finalizeUpdates), once the event sink and the layout of this update are in place.
 */
- (void)didUpdateProps
{
  _initialPage = MAX(0, _pInitialPage);
  BOOL fitPage = _pFit == AstryxPdfViewSeamFitPage;
  BOOL single = _pDisplayMode == AstryxPdfViewSeamDisplayModeSingle;
  BOOL layoutChanged = fitPage != _fitPage || single != _single || _pMaxZoom != _maxZoom || _pPageGap != _pageGap;
  _fitPage = fitPage;
  _maxZoom = _pMaxZoom > 1 ? _pMaxZoom : 1;
  _pageGap = MAX(0, _pPageGap);
  if (single != _single) {
    _single = single;
    _pdfView.displayMode = single ? kPDFDisplaySinglePage : kPDFDisplaySinglePageContinuous;
    _pdfView.displayDirection = single ? kPDFDisplayDirectionHorizontal : kPDFDisplayDirectionVertical;
    [_pdfView usePageViewController:single withViewOptions:nil];
  }
  // Only on a change: setting PDFView's page break margins relays the document out, which a re-render (every page
  // change re-renders a parent that shows the page) must not do.
  if (layoutChanged) [self applyGap];
  BOOL dark = _pColorScheme == AstryxPdfViewSeamColorSchemeDark;
  if (!_appearanceSet || dark != _dark) {
    _appearanceSet = YES;
    _dark = dark;
    self.overrideUserInterfaceStyle = dark ? UIUserInterfaceStyleDark : UIUserInterfaceStyleLight;
    _pdfView.backgroundColor = dark ? UIColor.blackColor : UIColor.systemGray6Color;
  }
  if (_pIsFindInteractionEnabled != _findInteractionEnabled) [self applyFindInteraction:_pIsFindInteractionEnabled];
  NSString *source = _pSource.length > 0 ? _pSource : nil;
  if (!(source == _source || [source isEqualToString:_source])) {
    // Loaded at the end of this update, or by -loadPendingDocument while the engine holds the load (holdsDocumentLoad).
    _source = source;
    _needsLoad = YES;
  } else if (layoutChanged) {
    _zoomed = NO;
    [self applyFittedScale];
  }
  // Unless the engine holds it (its event sink and layout come after the props), the document loads now.
  if (!_holdsDocumentLoad) [self loadPendingDocument];
}

- (void)loadPendingDocument
{
  if (!_needsLoad) return;
  _needsLoad = NO;
  [self layoutIfNeeded];
  [self loadDocument];
}

- (void)applyGap
{
  CGFloat half = _pageGap / 2;
  _pdfView.pageBreakMargins = UIEdgeInsetsMake(half, 0, half, 0);
}

/** iOS 16+: the system find bar over the document (UIFindInteraction; ⌘F with a keyboard). Below 16 there is none. */
- (void)applyFindInteraction:(BOOL)enabled
{
  _findInteractionEnabled = enabled;
  if (@available(iOS 16.0, *)) {
    _pdfView.findInteractionEnabled = enabled;
  }
}

- (void)loadDocument
{
  [self resetFindAnswering:YES];
  _pdfView.document = nil;
  _zoomed = NO;
  _lastPage = -1;
  if (_source == nil) return;
  // W2b: `pdf` is in the Preview baseline; under the app's `block` override a project's document never opens.
  NSString *projectNamespace = AstryxProjectNamespaceOfView(_namespaceView ?: self);
  if (projectNamespace != nil && AstryxCapabilityBlocked(@"pdf", projectNamespace)) {
    [self emitError:@"not-allowed" message:@"PDF views are not allowed for this Preview project."];
    return;
  }
  NSURL *url = [NSURL URLWithString:_source];
  if (url == nil || !url.isFileURL) {
    [self emitError:@"missing-file" message:@"source must be a file:// URL"];
    return;
  }
  // A Preview project opens only its own files (its cache, tmp and the package: AstryxNamespaceMayReadFile), as
  // AstryxAudio, AstryxBarcode and the Android view do.
  if (projectNamespace != nil && ![projectNamespace isEqualToString:@"app"] && !AstryxNamespaceMayReadFile(projectNamespace, url)) {
    [self emitError:@"not-allowed" message:@"This project may not read that file"];
    return;
  }
  if (![NSFileManager.defaultManager fileExistsAtPath:url.path]) {
    [self emitError:@"missing-file" message:[NSString stringWithFormat:@"No file at %@", url.lastPathComponent]];
    return;
  }
  PDFDocument *document = [[PDFDocument alloc] initWithURL:url];
  if (document == nil) {
    [self emitError:@"unreadable" message:@"Not a PDF document"];
    return;
  }
  if (document.isLocked) {
    [self emitError:@"locked" message:@"The document needs a password"];
    return;
  }
  _pdfView.document = document;
  // PDFView may rebuild its interactions for a new document: the find bar follows the prop again.
  [self applyFindInteraction:_findInteractionEnabled];
  [self holdScrollInsets];
  // The first page to show is applied once the fitted scale is (applyFittedScale), not at PDFView's default scale.
  _needsInitialPage = YES;
  [self applyFittedScale];
  NSInteger count = (NSInteger)document.pageCount;
  [self updateAccessibility];
  [_eventSink onPdfLoad:(int32_t)count];
  [self reportPage];
}

/** The scale at which the first page fills the view's width (`width`) or fits in it (`page`); 0 before a layout. */
- (CGFloat)fittedScale
{
  PDFPage *page = [_pdfView.document pageAtIndex:0];
  CGSize view = _pdfView.bounds.size;
  if (page == nil || view.width <= 0 || view.height <= 0) return 0;
  CGRect box = [page boundsForBox:kPDFDisplayBoxCropBox];
  // A page rotated a quarter turn shows its height across.
  BOOL quarter = page.rotation % 180 != 0;
  CGFloat width = quarter ? box.size.height : box.size.width;
  CGFloat height = quarter ? box.size.width : box.size.height;
  if (width <= 0 || height <= 0) return 0;
  UIEdgeInsets margins = _pdfView.pageBreakMargins;
  CGFloat across = view.width / (width + margins.left + margins.right);
  if (!_fitPage && !_single) return across;
  CGFloat down = view.height / (height + margins.top + margins.bottom);
  return !_fitPage ? across : MIN(across, down);
}

- (void)applyFittedScale
{
  CGFloat fitted = [self fittedScale];
  if (fitted <= 0) return;
  _fitted = fitted;
  _settingScale = YES;
  _pdfView.minScaleFactor = fitted;
  _pdfView.maxScaleFactor = fitted * _maxZoom;
  if (!_zoomed) _pdfView.scaleFactor = fitted;
  _settingScale = NO;
  if (_needsInitialPage && _pdfView.document.pageCount > 0) {
    _needsInitialPage = NO;
    // On the next turn of the run loop, after PDFView has laid the document out at the new scale.
    PDFDocument *document = _pdfView.document;
    __weak AstryxPdfDocumentView *weakSelf = self;
    dispatch_async(dispatch_get_main_queue(), ^{
      AstryxPdfDocumentView *strongSelf = weakSelf;
      if (strongSelf == nil || strongSelf->_pdfView.document != document) return;
      [strongSelf->_pdfView layoutDocumentView];
      [strongSelf showPage:MIN(strongSelf->_initialPage, (NSInteger)document.pageCount - 1)];
      strongSelf->_lastPage = -1;
      [strongSelf reportPage];
    });
  }
}

/** Puts the top of `index` at the top of the view (PDFView's goToPage keeps a page that is already visible where it is). */
- (void)showPage:(NSInteger)index
{
  PDFPage *page = [_pdfView.document pageAtIndex:(NSUInteger)index];
  if (page == nil) return;
  CGRect bounds = [page boundsForBox:_pdfView.displayBox];
  [_pdfView goToRect:CGRectMake(0, CGRectGetMaxY(bounds) - 1, 1, 1) onPage:page];
}

/**
 * PDFView's own scroll view would add the window's safe area and bars to its content insets (it does not know it sits
 * in a card mid-page), pushing the first page's top under them; the insets stay the view's own.
 */
- (void)holdScrollInsets
{
  NSMutableArray<UIView *> *queue = [NSMutableArray arrayWithObject:_pdfView];
  while (queue.count > 0) {
    UIView *view = queue.firstObject;
    [queue removeObjectAtIndex:0];
    if ([view isKindOfClass:UIScrollView.class]) {
      UIScrollView *scroll = (UIScrollView *)view;
      if (scroll.contentInsetAdjustmentBehavior != UIScrollViewContentInsetAdjustmentNever) {
        scroll.contentInsetAdjustmentBehavior = UIScrollViewContentInsetAdjustmentNever;
      }
      return;
    }
    [queue addObjectsFromArray:view.subviews];
  }
}

- (void)layoutSubviews
{
  [super layoutSubviews];
  [self holdScrollInsets];
  if (!CGSizeEqualToSize(_pdfView.bounds.size, _laidOutSize)) {
    _laidOutSize = _pdfView.bounds.size;
    [self applyFittedScale];
  }
}

/** Whether the event sink delivers now (AstryxPdfViewEventDelivery; a sink without the method does). No sink, no. */
- (BOOL)eventSinkDeliversNow
{
  id<AstryxPdfViewEvents> sink = _eventSink;
  if (sink == nil) return NO;
  if ([sink respondsToSelector:@selector(deliversEventsNow)]) return [(id<AstryxPdfViewEventDelivery>)sink deliversEventsNow];
  return YES;
}

- (void)reportPage
{
  PDFDocument *document = _pdfView.document;
  PDFPage *page = _pdfView.currentPage;
  if (document == nil || page == nil || ![self eventSinkDeliversNow]) return;
  NSInteger index = (NSInteger)[document indexForPage:page];
  if (index == _lastPage) return;
  _lastPage = index;
  [self updateAccessibility];
  [_eventSink onPdfPageChange:(int32_t)index pageCount:(int32_t)document.pageCount];
}

/**
 * VoiceOver: PDFView exposes each page's text, not what the view is. The PDF view becomes a named group whose label is
 * the `accessibilityLabel` prop (default "PDF") and the current page, read as focus enters it.
 */
- (void)updateAccessibility
{
  NSString *label = _documentLabel.length > 0 ? _documentLabel : @"PDF";
  PDFDocument *document = _pdfView.document;
  PDFPage *page = _pdfView.currentPage;
  if (document != nil && page != nil && document.pageCount > 0) {
    NSInteger index = (NSInteger)[document indexForPage:page];
    label = [NSString stringWithFormat:@"%@, page %ld of %ld", label, (long)index + 1, (long)document.pageCount];
  }
  _pdfView.accessibilityContainerType = UIAccessibilityContainerTypeSemanticGroup;
  _pdfView.accessibilityLabel = label;
}

- (void)pageChanged:(NSNotification *)notification
{
  [self reportPage];
}

- (void)scaleChanged:(NSNotification *)notification
{
  if (_settingScale || _fitted <= 0) return;
  CGFloat relative = _pdfView.scaleFactor / _fitted;
  _zoomed = fabs(relative - 1) > 0.01;
  [_eventSink onPdfScaleChange:relative];
}

- (void)emitError:(NSString *)reason message:(NSString *)message
{
  [_eventSink onPdfError:reason message:message ?: @""];
}

#pragma mark - Commands

- (void)goToPage:(int32_t)page animated:(BOOL)animated
{
  PDFDocument *document = _pdfView.document;
  if (document == nil || document.pageCount == 0) return;
  PDFPage *target = [document pageAtIndex:(NSUInteger)MAX(0, MIN((NSInteger)page, (NSInteger)document.pageCount - 1))];
  if (target == nil) return;
  NSInteger index = (NSInteger)[document indexForPage:target];
  if (animated) {
    [self showPage:index];
  } else {
    [UIView performWithoutAnimation:^{
      [self showPage:index];
    }];
  }
}

- (void)resetZoom:(BOOL)animated
{
  _zoomed = NO;
  CGFloat fitted = [self fittedScale];
  if (fitted <= 0) return;
  void (^apply)(void) = ^{
    self->_pdfView.scaleFactor = fitted;
  };
  if (animated) {
    [UIView animateWithDuration:0.25 animations:apply];
  } else {
    apply();
  }
}


#pragma mark - Find (revision 2)

- (void)answerFind:(NSInteger)requestId status:(NSString *)status reason:(NSString *)reason message:(NSString *)message
{
  NSInteger count = (NSInteger)_findMatches.count;
  NSInteger index = count > 0 ? _findIndex : -1;
  NSInteger pageIndex = count > 0 && index >= 0 ? _findMatches[(NSUInteger)index].pageIndex : -1;
  NSString *query = _findQuery ?: @"";
#if ASTRYX_TEST_SEAMS
  if (gAstryxPdfViewFindObserver != nil) {
    gAstryxPdfViewFindObserver(self, @{@"requestId" : @(requestId), @"status" : status, @"reason" : reason, @"message" : message, @"query" : query, @"count" : @(count), @"index" : @(index), @"pageIndex" : @(pageIndex)});
  }
#endif
  [_eventSink onPdfFindResult:(int32_t)requestId status:status reason:reason message:message ?: @"" query:query count:(int32_t)count index:(int32_t)index pageIndex:(int32_t)pageIndex];
}

- (void)answerFindError:(NSInteger)requestId reason:(NSString *)reason message:(NSString *)message
{
  [self answerFind:requestId status:@"error" reason:reason message:message];
}

/**
 * Ends any find: a search in flight is dropped (its find answered `superseded`, its queued steps with the empty state),
 * highlights and selection go; with `report`, requestId 0 says the state changed (a new document, `clearFind`).
 */
- (void)resetFindAnswering:(BOOL)report
{
  BOOL hadFind = _findQuery != nil || _searching;
  _findGeneration++;
  [_findSearch cancel];
  _findSearch = nil;
  if (_searching) {
    _searching = NO;
    [self answerFindError:_searchingRequestId reason:@"superseded" message:@"A newer find replaced it"];
  }
  _findQuery = nil;
  _findMatches = nil;
  _findIndex = -1;
  NSArray<NSArray *> *steps = [_queuedSteps copy];
  [_queuedSteps removeAllObjects];
  for (NSArray *step in steps) [self answerFind:[step[0] integerValue] status:@"ok" reason:@"" message:@""];
  _pdfView.highlightedSelections = nil;
  [_pdfView clearSelection];
  if (report && hadFind) [self answerFind:0 status:@"ok" reason:@"" message:@""];
}

- (void)find:(int32_t)requestId query:(NSString *)query caseSensitive:(BOOL)caseSensitive
{
  if (query.length == 0) {
    [self answerFindError:requestId reason:@"invalid-option" message:@"The query is empty"];
    return;
  }
  PDFDocument *document = _pdfView.document;
  NSURL *url = document.documentURL;
  if (document == nil || url == nil) {
    [self answerFindError:requestId reason:@"not-loaded" message:@"No document is shown"];
    return;
  }
  // A newer find supersedes one still searching (its search stops where it is); steps asked meanwhile wait for this one.
  [_findSearch cancel];
  _findSearch = nil;
  if (_searching) {
    _searching = NO;
    [self answerFindError:_searchingRequestId reason:@"superseded" message:@"A newer find replaced it"];
  }
  NSUInteger generation = ++_findGeneration;
  _searching = YES;
  _searchingRequestId = requestId;
  NSStringCompareOptions options = caseSensitive ? 0 : NSCaseInsensitiveSearch;
  __weak AstryxPdfDocumentView *weakSelf = self;
  // PDFKit's find on its own copy of the file (AstryxPdfFindSearch): the shown document stays the main thread's, and a
  // large document's text is read off it. The matches come back as page + text range, made selections there.
  _findSearch = [[AstryxPdfFindSearch alloc] initWithURL:url
                                                   query:query
                                                 options:options
                                              completion:^(NSArray<AstryxPdfFindMatch *> *matches, NSUInteger copyPageCount) {
                                                AstryxPdfDocumentView *strongSelf = weakSelf;
                                                if (strongSelf == nil || strongSelf->_findGeneration != generation || strongSelf->_pdfView.document != document) return;
                                                strongSelf->_findSearch = nil;
                                                // The copy is opened by URL: a file replaced at that path since the view opened it is another
                                                // document, whose page indices would not line up with the pages shown.
                                                if (copyPageCount != document.pageCount) {
                                                  strongSelf->_searching = NO;
                                                  [strongSelf answerFindError:requestId reason:@"not-loaded" message:@"The file changed since the view opened it"];
                                                  NSArray<NSArray *> *steps = [strongSelf->_queuedSteps copy];
                                                  [strongSelf->_queuedSteps removeAllObjects];
                                                  for (NSArray *step in steps) [strongSelf findStep:(int32_t)[step[0] intValue] forward:[step[1] boolValue]];
                                                  return;
                                                }
                                                [strongSelf finishFind:requestId query:query matches:matches];
                                              }];
  [_findSearch start];
}

- (void)finishFind:(NSInteger)requestId query:(NSString *)query matches:(NSArray<AstryxPdfFindMatch *> *)matches
{
  _searching = NO;
  _findQuery = query;
  _findMatches = matches;
  // The first match on or after the page shown, as the reader expects from where they are.
  NSInteger shown = _pdfView.currentPage != nil ? (NSInteger)[_pdfView.document indexForPage:_pdfView.currentPage] : 0;
  _findIndex = matches.count > 0 ? 0 : -1;
  for (NSUInteger i = 0; i < matches.count; i++) {
    if (matches[i].pageIndex >= shown) {
      _findIndex = (NSInteger)i;
      break;
    }
  }
  // Every match highlighted, the current one selected.
  NSMutableArray<PDFSelection *> *highlights = [NSMutableArray arrayWithCapacity:matches.count];
  for (AstryxPdfFindMatch *match in matches) {
    PDFSelection *selection = [self selectionOfMatch:match];
    if (selection == nil) continue;
    selection.color = UIColor.systemYellowColor;
    [highlights addObject:selection];
  }
  _pdfView.highlightedSelections = highlights.count > 0 ? highlights : nil;
  [self showCurrentMatch];
  [self answerFind:requestId status:@"ok" reason:@"" message:@""];
  NSArray<NSArray *> *steps = [_queuedSteps copy];
  [_queuedSteps removeAllObjects];
  for (NSArray *step in steps) [self findStep:(int32_t)[step[0] intValue] forward:[step[1] boolValue]];
}

- (nullable PDFSelection *)selectionOfMatch:(AstryxPdfFindMatch *)match
{
  PDFDocument *document = _pdfView.document;
  PDFPage *page = [document pageAtIndex:(NSUInteger)match.pageIndex];
  PDFSelection *selection = page != nil ? [page selectionForRange:match.range] : nil;
  for (NSArray<NSValue *> *part in match.more) {
    PDFPage *next = [document pageAtIndex:(NSUInteger)[(NSNumber *)part[0] integerValue]];
    PDFSelection *rest = next != nil ? [next selectionForRange:part[1].rangeValue] : nil;
    if (rest != nil) [selection addSelection:rest];
  }
  return selection;
}

- (void)showCurrentMatch
{
  if (_findIndex < 0 || _findIndex >= (NSInteger)_findMatches.count) {
    [_pdfView clearSelection];
    return;
  }
  PDFSelection *selection = [self selectionOfMatch:_findMatches[(NSUInteger)_findIndex]];
  if (selection == nil) return;
  [_pdfView setCurrentSelection:selection animate:YES];
  [_pdfView goToSelection:selection];
}

- (void)findStep:(int32_t)requestId forward:(BOOL)forward
{
  if (_searching) {
    [_queuedSteps addObject:@[ @(requestId), @(forward) ]];
    return;
  }
  NSInteger count = (NSInteger)_findMatches.count;
  if (count > 0) {
    _findIndex = ((_findIndex + (forward ? 1 : -1)) % count + count) % count;
    [self showCurrentMatch];
  }
  [self answerFind:requestId status:@"ok" reason:@"" message:@""];
}

- (void)clearFind:(int32_t)requestId
{
  BOOL hadFind = _findQuery != nil || _searching;
  [self resetFindAnswering:NO];
  // requestId 0 is the state change itself; a numbered clear is answered by number.
  if (requestId != 0 || hadFind) [self answerFind:requestId status:@"ok" reason:@"" message:@""];
}

- (void)presentFindNavigator:(int32_t)requestId
{
  if (@available(iOS 16.0, *)) {
    if (_pdfView.document == nil) {
      [self answerFindError:requestId reason:@"not-loaded" message:@"No document is shown"];
      return;
    }
    if (!_findInteractionEnabled) {
      [self answerFindError:requestId reason:@"invalid-option" message:@"isFindInteractionEnabled is false"];
      return;
    }
    // PDFView's getter reads NO on iOS 26.2 even right after it was set (hosted test), so set it again
    // rather than trust it; the bar opens either way.
    _pdfView.findInteractionEnabled = YES;
    [_pdfView.findInteraction presentFindNavigatorShowingReplace:NO];
    [self answerFind:requestId status:@"ok" reason:@"" message:@""];
  } else {
    [self answerFindError:requestId reason:@"unsupported" message:@"The system find bar needs iOS 16"];
  }
}

#if ASTRYX_TEST_SEAMS
+ (void)setFindObserverForTesting:(void (^)(AstryxPdfDocumentView *, NSDictionary *))observer
{
  gAstryxPdfViewFindObserver = [observer copy];
}

+ (NSUInteger)findSearchesCancelledForTesting
{
  return gAstryxPdfFindSearchesCancelled;
}

- (BOOL)findSearchRunningForTesting
{
  return _findSearch.running;
}

- (void)showSourceForTesting:(NSString *)source
{
  _source = [source copy];
  [self layoutIfNeeded];
  [self loadDocument];
}

- (PDFView *)pdfViewForTesting
{
  return _pdfView;
}
#endif

@end
