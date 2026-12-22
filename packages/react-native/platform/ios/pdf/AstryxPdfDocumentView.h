// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxPdfDocumentView: the Astryx PDF view's PDFKit half, free of any engine (AstryxPdfDocumentView.mm describes the
// behaviour). It adopts the generated AstryxPdfViewHost: an engine sets the changed props, then calls didUpdateProps
// once per update, where the view applies them as one step (a new `source` loads at the end of the update); events go
// to `eventSink`; the page and find commands are the host's. React Native's component view (AstryxPdfView) is a thin
// wrapper around it.
#import <UIKit/UIKit.h>

#import <AstryxPlatform/AstryxPdfViewHost.h>

@class PDFView;

NS_ASSUME_NONNULL_BEGIN

/**
 * An event sink that delivers only while it can (one attached to its engine's receiver only part of the time) answers
 * whether it delivers now; the view reports a page as shown only then, so a page change it could not send is sent
 * later. A sink without this method delivers now.
 */
@protocol AstryxPdfViewEventDelivery <NSObject>
- (BOOL)deliversEventsNow;
@end

@interface AstryxPdfDocumentView : UIView <AstryxPdfViewHost>

/**
 * The view the platform registry knows this one by: the runtime lookup (AstryxPlatformRegistry's namespaceForView)
 * asks about it, so a namespaced runtime's document follows that project's rules. nil: this view itself. An engine that
 * registers its own view for this one (React Native's component view) sets it before the first prop.
 */
@property (nonatomic, weak, nullable) UIView *namespaceView;

/** What VoiceOver calls the document (nil: "PDF"), read with the page shown. */
@property (nonatomic, copy, nullable) NSString *documentLabel;

/**
 * While YES, a new `source` set in an update waits for -loadPendingDocument instead of loading at the end of
 * didUpdateProps: for an engine whose event sink and layout for the update land after its props (React Native's
 * component view holds it around its props update and loads when the update is finalized). NO by default.
 */
@property (nonatomic) BOOL holdsDocumentLoad;

/** Loads the `source` an update set while `holdsDocumentLoad` held it (after laying the view out); nothing pending, nothing. */
- (void)loadPendingDocument;

/** Back to a fresh view's state for its next use (recycling): the document, find and label go; the props stay as set. */
- (void)prepareForReuse;

@end

#if ASTRYX_TEST_SEAMS
@interface AstryxPdfDocumentView (Testing)
/**
 * Tests: observes every find answer a view sends (`requestId`, `status`, `reason`, `query`, `count`, `index`,
 * `pageIndex`), sink or not. A class method, so the observer lives with the one class the runtime uses.
 */
+ (void)setFindObserverForTesting:(void (^_Nullable)(AstryxPdfDocumentView *view, NSDictionary *answer))observer;
/** Tests: shows the document at `source` (a `file://` URL string) as the `source` prop would, without an engine update. */
- (void)showSourceForTesting:(NSString *)source;
/** Tests: how many programmatic finds PDFKit was stopped in the middle of (superseded, cleared or replaced), process-wide. */
+ (NSUInteger)findSearchesCancelledForTesting;
/** Tests: PDFKit's search for the current programmatic find is under way. */
- (BOOL)findSearchRunningForTesting;
/** Tests: the PDFKit view inside. */
- (PDFView *)pdfViewForTesting;
@end
#endif

NS_ASSUME_NONNULL_END
