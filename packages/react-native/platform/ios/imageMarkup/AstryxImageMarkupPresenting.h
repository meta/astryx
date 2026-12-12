// Copyright (c) Meta Platforms, Inc. and affiliates.

// The UIKit half of the image markup flow as Objective-C sees it. AstryxImageMarkupPresenter.swift implements every
// selector here (`@objc(AstryxImageMarkupPresenter)`); AstryxImageMarkup.mm reaches the class by name
// (AstryxImageMarkupPresenterClass) instead of importing the generated -Swift.h, as the file picker's presenter does
// (AstryxFilePickerPresenting.h says why). The XCTest AstryxSwiftBridgeTests holds the Swift class to this protocol; the
// hosted AstryxImageMarkupHostedTests drive a real flow through it (a stroke, Save, ×).
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

/// Writes the flattened picture's encoded bytes as a new file with this extension (`png`, `jpg`); answers its URL, or nil.
typedef NSURL *_Nullable (^AstryxImageMarkupWriter)(NSData *bytes, NSString *fileExtension);

@protocol AstryxImageMarkupPresenting <NSObject>

/// Whether a flow is up (one at a time).
@property (nonatomic, readonly) BOOL isPresenting;

/// Opens the image at `fileURL` (read and checked before anything shows: `unreadable`, `unsupported-format`), presents
/// the flow full screen from `presenter`, and calls `completion` once with the module's result dictionary (`status`,
/// `reason`, `message`, `uri`, `width`, `height`, `contentType`) after the flow has closed. Save encodes the picture off
/// the main queue and hands the bytes to `write`.
- (void)presentWithFileURL:(NSURL *)fileURL
                      from:(UIViewController *)presenter
                     write:(AstryxImageMarkupWriter)write
                completion:(void (^)(NSDictionary<NSString *, id> *result))completion;

/// Closes an open flow without saving (a runtime going away); its completion answers `cancelled`.
- (void)dismissWithoutSaving;

// What the hosted XCTests read and drive (the same paths a person's touches take).
/// Strokes on the canvas now (0 without a flow).
@property (nonatomic, readonly) NSInteger strokeCount;
/// Whether Save is enabled now (something is drawn and nothing is saving).
@property (nonatomic, readonly) BOOL canSave;
/// Whether the discard confirmation is up.
@property (nonatomic, readonly) BOOL isConfirmingDiscard;
/// Draws one pen stroke from `start` to `end`, in unit coordinates of the image (0…1 on each axis). NO without a flow.
- (BOOL)drawStrokeFrom:(CGPoint)start to:(CGPoint)end;
/// The × button's action.
- (void)pressClose;
/// The Save button's action.
- (void)pressSave;
/// The confirmation's Discard (YES) or Keep marking up (NO).
- (void)answerDiscard:(BOOL)discard;

@end

/// The Swift class, by name; nil when the Swift half is not linked (then the module answers `error`).
static inline Class<AstryxImageMarkupPresenting> _Nullable AstryxImageMarkupPresenterClass(void)
{
  return (Class<AstryxImageMarkupPresenting>)NSClassFromString(@"AstryxImageMarkupPresenter");
}

NS_ASSUME_NONNULL_END
