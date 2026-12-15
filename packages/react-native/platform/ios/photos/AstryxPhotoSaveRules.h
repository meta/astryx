// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The photo library's add-only save rules, as plain functions over plain data (Foundation
// and UniformTypeIdentifiers only, no PhotoKit, UIKit or React Native): whether the app opted the save in
// (AstryxPhotoSaveDeclared: Info.plist NSPhotoLibraryAddUsageDescription, which the config plugin writes for the photos
// capability's `photos.saveToLibrary`; iOS ends an app that asks for add-only access without it), the media type a file
// holds (AstryxPhotoSaveMediaType), what the add-only authorization lets the save do (AstryxPhotoSaveAccessStep), and the
// reason a failed PhotoKit change answers (AstryxPhotoSaveReasonForError). AstryxPhotoLibraryWork.mm's `saveToLibrary`
// reads them; scripts/photos-test-native-ios.sh runs them as a plain program (tests/AstryxPhotoSaveRulesTests.mm).
#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

/** The Info.plist purpose string the add-only save needs (the plugin writes it with `photos.saveToLibrary`). */
FOUNDATION_EXTERN NSString *const AstryxPhotoSaveUsageKey;

/** Whether `info` (the main bundle's Info.plist) declares the add-only save: a non-blank NSPhotoLibraryAddUsageDescription. */
FOUNDATION_EXTERN BOOL AstryxPhotoSaveDeclared(NSDictionary<NSString *, id> *_Nullable info);

/**
 * The media type to write: `requested` when it is `image` or `video`; else the file's own type from its extension
 * (`image` for an image type, `video` for a movie); nil when neither (`unsupported-type`).
 */
FOUNDATION_EXTERN NSString *_Nullable AstryxPhotoSaveMediaType(NSString *_Nullable requested, NSString *_Nullable pathExtension);

/** What the save does with the add-only authorization (PHAuthorizationStatus for PHAccessLevelAddOnly, as its raw value). */
typedef NS_ENUM(NSInteger, AstryxPhotoSaveAccessStep) {
  /** Write now (authorized; `limited`, which add-only never reports, counts as authorized). */
  AstryxPhotoSaveAccessStepWrite = 0,
  /** Not determined: show the add-only prompt, then decide again on its answer. */
  AstryxPhotoSaveAccessStepAsk,
  /** The person refused: `denied` (only Settings changes it). */
  AstryxPhotoSaveAccessStepDenied,
  /** A device policy forbids it: `denied`. */
  AstryxPhotoSaveAccessStepRestricted,
};

/** The step for a raw PHAuthorizationStatus (0 not determined, 1 restricted, 2 denied, 3 authorized, 4 limited); unknown: denied. */
FOUNDATION_EXTERN AstryxPhotoSaveAccessStep AstryxPhotoSaveAccessStepFor(NSInteger status);

/**
 * The reason a failed save answers for PhotoKit's error: `no-space` (the disk is full), `denied` (PhotoKit's access
 * errors), `unsupported-type` (the library refused the file as a resource), `not-found` (the file could not be read),
 * else `error` (the common reason, its message PhotoKit's description).
 */
FOUNDATION_EXTERN NSString *AstryxPhotoSaveReasonForError(NSError *_Nullable error);

NS_ASSUME_NONNULL_END
