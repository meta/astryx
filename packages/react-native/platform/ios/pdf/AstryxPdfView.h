// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. React Native's component view of the Astryx PDF view: a thin wrapper around the
// engine-neutral AstryxPdfDocumentView (PDFKit), which owns the behaviour. See AstryxPdfView.mm.
#import <React/RCTViewComponentView.h>
#import <UIKit/UIKit.h>

#import "AstryxPdfDocumentView.h"

NS_ASSUME_NONNULL_BEGIN

/**
 * Fabric's AstryxPdfView: makes an AstryxPdfDocumentView, writes the props that changed through its AstryxPdfViewHost
 * (in the spec's order) and calls didUpdateProps once per update (a new `source` loads when the update is finalized);
 * sends its events to the event emitter while one is attached; forwards the commands.
 */
@interface AstryxPdfView : RCTViewComponentView
/** The engine-neutral view this component view shows. */
@property (nonatomic, readonly) AstryxPdfDocumentView *documentView;
@end

NS_ASSUME_NONNULL_END
