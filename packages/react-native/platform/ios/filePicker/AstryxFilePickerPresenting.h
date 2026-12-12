// Copyright (c) Meta Platforms, Inc. and affiliates.

// The UIKit half of the file picker as Objective-C sees it. AstryxFilePickerPresenter.swift implements every selector
// here (`@objc(AstryxFilePickerPresenter)`); AstryxFilePicker.mm reaches the class by name (AstryxFilePickerPresenterClass)
// instead of importing the generated -Swift.h: the Swift package compiles the Swift sources as a target of their own,
// and an Objective-C++ translation unit cannot import a Swift target's header there. The XCTest AstryxSwiftBridgeTests
// holds the Swift class to this protocol (every selector, every property).
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

@protocol AstryxFilePickerPresenting <NSObject>

/// Why the camera source is not offered on this device and app, or nil when it is.
+ (nullable NSString *)cameraSourceRefusal;
/// Removes the copies earlier launches left in the picker's folder.
+ (void)removeEarlierCopies;
/// A picked photo file written for sharing (an upright JPEG beside it, with no location or camera metadata), described
/// with its pixel size and date taken: the photo source's write step, exposed for tests. Returns `file` (the copy's
/// description) unchanged when ImageIO cannot read it.
+ (NSDictionary<NSString *, id> *)photoForSharingAtURL:(NSURL *)url;

/// Whether a picker is up (one at a time).
@property (nonatomic, readonly) BOOL isPresenting;

/// Presents the picker for `source` (`photos`, `camera`, `files`) from `presenter`; `onLoading` fires when the photo
/// picker has closed and its items still load; `completion` gets the module's result dictionary.
- (void)presentWithSource:(NSString *)source
                 multiple:(BOOL)multiple
                    limit:(NSInteger)limit
                    media:(NSString *)media
                mimeTypes:(NSArray<NSString *> *)mimeTypes
               extensions:(NSArray<NSString *> *)extensions
                     from:(UIViewController *)presenter
                onLoading:(void (^)(void))onLoading
               completion:(void (^)(NSDictionary<NSString *, id> *result))completion;

@end

/// The Swift class, by name; nil when the Swift half is not linked (then the module answers `unavailable`).
static inline Class<AstryxFilePickerPresenting> _Nullable AstryxFilePickerPresenterClass(void)
{
  return (Class<AstryxFilePickerPresenting>)NSClassFromString(@"AstryxFilePickerPresenter");
}

NS_ASSUME_NONNULL_END
